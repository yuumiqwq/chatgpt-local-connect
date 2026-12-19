import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepareLocalEnvironment } from './prepare-local-environment.mjs';

const repository = fileURLToPath(new URL('../', import.meta.url));

function run(executable, args, { env, cwd, timeout = 60_000, inherit = false } = {}) {
  const cleanEnvironment = { ...(env ?? process.env) };
  delete cleanEnvironment.CONTROL_PLANE_API_KEY;
  const result = spawnSync(executable, args, {
    env: cleanEnvironment, cwd: cwd ?? repository, timeout, windowsHide: true,
    stdio: inherit ? 'inherit' : ['ignore', 'pipe', 'pipe'], encoding: 'utf8'
  });
  if (result.error || result.status !== 0) {
    throw new Error((result.error?.code ?? '退出码 ' + result.status) + '，请检查 ' + executable);
  }
  return result.stdout ?? '';
}

function commandArgument(path) {
  return '"' + path.replaceAll('\\', '/') + '"';
}

async function main() {
  const [tunnelArgument, directoryArgument, tunnelId] = process.argv.slice(2);
  if (process.platform !== 'win32') throw new Error('此首次连接脚本适用于 Windows。');
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 13)) throw new Error('请先安装 Node.js 22.13 或更新版本。');
  if (!tunnelArgument || !directoryArgument || !/^tunnel_[a-f0-9]{32}$/u.test(tunnelId ?? '')) {
    throw new Error('请从 connect-windows.ps1 启动，并提供 Platform 上的隧道 ID。');
  }
  const directory = resolve(directoryArgument);
  const tunnel = realpathSync(tunnelArgument);
  const npmCli = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
  if (!existsSync(npmCli)) throw new Error('找不到随 Node.js 安装的 npm。请使用 Node.js 官方 Windows 安装包。');
  const cache = join(directory, 'npm-cache');
  const entry = join(repository, 'dist', 'src', 'mcp-stdio.js');
  const config = join(directory, 'workspaces.json');
  const profileDirectory = join(directory, 'tunnel');
  const profileFile = join(profileDirectory, 'local-connect.yaml');
  const command = [process.execPath, entry, config].map(commandArgument).join(' ');
  mkdirSync(profileDirectory, { recursive: true });
  if (existsSync(profileFile)) {
    const profile = readFileSync(profileFile, 'utf8');
    if (!profile.includes('tunnel_id: "' + tunnelId + '"') || !profile.includes('command: ' + JSON.stringify(command))) {
      throw new Error('这个资料目录已经用于另一个隧道或程序路径。请使用新的资料目录。');
    }
  }
  if (!existsSync(entry) || !existsSync(join(repository, 'node_modules', '@modelcontextprotocol', 'sdk', 'package.json'))) {
    console.log('正在安装 Local Connect 的依赖并构建…');
    run(process.execPath, [npmCli, 'ci', '--cache', cache, '--no-audit', '--no-fund'], { timeout: 360_000, inherit: true });
    run(process.execPath, [npmCli, 'run', 'build'], { timeout: 180_000, inherit: true });
  }
  const result = await prepareLocalEnvironment({ repository, directory, npmCli, run });
  if (!existsSync(profileFile)) {
    run(tunnel, ['init', '--sample', 'sample_mcp_stdio_local', '--profile-dir', profileDirectory, '--profile',
      'local-connect', '--health-listen-addr', '127.0.0.1:0', '--tunnel-id', tunnelId, '--mcp-command', command], { inherit: true });
  }
  for (const [name, status] of Object.entries(result.report)) {
    console.log(name + ' ' + status.status + ' · ' + (status.detail ?? ''));
    if (status.url) console.log(status.url);
  }
  console.log('本机工作区配置 ' + result.policyState);
  // The PowerShell launcher reads paths separately; neither the profile nor
  // this file contains the runtime key.
  const runtime = { profile: profileFile, bins: result.bins, tunnelClient: tunnel, tunnelId };
  writeFileSync(join(directory, 'runtime-paths.json'), JSON.stringify(runtime), { mode: 0o600 });
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
