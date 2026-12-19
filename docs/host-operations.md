# 把本机连接到 ChatGPT

[English reference](host-operations.en.md)

这份说明适用于 Windows x64。请在**将要被控制的电脑**上操作。接通后，ChatGPT 会通过 OpenAI 隧道调用这台电脑。

## 1. 下载并解压 Local Connect

打开 [Local Connect 发布页](https://github.com/yuumiqwq/chatgpt-local-connect/releases/latest)，在 **Assets** 中下载文件名以 `windows-x64.zip` 结尾的安装包。右键 ZIP，选择「全部解压」。有 D 盘或 E 盘时，可把文件解压到那里。打开解压后的文件夹，确认能看到 `Start-Local-Connect.cmd`。安装包内已带运行所需的 Node.js 和 OpenAI 隧道客户端。

## 2. 创建隧道并启动本机服务

1. 登录 [OpenAI Platform 的 Tunnels 页面](https://platform.openai.com/settings/organization/tunnels)，创建隧道，复制以 `tunnel_` 开头的 ID。确认它关联到了添加插件时要用的 ChatGPT 工作区。
2. 打开 [Platform API Keys](https://platform.openai.com/settings/organization/api-keys)，创建可以使用该隧道的运行密钥。先留在本机，后面会在窗口的隐藏输入提示中使用。若看不到创建按钮或找不到隧道，请让对应组织或工作区的管理员检查权限。
3. 双击 `Start-Local-Connect.cmd`。窗口提示 **Tunnel ID** 时，粘贴第一步复制的 ID 并按回车。等待脚本准备本机环境。

看到 **Tunnel runtime API key** 时，粘贴运行密钥并按回车。输入时看不到字符是正常的。看到 **Keep this window open while using the ChatGPT plugin** 后，保持窗口开启，再继续下一步。

## 3. 在 ChatGPT 添加插件

1. 打开 [ChatGPT 插件页](https://chatgpt.com/plugins)，点击 **添加**，选择 **添加自定义 MCP 服务器**。

   ![ChatGPT 插件页的添加菜单](assets/chatgpt-add-custom-mcp.png)

2. 名称可以填 `Local Connect`。在 **连接** 中选择 **隧道**，从列表选刚创建的隧道，或填入 `tunnel_` ID。身份验证选 **无需身份验证**。阅读提示，勾选 **我已了解，并希望继续**，再点 **创建为插件**。

   ![添加自定义 MCP 服务器时选择隧道](assets/chatgpt-select-tunnel.png)

3. ChatGPT 发现本机工具后，就可以在聊天或工作会话的工具菜单中启用这个插件。若添加页面无法发现工具，先回到 PowerShell 确认本机服务仍在运行，再确认 ChatGPT 当前工作区与隧道关联的工作区一致。

下次使用时，在同一个文件夹里再次双击 `Start-Local-Connect.cmd`。脚本会沿用保存在相邻 `LocalConnectData` 目录中的隧道配置，并提示输入运行密钥。其他系统和从源码启动的步骤见 [部署参考](host-operations.en.md)，隧道和插件界面的详细说明见 [OpenAI 连接文档](https://developers.openai.com/plugins/deploy/connect-chatgpt)。
