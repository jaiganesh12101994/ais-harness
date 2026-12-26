---
description: "每个对话和每个自然月的估算费用，以及在每次模型请求前检查的支出上限。"
kind: "package-reference"
---

# @deepseek-ai/dsh-cost-control

[English](README.md) | 中文

## 概述

该包根据 token 用量和 token 价格估算每个对话和每个自然月的费用，并在达到支出上限后拒绝下一次模型请求。金额为美元估算值，以提供方账单为准。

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
- id: cost-control
  name: '@deepseek-ai/dsh-cost-control'
```

| 字段 | 默认值 | 含义 |
|---|---|---|
| `chatLimit` | `0` | 一个对话最多可花费的金额；`0` 表示无上限 |
| `monthLimit` | `0` | 所有对话在一个本地自然月内最多可花费的金额；`0` 表示无上限 |
| `prices` | `[]` | 每百万 token 的价格，格式为 `{ provider, model, input, output, cacheRead, cacheWrite }`；条目会替换提供方适配器公布的价格 |

Web bundle 提供 DeepSeek 官方模型的价格。pi-ai 适配器公布其目录中的价格。没有价格的模型（例如本地模型）在此不计费，也不会被拒绝。

上限在有价格的模型的每次请求之前检查，因此最后一次请求可能超出上限。被拒绝的请求会以 `SPENDING_LIMIT` 失败结束该轮次。提高上限或选择没有价格的模型后，对话可以继续。

-----

<a id="understand-the-implementation"></a>
## 了解实现

<details>
<summary>实现细节 — 点击展开</summary>

当所选模型的价格与 Session 上次记录的价格不同时，[`src/index.ts`](src/index.ts) 在 `agent/pre-step` 中追加 `cost/price` 事件，因此之后的价格变化不会改变过去的费用。[`src/cost.ts`](src/cost.ts) 将这些记录以及每条助手消息、被丢弃的尝试和压缩摘要所报告的用量折叠为 `sessionCost` 投影。取决于提示词大小的费率适用于整个请求。

[`src/spending-file.ts`](src/spending-file.ts) 在 AIS Harness 主目录的 `data/spending/months.json` 中保留最近 24 个月。请求完成时，在所有进程共享的锁下累加费用。

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [费用控制子系统](../../../docs/subsystems/cost-control.zh.md) — Remote 约定和事件。
- [支出控件](../../client/ui-cost-control/README.zh.md) — 用户查看费用和设置上限的位置。
- [Token 计量](../token-meter/README.zh.md) — 对话的 token 数量。

<a id="model-experience"></a>
## 模型体验

无。该包不向请求添加任何内容，只决定是否发送请求。

#### KV Cache 影响

无。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- **仅计入报告的用量** — 提供方未报告用量的请求不计入；对话日志之外的请求（例如标题生成）也不计入。
- **复制的对话** — 分叉以其复制的历史费用为起点；每月总额只计入该历史一次。
- **无法读取的总额文件** — 设置了每月上限时，有价格的模型的请求会失败，直到修复或移走该文件。
- **子代理** — 子代理有自己的对话和自己的对话上限；其费用计入当月。

<a id="dev-note"></a>
### 开发备注

无。
