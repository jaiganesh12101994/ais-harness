---
description: "输入框下方显示打开的对话的费用，“模型”页面的卡片显示本月费用和支出上限。"
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-cost-control

[English](README.md) | 中文

## 概述

输入框下方显示打开的对话的估算费用，**设置 → 模型**中新增一张卡片，显示本月每个模型的费用和两个支出上限。两者仅在 Host 运行 `dsh-cost-control` 时出现。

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

Web bundle 挂载这些控件。对话费用在第一次有价格的请求之后出现；`+` 表示该对话还使用过没有价格的模型。按 Enter 或字段失去焦点时保存上限，留空则取消上限。

-----

<a id="understand-the-implementation"></a>
## 了解实现

<details>
<summary>实现细节 — 点击展开</summary>

该包向 `conversation.composer.dock` 贡献一个读取 `sessionCost` 投影的条目，并向 `settings.models.footer` 贡献一个读取 `spending/month` 并编辑 `cost-control` 设置的条目。在 `spending/changed` 之后以及重新连接后，卡片会重新读取当月费用。

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [费用控制](../../llm/cost-control/README.zh.md) — 如何估算费用和应用上限。
- [Chat](../ui-chat/README.zh.md) — 费用旁边的 token 用量数字。

<a id="model-experience"></a>
## 模型体验

间接影响，通过 `dsh-cost-control`：它应用该卡片编辑的上限。

#### KV Cache 影响

无；这些控件不添加任何请求内容。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- 价格只能在插件设置中编辑，不能在卡片上编辑。

<a id="dev-note"></a>
### 开发备注

无。
