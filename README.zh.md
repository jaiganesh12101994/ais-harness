# AIS Harness

[English](README.md) | 中文

AIS Harness（`ais`）是一个开源 agent harness（智能体框架），提供 Web、桌面端和命令行界面。它与 AIS IDE、AIS Agent 同属 AIS 系列。

AIS Harness 基于 DeepSeek AI 的 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 构建，依据 MIT 许可证使用。本项目为独立发行版，与 DeepSeek 无隶属关系，也未获其背书。

它构建于**一切皆插件**的架构之上，由 [Cordis](https://github.com/cordiverse/cordis) 驱动，其设计参见论文 [_A Programming Paradigm for Spatiotemporal Composability_](https://arxiv.org/abs/2608.25512)。

文档：[docs](docs/user/index.zh.md)

## 开发者预览

AIS Harness 处于 _开发者预览_ 阶段，正在快速迭代。**未来将出现破坏兼容性的变更。**

运行本项目前，请阅读[安全说明](SAFETY.zh.md)。

<a id="run"></a>

## 运行

安装 `Node.js` 和 `pnpm`，然后在本仓库目录中运行：

```sh
pnpm install
pnpm run build
pnpm ais web
```

该命令默认会在 `http://127.0.0.1:3080` 启动 Web UI，本机启动时还会用默认浏览器打开页面。通过 SSH 启动时只打印宿主机 URL，因为本地转发地址由 SSH 客户端或编辑器持有。传入 `--no-open` 可仅运行服务器而不打开浏览器。详见 [Web UI 指南](docs/user/guide/index.zh.md)。

<a id="run-from-source"></a>

`pnpm run build` 会准备仓库产物。`pnpm ais web` 会直接使用这些已构建产物，不会重新构建。

## 插件

在 [`dsh-plugin`](https://github.com/topics/dsh-plugin) 话题下为 DeepSeek Harness 发布的插件可用于 AIS Harness：包名、`dsh` manifest 字段和 `DSH_*` 环境变量均保持不变。

## 参与贡献

参见 [CONTRIBUTING.md](CONTRIBUTING.zh.md)。

## 开发

请先阅读[开发指南](docs/development.zh.md)与[架构文档](docs/architecture.zh.md)。

`pnpm run dev:web` 会在一个终端里完成构建、启动，并在源码修改时重建 client bundle；`make help` 列出 Web 与 Desktop 对应的 Make target。完整表格见开发指南的「应用命令」一节。

面向 agent：请遵循 [AGENTS.md](AGENTS.md)。

## 引用

如需引用本项目所基于的上游项目：

```bibtex
@misc{deepseek-harness2026,
  title={DeepSeek Harness: Everything is a Plugin},
  author={DeepSeek-AI},
  year={2026},
  publisher={GitHub},
  howpublished={\url{https://github.com/deepseek-ai/deepseek-harness}},
}
```

## 许可证

[MIT](LICENSE)

第三方依赖及其许可证见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
