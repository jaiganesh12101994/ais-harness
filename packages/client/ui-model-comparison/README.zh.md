---
description: "比较页面：一个问题、两到四个模型，以及并排显示的回答。"
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-model-comparison

[English](README.md) | 中文

## 概述

侧边栏中的**比较**会打开一个页面，用户在其中填写问题并选择两到四个模型，回答会并排出现，并显示用时、输出 token 和估算费用。

## 目录

- [使用本包](#use-this-package)
- [了解实现](#understand-the-implementation)
- [延伸阅读](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与延期工作](#known-limitations-and-deferred-work)
- [开发备注](#dev-note)

-----

<a id="use-this-package"></a>
## 使用本包

Web bundle 挂载该页面。在问题框中按 `Ctrl+Enter`（Mac 上为 `⌘+Enter`）开始比较。**停止**会结束所有未完成的回答并保留其文本。**在新对话中提问**会用该模型打开一个对话，并以该问题作为草稿。问题、模型和回答会保留到应用窗口重新加载为止。

-----

<a id="understand-the-implementation"></a>
## 了解实现

<details>
<summary>实现细节 — 点击展开</summary>

该包注册一个 `main` 面板和一个 `sidebar.panellist` 条目。[`src/client/comparison-controller.ts`](src/client/comparison-controller.ts) 为每个模型打开一个 `modelComparison/answer` 流，并在每次更新前收集 60 毫秒的文本。

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [模型比较](../../llm/model-comparison/README.zh.md) — 每个模型收到的内容。
- [模型选择](../ui-model-selection/README.zh.md) — 共享的模型目录。

<a id="model-experience"></a>
## 模型体验

间接影响，通过 `dsh-model-comparison`：它发送问题。

#### KV Cache 影响

无；该页面不改变任何对话。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- 回答不会保存，页面上也不能追问。
- 问题只能是文本。

<a id="dev-note"></a>
### 开发备注

无。
