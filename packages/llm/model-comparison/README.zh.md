---
description: "在任何对话之外流式传输一个模型对一个问题的回答，使页面可以并排显示多个回答。"
kind: "package-reference"
---

# @deepseek-ai/dsh-model-comparison

[English](README.md) | 中文

## 概述

该包向一个模型提出一个问题并流式传输回答。[比较页面](../../client/ui-model-comparison/README.zh.md)为每个所选模型调用一次。问题不属于任何对话，回答也不会保存。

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

```yaml
- id: model-comparison
  name: '@deepseek-ai/dsh-model-comparison'
```

该插件没有设置。`modelComparison/answer` 接收 `{ provider, model, question }` 并产生以下帧：推理开始时的 `thinking`、回答各部分的 `text`，以及最后一个 `done` 或 `failed` 帧。`done` 携带用时、token 用量和估算费用。问题最多 100,000 个字符。关闭流会停止请求。

[费用控制](../cost-control/README.zh.md)运行时，每个回答计入每月总额；达到每月上限后，会拒绝有价格的模型。

-----

<a id="understand-the-implementation"></a>
## 了解实现

<details>
<summary>实现细节 — 点击展开</summary>

[`src/index.ts`](src/index.ts) 转发一次 `ctx.llm.stream()` 调用。提供方失败和被拒绝的请求会成为 `failed` 帧，因此一个模型失败不影响其他模型。

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [模型比较子系统](../../../docs/subsystems/model-comparison.zh.md) — Remote 约定。
- [LLM 流式传输](../../../docs/subsystems/llm-streaming.zh.md) — 提供方适配器发出的数据块。

<a id="model-experience"></a>
## 模型体验

### 问题

#### 模型看到什么

一条包含 `question` 原文的用户消息。没有系统提示词、历史、工具、笔记或项目指令。

#### Token 影响

每个所选模型各计费一次该问题。

#### KV Cache 影响

无；这些请求与所有对话相互独立。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- **不重试** — 失败的回答不会自动重新请求。
- **默认推理强度** — 每个模型使用其提供方的默认强度。
- **已停止的回答** — 仅当提供方已报告用量时，停止的回答才计入当月。

<a id="dev-note"></a>
### 开发备注

无。
