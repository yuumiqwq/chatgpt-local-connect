# 把本机连接到 ChatGPT

[English reference](host-operations.en.md)

这份说明适用于 Windows。请在**将要被控制的电脑**上操作。接通后，ChatGPT 会从插件通过 OpenAI 隧道调用这台电脑。安装时只需要准备本机文件、创建隧道和添加插件。

## 1. 下载本机文件

1. 如果电脑没有 Node.js，打开 [Node.js 下载页](https://nodejs.org/en/download)，选 Windows 安装包并完成安装。版本需为 22.13 或更新版本。装好后，新开一个 PowerShell 窗口才能读到更新后的路径。
2. 下载 [Local Connect 源码 ZIP](https://github.com/yuumiqwq/chatgpt-local-connect/archive/refs/heads/main.zip)，右键「全部解压」。有 D 盘或 E 盘时可放在那里，例如 `E:\LocalConnect`。打开解压目录，确认里面能看到 `package.json` 和 `scripts`。记下这个目录。
3. 打开 [OpenAI 隧道客户端下载页](https://github.com/openai/tunnel-client/releases/latest)。在下载列表里找文件名以 `tunnel-client-v` 开头的 ZIP。常见 Windows 电脑选结尾为 `windows-amd64.zip` 的文件，Windows ARM 电脑选 `windows-arm64.zip`。解压后找到 `tunnel-client.exe`，右键「复制文件地址」，后面会用到。

## 2. 创建隧道并启动本机服务

1. 登录 [OpenAI Platform 的 Tunnels 页面](https://platform.openai.com/settings/organization/tunnels)，创建隧道，复制以 `tunnel_` 开头的 ID。确认它关联到了添加插件时要用的 ChatGPT 工作区。
2. 打开 [Platform API Keys](https://platform.openai.com/settings/organization/api-keys)，创建可以使用该隧道的运行密钥。先留在本机，后面会在 PowerShell 的隐藏输入提示中使用。若看不到创建按钮或找不到隧道，请让对应组织或工作区的管理员检查权限。
3. 在资源管理器打开第一步解压的 Local Connect 目录。点地址栏，输入 `powershell` 并按回车。将下面这一行粘贴到 PowerShell，再按回车。

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\connect-windows.ps1
```

脚本会先问 `tunnel-client.exe` 的路径和 `tunnel_` ID。等待本机准备完成，看到 `Tunnel runtime API key` 后粘贴刚创建的密钥并按回车。密钥输入时看不到字符是正常的。看到 **Keep this window open while using the ChatGPT plugin** 后，保持窗口开启，再继续下一步。

## 3. 在 ChatGPT 添加插件

1. 打开 [ChatGPT 插件页](https://chatgpt.com/plugins)，点击 **添加**，选择 **添加自定义 MCP 服务器**。

   ![ChatGPT 插件页的添加菜单](assets/chatgpt-add-custom-mcp.png)

2. 名称可以填 `Local Connect`。在 **连接** 中选择 **隧道**，从列表选刚创建的隧道，或填入 `tunnel_` ID。身份验证选 **无需身份验证**。阅读提示，勾选 **我已了解，并希望继续**，再点 **创建为插件**。

   ![添加自定义 MCP 服务器时选择隧道](assets/chatgpt-select-tunnel.png)

3. ChatGPT 发现本机工具后，就可以在聊天或工作会话的工具菜单中启用这个插件。若添加页面无法发现工具，先回到 PowerShell 确认本机服务仍在运行，再确认 ChatGPT 当前工作区与隧道关联的工作区一致。

下次使用时，从同一个目录重新运行连接脚本。脚本会沿用保存在相邻 `LocalConnectData` 目录中的路径和隧道配置，并再次提示输入运行密钥。使用其他系统的本机接入配置见 [部署参考](host-operations.en.md)，隧道和插件界面的详细说明见 [OpenAI 连接文档](https://developers.openai.com/plugins/deploy/connect-chatgpt)。
