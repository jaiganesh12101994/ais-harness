---
description: "自动选择模型：新对话先使用快速模型，任务需要时转到所选模型。"
kind: "package-reference"
---

# @deepseek-ai/dsh-auto-model

[English](README.md) | 中文

## 概述

`dsh-auto-model` 让新对话先使用快速模型，并在任务需要更强能力时转到用户选择的模型。只会转换一次，之后对话一直使用该模型。Web bundle 会加载本包；在选择快速模型之前，它不起任何作用。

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
- id: auto-model
  name: '@deepseek-ai/dsh-auto-model'
```

| 字段 | 默认值 | 含义 |
|---|---|---|
| `enabled` | `true` | 新对话是否先使用快速模型；关闭后，已打开的对话在下一轮转回 |
| `model` | `none` | 快速模型，格式为 `{ provider, model }`；`none` 表示所有对话都使用所选模型 |
| `maxInputChars` | `2000` | 快速模型可接收的最长消息字符数 |
| `maxSteps` | `5` | 一轮在快速模型上运行的最多步骤数 |
| `minMainContextTokens` | `90000` | 所选模型接手对话所需的最小上下文窗口（扣除输出预留后） |

当第一条消息是短文本、提供方列出该模型且所选模型的上下文窗口足够大时，新对话先使用快速模型。当快速模型移交、消息过长或带有附件、一轮超过 `maxSteps` 个步骤，或上一轮失败时，对话转到所选模型。用户在对话中选择的模型始终优先，并结束该对话的自动选择。子 agent、旁支对话以及并非由用户消息启动的工作从不使用快速模型。

-----

<a id="understand-the-implementation"></a>
## 了解实现

<details>
<summary>实现细节 — 点击展开</summary>

[`src/index.ts`](src/index.ts) 在 `agent/turn-starting` 中、于该轮读取模型之前作出决定，并在 `agent/pre-step` 中计算步骤数。每次转换都会追加一个 `auto-model/route` 事件，然后通过 `agent.model` 选择模型；用户的默认模型从不改变。一个 Session 投影折叠这些事件，因此恢复的对话会保留其状态。[`src/tool.ts`](src/tool.ts) 定义 `use_main_model`，它只为正在使用快速模型的 Agent 注册。

新对话只读取一次模型详情。如果读取失败或超过三秒，对话从所选模型开始。

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [自动选择模型的控件](../../client/ui-auto-model/README.zh.md) — 用户在哪里选择快速模型以及开关该功能。
- [辅助模型](../auxiliary-model/README.zh.md) — 用于标题、报告和其他后台任务的模型。
- [Agent 生命周期](../../../docs/agent-lifecycle.zh.md) — 一轮在何时读取其模型。

<a id="model-experience"></a>
## 模型体验

### 移交工具

#### 模型看到的内容

[`use_main_model` schema](../../../docs/tool-catalog.zh.md#deepseek-aidsh-auto-model)，仅在对话使用快速模型时提供。其结果为 `<model id> continues this conversation. Complete the user's request.` 所选模型还会收到常规的模型变更通知。

#### Token 影响

每个快速模型请求有固定的 schema 成本；快速模型移交时多一次请求。

#### KV Cache 影响

在快速模型上前缀稳定。转换会在所选模型上建立新的缓存；一个对话中最多发生一次。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- **由快速模型决定** — 较弱的快速模型可能会回答本应移交的请求；用户可以随时选择其他模型。
- **不重复失败的轮次** — 快速模型失败时，下一条消息使用所选模型。
- **较小的上下文窗口** — [压缩](../../compaction/compaction-basic/README.zh.md)会拒绝切换到窗口被其余量占满的模型。因此，如果所选模型的窗口小于 `minMainContextTokens` 或未知，对话从不使用快速模型。降低该值时，请同时降低该模型的压缩余量。
- **单向** — 对话转换之后不会返回快速模型。

<a id="dev-note"></a>
### 开发备注

无。
