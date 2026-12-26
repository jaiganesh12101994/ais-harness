---
description: "助手页面：新建、编辑和删除助手，并用它们开始对话。"
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-assistants

[English](README.md) | 中文

## 概述

侧边栏中的**助手**会打开一个页面，用户可在其中编写自己的助手或从现成助手开始，并用它们打开对话。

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

Web bundle 会挂载此页面。**新建助手**与现成助手上的**使用**打开同一个表单；点击**保存**之前不会存储任何内容。**开始对话**会用该助手打开一个未使用的对话。也可以在新对话输入框旁的模式菜单中选择助手。

-----

<a id="understand-the-implementation"></a>
## 了解实现

<details>
<summary>实现细节 — 点击展开</summary>

本包注册一个 `main` 面板和一个 `sidebar.panellist` 条目。[`src/client/assistants-controller.ts`](src/client/assistants-controller.ts) 在每次更改后重新读取列表。[`src/client/templates.ts`](src/client/templates.ts) 保存现成助手：名称和说明来自词典，指令则是英文文本，并要求模型使用用户的语言回答。

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [助手](../../preset/assistants/README.zh.md) — 存储、工具与模型。
- [Agent 预设选择器](../ui-agent-preset/README.zh.md) — 模式菜单。

<a id="model-experience"></a>
## 模型体验

间接影响，通过注册指令的 `dsh-assistants`。

#### KV Cache 影响

无；此页面不会更改任何已开始的对话。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- 用户打开其他页面时，表单中未保存的文本会丢失。
- 现成助手的指令未经翻译。

<a id="dev-note"></a>
### 开发备注

无。
