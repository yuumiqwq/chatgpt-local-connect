# 把本机连接到 ChatGPT

[English reference](host-operations.en.md)

这份说明适用于 Windows x64。请在**将要被控制的电脑**上操作。接通后，ChatGPT 会通过 OpenAI 隧道调用这台电脑。

## 1. 下载并解压 Local Connect

1. 打开 [Local Connect 下载页](https://github.com/yuumiqwq/chatgpt-local-connect/releases/latest)。找到 **Assets** 下载列表，点击文件名以 `windows-x64.zip` 结尾的安装包。
2. 下载完成后，在「下载」文件夹里找到这个 ZIP，右键选择「全部解压」。有 D 盘或 E 盘时，可以把文件解压到那里。
3. 打开新解压出来的文件夹，找到 `Start-Local-Connect.cmd`。有些电脑会把文件名末尾的 `.cmd` 隐藏起来，这时就看有没有叫 `Start-Local-Connect` 的文件。

## 2. 创建隧道并启动本机服务

**隧道是 ChatGPT 通向这台电脑的连接入口。** Local Connect 启动后会连到这个入口，ChatGPT 也会通过同一个入口联系这台电脑。创建隧道后，你会得到一个以 `tunnel_` 开头的编号，叫作 **隧道 ID**。

### 第一步：创建隧道，记下编号

1. 打开 [创建隧道的页面](https://platform.openai.com/settings/organization/tunnels)。如果页面要求登录，用准备添加插件的 ChatGPT 账号登录。
2. 在 **Tunnels** 页面点击创建隧道的按钮。名称可以填「家里的电脑」，方便稍后认出来。按页面提示完成创建。
3. 找到这条隧道的 **Tunnel ID**，复制整串以 `tunnel_` 开头的编号。先记下来，下面启动电脑上的程序时要填一次，在 ChatGPT 添加插件时也要填同一个编号。

### 第二步：准备启动用的密钥

1. 打开 [创建运行密钥的页面](https://platform.openai.com/settings/organization/api-keys)，点击新建密钥的按钮。名称可以填「Local Connect」。如果页面要求设置权限，请帮你安装的人为这把密钥开通使用隧道的权限。
2. 页面显示密钥后先保留这个页面，等下一步的启动窗口提示输入密钥时，再复制粘贴到窗口里。

### 第三步：启动电脑上的程序

1. 双击 `Start-Local-Connect.cmd`。窗口显示 **Tunnel ID** 时，粘贴第一步记下的编号，按回车。
2. 等窗口显示 **Tunnel runtime API key**，再粘贴第二步准备的密钥，按回车。输入时窗口会隐藏字符。
3. 看到 **Keep this window open while using the ChatGPT plugin** 后，让这个窗口保持打开，再到 ChatGPT 添加插件。

## 3. 在 ChatGPT 添加插件

1. 打开 [ChatGPT 插件页](https://chatgpt.com/plugins)，点击 **添加**，选择 **添加自定义 MCP 服务器**。

   ![ChatGPT 插件页的添加菜单](assets/chatgpt-add-custom-mcp.png)

2. 名称可以填 `Local Connect`。在 **连接** 中选择 **隧道**，从列表选刚创建的隧道，或填入 `tunnel_` ID。身份验证选 **无需身份验证**。阅读提示，勾选 **我已了解，并希望继续**，再点 **创建为插件**。

   ![添加自定义 MCP 服务器时选择隧道](assets/chatgpt-select-tunnel.png)

3. ChatGPT 找到本机工具后，就可以在聊天或工作会话的工具菜单中启用这个插件。

如果列表里找不到刚创建的隧道，可以先直接粘贴隧道 ID。如果提示连接失败，回到电脑上确认上一步的启动窗口还开着。若提示找不到隧道或没有权限，请让帮你安装的人检查隧道是否允许你当前使用的 ChatGPT 工作区访问。比如账号里同时有「个人」和「公司」工作区，就检查你准备在哪一个里面使用这个插件。

下次使用时，在同一个文件夹里再次双击 `Start-Local-Connect.cmd`。脚本会沿用保存在相邻 `LocalConnectData` 目录中的隧道配置，并提示输入运行密钥。其他系统和从源码启动的步骤见 [部署参考](host-operations.en.md)，隧道和插件界面的详细说明见 [OpenAI 连接文档](https://developers.openai.com/plugins/deploy/connect-chatgpt)。
