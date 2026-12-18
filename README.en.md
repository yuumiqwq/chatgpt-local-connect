# ChatGPT Local Connect

[中文](README.md) · [Installation and connection](docs/host-operations.md)

## Why this project exists

ChatGPT Local Connect is designed to keep conversations continuous when working with ChatGPT.

When using ChatGPT's web-based Chat or Work mode, we often discuss requirements, analyze problems, and settle on a plan before taking action. Once the task involves local files, software, or code, however, we may need to switch to a local tool such as Codex and explain the task and its context all over again.

ChatGPT Local Connect brings your computer and local agents into ChatGPT so that discussion, execution, and result review can happen within the same conversation. You can keep working with ChatGPT while it uses the existing context to choose the appropriate local operation or agent, without having to relay instructions manually between tools.

## Use cases

- **Study and everyday work:** Organize local materials, read and edit files, and work on coursework or documents with ChatGPT.
- **Software development:** Discuss requirements and design decisions in ChatGPT, then edit local projects directly or delegate development and testing to Codex.
- **Research and experiments:** Discuss experimental plans, run local experiments, review results, and make further adjustments within the same conversation.

## Main features

- **Local computer access:** Allow ChatGPT to read and write files, run commands, and interact with browsers and desktop applications when the corresponding permissions are configured.
- **Local agent collaboration:** Delegate complex tasks to local agents such as Codex and DeepSeek Harness.
- **Project and session management:** Find local projects and existing Codex sessions, and resume previous work without rebuilding its context.
- **Long-running tasks:** Run builds, data processing jobs, and model training, check their progress, and adjust ongoing tasks.
- **Result review and file retrieval:** Review execution results and retrieve generated files in ChatGPT, then continue working based on the results.

## Getting started

See the [installation and connection guide](docs/host-operations.md). Configure the local capabilities available to ChatGPT according to your needs; see [permissions and security](SECURITY.md).

This project builds on [wudy29/engineering-bridge](https://github.com/wudy29/engineering-bridge), retains the original copyright notice, and is distributed under the [MIT License](LICENSE).
