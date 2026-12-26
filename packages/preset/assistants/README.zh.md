---
description: "保存用户自己的助手，并把每个助手注册为带有自己的指令、工具和模型的 Agent 预设。"
kind: "package-reference"
---

# @deepseek-ai/dsh-assistants

[English](README.md) | 中文

## 概述

助手是用户在应用中编写的 Agent 预设：一个名称、一段指令、一组工具，以及可选的模型。本包保存并注册助手，因此模式选择器、对话标题栏和 subagent 会像对待其他预设一样对待它们。[助手页面](../../client/ui-assistants/README.zh.md)用于编辑助手。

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
- id: assistants
  name: '@deepseek-ai/dsh-assistants'
```

| 字段 | 默认值 | 含义 |
|---|---|---|
| `maxAssistants` | `20` | 用户最多可拥有的助手数。每个助手都会保持其插件处于加载状态 |

profile 必须声明助手所扩展的 `standard` 和 `chat` 预设，并使声明它们的 bundle 能够解析 `@deepseek-ai/dsh-persona`。

| Remote | 作用 |
|---|---|
| `assistants/list` | 按添加顺序列出助手 |
| `assistants/save` | 添加助手，或替换给定 `id` 的助手 |
| `assistants/delete` | 从列表中移除助手；使用它的对话仍可继续 |

名称最多 60 个字符，说明最多 200 个，指令最多 20,000 个。助手保存在 AIS Harness 主目录的 `data/assistants/assistants.json` 中。

-----

<a id="understand-the-implementation"></a>
## 了解实现

<details>
<summary>实现细节 — 点击展开</summary>

[`src/index.ts`](src/index.ts) 使用 `ctx.agentPresets.register()` 注册每个助手。其定义扩展所选模式并修改该模式的 `persona` 行，因此指令会取代模式的开场语句，模式之后的更改也会作用于助手。指令中的 `{{…}}` 按字面文本处理。

已删除的助手保留在文件中，并注册为隐藏预设。预设列表不会显示它，只有在打开使用它的对话时才加载其插件。

如果助手指定了模型，新对话会在其 Agent 启动时，或用户为未使用的对话选择该助手时，记录一次模型选择。用户之后仍可选择其他模型。subagent 和旁支对话沿用各自的模型规则。[`src/assistant-file.ts`](src/assistant-file.ts) 负责该文件及其限制。

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [Agent 预设注册表](../agent-preset-registry/README.zh.md) — 扩展、隐藏预设与修订版本。
- [Persona](../persona/README.zh.md) — 承载指令的行。
- [助手子系统](../../../docs/subsystems/assistants.zh.md) — Remote 约定。

<a id="model-experience"></a>
## 模型体验

### 助手指令

#### 模型看到什么

用户的指令原样作为 `deployment:persona-prefix` 段落。使用全部工具时，其后是标准模式的其他段落。仅使用网络工具时，指令就是完整的系统提示词，与对话模式相同。

#### Token 影响

指令包含在该对话的每个请求中，取代模式的开场语句。

#### KV Cache 影响

在整个对话中保持稳定。助手更改后，重新打开的对话会以追加更新的形式收到新指令。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- **更改较晚作用于已打开的对话** — 已开始的对话会沿用之前的指令，直到重启后再次打开。
- **来自其他进程的更改** — 在一个运行中的应用副本里保存的助手，要等另一个副本重启后才会出现在其中。
- **切换回普通模式** — 用户在新对话中改选没有指定模型的模式时，仍保留助手的模型。
- **已删除的文本仍在磁盘上** — 文件会为使用已删除助手的对话保留该助手。

<a id="dev-note"></a>
### 开发备注

无。
