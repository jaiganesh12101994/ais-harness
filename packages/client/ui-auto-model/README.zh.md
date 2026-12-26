---
description: "自动选择模型的控件：“模型”页面上的快速模型，以及模型菜单中的开关。"
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-auto-model

[English](README.md) | 中文

## 概述

**设置 → 模型**中新增一张卡片，用户在其中选择新对话先使用的快速模型。选择之后，对话的模型菜单还会显示自动选择模型的开关。两者仅在 Host 运行 `dsh-auto-model` 时出现。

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

Web bundle 挂载这些控件。卡片列出的模型与模型菜单相同。选择模型也会开启自动选择，而选择**无**时，所有对话都使用所选模型。已保存但不再有提供方列出的模型会显示为不可用。

-----

<a id="understand-the-implementation"></a>
## 了解实现

<details>
<summary>实现细节 — 点击展开</summary>

当 Host 提供 `auto-model` 设置时，该包向 `settings.models.footer` 和 `conversation.input.model.options` 各贡献一个条目。两者都读写共享的配置表单；卡片读取共享的模型目录。

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [自动选择模型](../../llm/auto-model/README.zh.md) — 对话在何时使用哪个模型。
- [模型选择](../ui-model-selection/README.zh.md) — 模型菜单和共享目录。

<a id="model-experience"></a>
## 模型体验

间接影响，通过 `dsh-auto-model`：它应用这些控件编辑的设置。

#### KV Cache 影响

由 `dsh-auto-model` 决定；这些控件不添加任何请求内容。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- 该开关适用于所有对话，而不仅是打开的对话。

<a id="dev-note"></a>
### 开发备注

无。
