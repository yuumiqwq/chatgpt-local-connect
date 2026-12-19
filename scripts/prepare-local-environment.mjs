import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { hostname } from 'node:os';
import { dirname, join, win32 } from 'node:path';
import { ensureAgentDesktop } from './ensure-agent-desktop.mjs';

const edgeExtension = 'https://chromewebstore.google.com/detail/opencli/ildkmabpimmkaediidaifkhjpohdnifk';
const nodeModulePath = (prefix, name, ...parts) => join(prefix, 'node_modules', name, ...parts);
const dataDrive = path => !/^C:/iu.test(win32.parse(path).root);
const readWithoutBom = file => readFileSync(file, 'utf8').replace(/^\uFEFF/u, '');
const json = value => JSON.stringify(value, null, 2) + '\n';

export function connectedProfiles(output) {
  return [...new Set(Array.from(output.matchAll(/^[ \t]*(?:[•*]\s*)?([a-z0-9][a-z0-9_-]{0,63})\s+[—–-]\s+connected\b/gimu),
    match => match[1]))];
}

function edgeProfile(run, entry, profile) {
  const session = ['local-connect-setup', randomUUID()].join('-');
  const args = [entry, '--profile', profile, 'browser', session, '--window', 'background'];
  let created = false;
  try {
    const opened = run(process.execPath, [...args, 'tab', 'new'], { timeout: 20_000 });
    created = true;
    const { page } = JSON.parse(opened);
    if (typeof page !== 'string' || !/^[a-z0-9_-]{1,128}$/iu.test(page)) return false;
    const agent = run(process.execPath, [...args, 'eval', '--tab', page, '--', 'navigator.userAgent'], { timeout: 15_000 });
    return /\bEdg\/[\d.]+/u.test(agent);
  } catch {
    return false;
  } finally {
    if (created) run(process.execPath, [...args, 'close'], { timeout: 15_000 });
  }
}

function replaceJson(file, value) {
  const temporary = file + '.' + randomUUID() + '.tmp';
  writeFileSync(temporary, value, { flag: 'wx', mode: 0o600 });
  renameSync(temporary, file);
}

export function prepareWorkspace(directory, workspaceDirectory, components) {
  const config = join(directory, 'workspaces.json');
  const policy = config + '.host-policy.json';
  const baseline = join(directory, 'first-run-policy.json');
  mkdirSync(workspaceDirectory, { recursive: true });
  const createdWorkspace = !existsSync(config);
  if (createdWorkspace) {
    writeFileSync(config, json([{ id: 'local-workspace', root: workspaceDirectory },
      { kind: 'project_root', root: workspaceDirectory }]), { flag: 'wx', mode: 0o600 });
  }

  const modules = Object.fromEntries(Object.entries(components).filter(([, value]) => value));
  if (!existsSync(policy)) {
    const initial = json({ version: 1, enabled: true, read_roots: [workspaceDirectory],
      write_roots: [workspaceDirectory], export_roots: [workspaceDirectory], commands_enabled: false, ...modules });
    writeFileSync(policy, initial, { flag: 'wx', mode: 0o600 });
    replaceJson(baseline, initial);
    return 'created';
  }
  if (!existsSync(policy) || !existsSync(baseline) || lstatSync(policy).isSymbolicLink() || lstatSync(baseline).isSymbolicLink()) return 'existing';
  const saved = readWithoutBom(policy);
  if (readWithoutBom(baseline) !== saved) return 'existing';
  const settings = JSON.parse(saved);
  const next = json({ ...settings, ...modules });
  if (next === saved) return 'ready';
  replaceJson(policy, next);
  replaceJson(baseline, next);
  return 'updated';
}

export async function prepareLocalEnvironment({ repository, directory, npmCli, run }) {
  const tools = join(directory, 'tools');
  const state = join(directory, 'state');
  const workspace = join(directory, 'Workspace');
  const cache = join(directory, 'npm-cache');
  mkdirSync(state, { recursive: true });
  const report = {};
  const policy = {};
  const globalModules = [];
  try { globalModules.push(run(process.execPath, [npmCli, 'root', '-g']).trim()); } catch { /* Local prefixes are available. */ }
  // Portable Node can report its own runtime directory as the npm prefix.
  // An existing per-user Windows npm installation still has usable shims.
  if (process.env.APPDATA) globalModules.push(join(process.env.APPDATA, 'npm', 'node_modules'));
  const npmPackage = (name, tool, ...files) => {
    for (const modules of globalModules) {
      if (modules && existsSync(join(modules, name, ...files))) {
        return { entry: join(modules, name, ...files), bin: dirname(modules) };
      }
    }
    const prefix = join(tools, tool);
    const entry = nodeModulePath(prefix, name, ...files);
    if (!existsSync(entry)) {
      mkdirSync(prefix, { recursive: true });
      run(process.execPath, [npmCli, 'install', '--prefix', prefix, '--cache', cache, '--registry',
        'https://registry.npmjs.org', '--no-audit', '--no-fund', name + '@latest'], { timeout: 240_000 });
    }
    if (!existsSync(entry)) throw new Error('找不到已安装的入口。');
    return { entry, bin: join(prefix, 'node_modules', '.bin') };
  };
  const runComponent = async (name, action) => {
    process.stdout.write('正在检查 ' + name + '…\n');
    try { report[name] = await action(); }
    catch (error) { report[name] = { status: 'failed', detail: error.message }; }
  };
  const bins = [];

  await runComponent('OpenCLI', () => {
    const { entry } = npmPackage('@jackwener/opencli', 'opencli', 'dist', 'src', 'main.js');
    if (!dataDrive(state)) return { status: 'pending', detail: '浏览器状态目录需放在 C 盘以外。' };
    try { run(process.execPath, [entry, 'doctor'], { timeout: 45_000 }); } catch { /* Profile list gives the actionable status. */ }
    const profiles = connectedProfiles(run(process.execPath, [entry, 'profile', 'list'], { timeout: 15_000 }))
      .filter(profile => edgeProfile(run, entry, profile));
    if (!profiles.length) return { status: 'pending', detail: '在 Edge 安装或启用 OpenCLI 扩展后重新运行连接脚本。', url: edgeExtension };
    if (profiles.length !== 1) return { status: 'pending', detail: '检测到多个 OpenCLI 配置。保留目标 Edge 配置的扩展连接后重新运行。' };
    policy.browser = { enabled: true, allowed_hosts: [hostname()],
      state_directory: join(state, 'browser'), opencli_entry: entry, opencli_context: profiles[0] };
    return { status: 'configured', detail: '已使用唯一连接的 OpenCLI 配置。' };
  });

  await runComponent('agent-desktop', async () => {
    if (!dataDrive(directory)) return { status: 'pending', detail: '桌面组件的安装目录需放在 C 盘以外。' };
    const result = await ensureAgentDesktop({ repository, npmCli, stateDirectory: state,
      agentDesktop: { directory: join(tools, 'agent-desktop'), cache_directory: join(cache, 'agent-desktop') } },
    { invoke: (_name, executable, args, env, timeout, cwd) => run(executable, args, { env, timeout, cwd }),
      event: name => { if (name === 'agent-desktop-installing') console.log('正在安装并校验 agent-desktop…'); } });
    if (!['ready', 'installed'].includes(result.status)) {
      return { status: result.status, detail: result.code ?? result.message };
    }
    policy.desktop = { enabled: true, allowed_hosts: [hostname()], executable: result.executable,
      executable_sha256: result.sha256, state_directory: join(state, 'desktop'), allow_mutations: true };
    return { status: 'configured', detail: '桌面语义操作已配置。' };
  });

  for (const [title, tool, name, files] of [
    ['Codex', 'codex', '@openai/codex', ['bin', 'codex.js']],
    ['DeepSeek Harness', 'dsh', '@deepseek-ai/dsh', ['lib', 'bin.js']]
  ]) {
    await runComponent(title, () => {
      const { entry, bin } = npmPackage(name, tool, ...files);
      if (bin) bins.push(bin);
      run(process.execPath, [entry, '--version'], { timeout: 30_000 });
      if (tool === 'codex') {
        try {
          run(process.execPath, [entry, 'login', 'status'], { timeout: 30_000 });
          return { status: 'ready', detail: '已检测到本机 Codex 登录。' };
        } catch {
          return { status: 'pending', detail: 'CLI 已安装。首次使用 Codex 时请在本机完成登录。' };
        }
      }
      return { status: 'installed', detail: 'CLI 已通过版本检查。访问 DeepSeek 时需有本机凭据。' };
    });
  }

  const policyState = prepareWorkspace(directory, workspace, policy);
  if (policyState === 'existing') {
    for (const component of Object.values(report)) {
      if (component.status === 'configured') {
        component.status = 'detected';
        component.detail = '已找到组件，沿用现有权限配置。';
      }
    }
  }
  replaceJson(join(directory, 'setup-status.json'), json({ policy: policyState, components: report }));
  return { bins: [...new Set(bins)], report, policyState };
}
