---
description: "在对话之间保留的笔记：存储、memory 工具，以及每个对话收到的内容。"
kind: "package-reference"
---

# @deepseek-ai/dsh-memory

[English](README.md) | 中文

## 概述

`dsh-memory` 在对话之间保留简短的笔记。用户提出要求或说明长期偏好时，模型通过 `memory` 工具保存一条；用户可以在“记忆”设置页面添加、编辑和删除笔记。新对话会收到适用于所有项目的笔记以及其文件夹的笔记。Web bundle 默认启用它。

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
- id: memory
  name: '@deepseek-ai/dsh-memory'
```

| 字段 | 默认值 | 含义 |
|---|---|---|
| `enabled` | `true` | 对话是否接收并能保存笔记；更改立即生效并保留笔记 |
| `maxContextBytes` | `8192` | 携带笔记的消息的最大 UTF-8 字节数；最久未更改的笔记最先省略 |

一条笔记最多 500 个字符，存储为一行。最多保留 200 条。项目笔记适用于其文件夹及其中的所有文件夹。

`ctx.memories` 提供 `list()`、`save({ id?, text, project? })` 和 `delete(id)`，Client 通过 `memories` Remote 调用它们。被拒绝的更改会抛出带有 `reason` 的 `memories/rejected`。每次存储更改都会发出 `memory/changed`。

-----

<a id="understand-the-implementation"></a>
## 了解实现

<details>
<summary>实现细节 — 点击展开</summary>

[`src/note-file.ts`](src/note-file.ts) 负责 AIS Harness 主目录中的 `data/memory/notes.json`。每次更改都会在所有进程共用的锁下重新读取文件，然后替换它。无效的文件会被报告且绝不会被覆盖；对话在没有笔记的情况下继续。[`src/render.ts`](src/render.ts) 选择并格式化笔记。[`src/index.ts`](src/index.ts) 在记忆开启时注册工具，并在一轮的第一步添加笔记。

一个 Session 投影保存对话最近收到的列表的摘要值，因此未更改的列表不会重复。压缩会清除它，因为总结可能丢失笔记。

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [“记忆”设置页面](../../client/ui-settings-memory/README.zh.md) — 用户如何查看和更改笔记。
- [工作区指令](../agent-instructions/README.zh.md) — 保存在项目自身文件中的指引。
- [通过 MCP 使用记忆](../../../docs/user/guide/mcp-memory.zh.md) — 外部记忆服务器。

<a id="model-experience"></a>
## 模型体验

### 已保存的笔记

#### 模型看到的内容

一条位于 `<system-reminder>` 块中的消息，包含介绍、适用于所有项目的笔记以及本项目的笔记，每条都带有 id。笔记放不下时，最后一行说明有多少条未显示。

##### 介绍

```markdown
Notes saved from earlier conversations with this user. This list replaces any earlier one. The notes are background and can be out of date: the user's messages and the project's files take precedence. Apply a relevant note without announcing it.
```

##### 最后一条笔记被删除或记忆被关闭之后

```markdown
<system-reminder>
The user removed the saved notes or turned memory off. Do not use the notes listed earlier.
</system-reminder>
```

#### Token 影响

没有笔记时为零。否则在对话开始时最多为 `maxContextBytes`，并在笔记更改或压缩运行后再次添加。

#### KV Cache 影响

仅追加；该消息位于可复用的请求前缀之后，不会使现有 KV Cache 条目失效。

### 记忆工具

#### 模型看到的内容

记忆开启时的 [`memory` schema](../../../docs/tool-catalog.zh.md#deepseek-aidsh-memory)。其结果为 `Saved note [<id>]: <text>` 和 `Removed note [<id>].`

#### Token 影响

每个请求固定的 schema 成本。

#### KV Cache 影响

前缀稳定；开启或关闭记忆会改变工具列表，并使该处之后的复用失效。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- **不检测机密信息** — 工具描述要求模型不要保存机密，但不会检查笔记的文本。
- **发送所有适用的笔记** — 不按相关性搜索笔记，因此由字节上限决定省略哪些较旧的笔记。
- **来自其他进程的更改** — 对话会在下一轮收到它们，但此处不会发出 `memory/changed`。

<a id="dev-note"></a>
### 开发备注

无。
