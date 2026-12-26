---
description: "“记忆”设置页面：查看、添加、编辑和删除 AIS Harness 记住的笔记。"
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-settings-memory

[English](README.md) | 中文

## 概述

**设置 → 记忆**显示 AIS Harness 在对话之间保留的每一条笔记。用户可以添加适用于所有项目的笔记，编辑或删除任意笔记，以及关闭记忆而不丢失笔记。该页面仅在 Host 运行记忆插件时出现。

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

Web bundle 挂载此页面。笔记按其适用的文件夹分组，对话保存的笔记无需重新加载即可显示。删除笔记会先要求确认。

-----

<a id="understand-the-implementation"></a>
## 了解实现

<details>
<summary>实现细节 — 点击展开</summary>

当 Host 提供 `memory` 设置时，该包贡献一个 `settings.section` 条目。`MemoryController` 通过 `memories` Remote 读取和更改笔记，并在每次更改、`memory/changed` 和重新连接之后再次读取。开关写入共享的配置表单。

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [记忆](../../context/memory/README.zh.md) — 存储、限制以及模型收到的内容。
- [设置表单](../ui-settings/README.zh.md) — 已接受的 Host 值和有序写入。

<a id="model-experience"></a>
## 模型体验

间接影响，通过 `dsh-memory`：它把此页面编辑的笔记提供给对话。

#### KV Cache 影响

由 `dsh-memory` 决定；此页面不添加任何请求内容。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- 在此处添加的笔记适用于所有项目；项目笔记由对话创建。

<a id="dev-note"></a>
### 开发备注

无。
