# Local Connect 本机环境配置手册

本手册供执行安装或维护的 AI 和管理员使用。面向首次安装用户的 [连接说明](host-operations.md) 只描述连接步骤。

## Windows 首次连接

`scripts/connect-windows.ps1` 调用 `scripts/first-run-local-connect.mjs`，按固定顺序执行 `scripts/prepare-local-environment.mjs` 中的配置清单。全部组件都要检查，无需从用户的聊天内容推断要安装哪个组件。单个组件安装失败时记录状态，隧道仍可连接。安装结果在资料目录下的 `setup-status.json`。

| 项目 | 预设操作 | 验收条件 |
| --- | --- | --- |
| 工作区与文件 | 在资料目录建立 `Workspace`，登记为 `local-workspace`，同时设为项目父目录。默认允许文件读写和回传该目录。 | `list_workspaces` 包含 `local-workspace`；`host_capabilities` 显示该目录。 |
| Edge 浏览器 | 复用已有 OpenCLI，缺失时安装 `@jackwener/opencli`。检查 daemon 和扩展配置，在明确识别到一个 Edge 配置后填写 `browser`。 | 能创建独立后台标签页，打开网页并读取快照。 |
| Windows 桌面 | 使用现有的 `ensure-agent-desktop.mjs` 安装官方二进制、校验版本与摘要，配置主机名、状态目录与语义操作权限。 | `desktop_status` 可用，并能读取一个明确指定的窗口。 |
| Codex | 复用全局 `@openai/codex` 或安装到私有工具目录，将本机启动路径传给隧道。 | CLI 可运行。已有登录可沿用，首次登录由使用者在本机完成。 |
| DeepSeek Harness | 复用或安装 `@deepseek-ai/dsh`，将启动路径传给隧道。 | CLI 可运行。有本机凭据后验证只读任务。 |

遇到 Edge 缺扩展时，提示使用者在目标 Edge 配置中打开 [扩展页面](https://chromewebstore.google.com/detail/opencli/ildkmabpimmkaediidaifkhjpohdnifk) 并完成浏览器确认，然后重跑连接脚本。若出现多个 Edge 配置，请先确定目标配置。Windows 上的浏览器状态和桌面组件需要放在 C 盘以外。

配置文件由本机安装流程写入。重跑会补齐安装器原先未配置的模块。检测到已有手工配置时，保留已有配置，并根据当前 `host_capabilities` 处理差异。更新权限后需要重新连接当前运行进程，必要时刷新插件工具；`reload_workspace_config` 用于重新加载工作区目录。默认配置授予工作目录内的文件读写与回传和可用的浏览器、桌面语义工具。通用本机命令、前台鼠标键盘、跨设备传输与 Android 控制使用各自的授权流程。

验证时先读 `setup-status.json`，再从插件调用 `host_capabilities` 和 `list_workspaces`。用工作区里的临时文件验证读写，在独立后台标签页验证浏览器。桌面先检查 `desktop_status`，登录状态由对应的本机 CLI 核实。对报告中的 `pending` 或 `failed` 项，只处理它给出的缺项，再重跑安装流程并复验。通过工具发现、CLI 版本或隧道就绪，只能确认各自对应的步骤。

## 其他安装与排查资料

Windows x64 发布 ZIP 由 `scripts/build-windows-release.ps1` 从受 Git 管理的源文件构建。包内的 `release-manifest.json` 记录源码树、Node.js 和隧道客户端的版本及下载摘要。运行连接脚本时，包内启动器优先使用自带的两个运行时。

从 Windows 源码启动时，先准备 [Node.js](https://nodejs.org/en/download) 22.13 或更新版本和 [OpenAI 隧道客户端](https://github.com/openai/tunnel-client/releases/latest)。在源码目录运行 `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\connect-windows.ps1`，按提示输入客户端路径及隧道信息。

在 Windows 上用 `-DataDirectory` 可以显式指定资料目录，`-TunnelClient` 和 `-TunnelId` 可以省去重复输入。运行密钥从当前进程环境或隐藏输入读取。根据 [英文部署参考](host-operations.en.md) 可为其他系统配置同一个 MCP 启动入口。

浏览器完整字段和故障排查见 [OpenCLI 浏览器配置](browser.md)。桌面策略、API 与二进制校验规则见 [桌面配置](desktop.md)。另行设置项目目录、直接命令、文档解析环境或不同智能体账户时，查阅 [主机权限和执行器配置](host-operations.en.md#host-policy)。需要维护已部署服务时，使用 [Windows 部署](windows-git-deployment.md) 或 [macOS 部署](macos-git-deployment.md) 的相应流程。
