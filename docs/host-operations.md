# 安装与连接 ChatGPT Local Connect

[English reference](host-operations.en.md)

网页端通过 OpenAI Secure MCP Tunnel 向本机发送请求。本机的 `tunnel-client` 启动 Local Connect，并主动连到 OpenAI。电脑需要保持开机、联网，且 `tunnel-client` 正在运行。文件、浏览器和桌面能力都可以使用同一个隧道。

## 1. 在要控制的电脑上安装

安装 [Node.js](https://nodejs.org/en/download)（22.13 或更新版本）和 [Git](https://git-scm.com/downloads)，然后克隆仓库并构建。以下以 Windows PowerShell 7 为例。

```powershell
git clone https://github.com/yuumiqwq/chatgpt-local-connect.git E:/LocalConnect
Set-Location E:/LocalConnect
npm ci
npm run build
```

### 初始化本机工作区

首次启动前，在要控制的电脑上创建 `workspaces.json`，例如放在仓库外的 `E:/LocalConnectPrivate/`。先验证连接或只用浏览器时，文件内容写 `[]` 即可。想一连上就能按名称选项目，可按 [工作区示例](../config/workspaces.example.json) 登记常用目录。以下是 Windows 的写法，目录请替换成自己电脑上的实际路径。

```json
[
  { "id": "course-notes", "root": "E:\\Notes\\Courses" },
  { "kind": "project_root", "root": "E:\\Projects" }
]
```

带 `id` 的条目会直接出现在插件的 `list_workspaces` 结果里，可以登记资料文件夹或代码目录。`project_root` 则指定允许后续登记项目的父目录。连接后，可以让 ChatGPT 用 `bind_project` 将该范围内的现有文件夹登记为工作区。Local Connect 会自动保存这类登记，重启后仍可查到。

工作区登记用于选定项目目录。若要直接读写里面的文件或运行命令，再复制 [权限示例](../config/host-policy.example.json)，放在同一目录并命名为 `workspaces.json.host-policy.json`。将其中的 `enabled` 设为 `true`，然后按需填写 `read_roots`、`write_roots`。运行命令还需配置 `command_roots` 并启用 `commands_enabled`。

## 2. 创建并启动隧道

1. 打开 [OpenAI Platform 的 Tunnels 页面](https://platform.openai.com/settings/organization/tunnels)，创建隧道并记下 `tunnel_id`。确认隧道已关联到将使用它的 ChatGPT 工作区。创建需要 Tunnels 的 **Read + Manage** 权限，运行和选择隧道需要 **Read + Use**。
2. 下载 [OpenAI 官方 tunnel-client](https://github.com/openai/tunnel-client/releases/latest)。到 [Platform API Keys](https://platform.openai.com/settings/organization/api-keys) 创建有权使用该隧道的运行密钥，保存在本机。ChatGPT 添加插件时使用的是 `tunnel_id`。
3. 在目标电脑上初始化一个本机 `stdio` 配置。将示例隧道 ID 和两个文件路径替换为实际值，确保 PowerShell 能找到 `node` 和 `tunnel-client`。Windows 示例使用 `/` 写路径，路径有空格时在 `--mcp-command` 的字符串里用双引号括起来。

```powershell
tunnel-client init --sample sample_mcp_stdio_local --profile local-connect --tunnel-id 'tunnel_替换为你的ID' --mcp-command 'node E:/LocalConnect/dist/src/mcp-stdio.js E:/LocalConnectPrivate/workspaces.json'
$env:CONTROL_PLANE_API_KEY = Read-Host '隧道运行密钥' -MaskInput
tunnel-client doctor --profile local-connect --explain
tunnel-client run --profile local-connect
```

保持 `run` 所在的窗口开启，再去 ChatGPT 添加插件。需要长期在后台运行时，可按 [官方隧道指南](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) 配置运行方式。macOS 和 Linux 使用相同的隧道流程，命令中改用本机路径，并在当前 shell 中配置运行密钥。

## 3. 在 ChatGPT 添加插件

1. 打开 [ChatGPT 插件页](https://chatgpt.com/plugins)，点击 **添加**（有些界面显示为 **＋**），选择 **添加自定义 MCP 服务器**。

   ![ChatGPT 插件页的添加菜单](assets/chatgpt-add-custom-mcp.png)

2. 填写名称，例如 `Local Connect`，简介可选。在 **连接** 中选择 **隧道**，从列表选择刚创建的隧道，或填入其 `tunnel_id`。本指南的本机 `stdio` 服务没有单独的 OAuth，在 **身份验证** 里选择 **无需身份验证**。阅读提示后勾选 **我已了解，并希望继续**，再点击 **创建为插件**。

   ![添加自定义 MCP 服务器时选择隧道](assets/chatgpt-select-tunnel.png)

3. 在聊天或工作会话中从工具菜单启用该插件。先请 ChatGPT 调用 `host_capabilities` 和 `list_workspaces`，核对实际主机和开放的项目。找不到隧道时，检查隧道是否关联到当前 ChatGPT 工作区、本机客户端是否就绪，以及账号是否有添加自定义 MCP 服务器的权限。参见 [OpenAI 的 ChatGPT 连接说明](https://developers.openai.com/plugins/deploy/connect-chatgpt)。

## 4. 按需安装本机工具

| 想做什么 | 本机还需要什么 |
| --- | --- |
| 操作网页 | **OpenCLI 需要另装**。安装 CLI 和 Edge 扩展，再启用下方的浏览器配置。 |
| 操作 Windows 软件 | 安装 [agent-desktop](https://github.com/vercel-labs/agent-desktop/releases)，按 [桌面配置](desktop.md#installation-and-policy) 填写可执行文件路径、校验值和主机名。桌面操作默认关闭，前台鼠标键盘权限单独开启。 |
| 交给本机智能体做开发或长任务 | 安装并登录 [Codex CLI](https://developers.openai.com/codex/cli)。需要使用 DeepSeek Harness 时，在本机单独安装并配置。直接读写文件或运行命令只需要相应的本机权限。 |

### 启用 Edge 网页操作

1. 用运行 Local Connect 的账号执行 `npm install -g @jackwener/opencli`，在要使用的 Edge 配置中安装 [OpenCLI 浏览器扩展](https://chromewebstore.google.com/detail/opencli/ildkmabpimmkaediidaifkhjpohdnifk)。在该 Edge 配置中登录需要操作的网站。
2. 运行 `opencli doctor`，确认 daemon 和扩展都已连接。用 `opencli profile list` 查看连接的配置 ID。用 `npm root -g` 查找全局安装目录，确认其中 `@jackwener/opencli/dist/src/main.js` 的绝对路径。
3. 在已开启的 `workspaces.json.host-policy.json` 中，将 `browser.enabled` 设为 `true`。把本机 `hostname` 填入 `browser.allowed_hosts`，将 `browser.state_directory` 指向私有绝对路径（Windows 上放在 C 盘以外），并填写 `browser.opencli_entry` 和 `browser.opencli_context`。在本机重启 Local Connect 后刷新插件工具，再试着让 ChatGPT 在独立后台标签页打开一个网页。

[浏览器设置详情](browser.md) · [权限和运行配置参考](host-operations.en.md)
