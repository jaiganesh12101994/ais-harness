---
description: "Stores the user's own assistants and registers each one as an agent preset with its own instructions, tools and model."
kind: "package-reference"
---

# @deepseek-ai/dsh-assistants

English | [中文](README.zh.md)

## Summary

An assistant is an agent preset that a user writes in the app: a name, instructions, a choice of tools, and optionally a model. This package stores assistants and registers them, so the mode pickers, the chat header and subagents treat them like any other preset. The [Assistants page](../../client/ui-assistants/README.md) edits them.

## Table of Contents

- [Use this package](#use-this-package)
- [Understand the implementation](#understand-the-implementation)
- [Further Exploration](#further-exploration)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)
- [Dev Note](#dev-note)

-----

<a id="use-this-package"></a>
## Use this package

```yaml
- id: assistants
  name: '@deepseek-ai/dsh-assistants'
```

| Field | Default | Meaning |
|---|---|---|
| `maxAssistants` | `20` | Most assistants a user can have. Each keeps its plugins loaded |

The profile must declare the `standard` and `chat` presets that assistants extend, and make `@deepseek-ai/dsh-persona` resolvable from the bundle that declares them.

| Remote | Effect |
|---|---|
| `assistants/list` | Assistants in the order they were added |
| `assistants/save` | Adds an assistant, or replaces the one whose `id` is given |
| `assistants/delete` | Removes an assistant from the list; its chats keep working |

A name has at most 60 characters, a description 200, and instructions 20,000. Assistants are stored in `data/assistants/assistants.json` in the AIS Harness home.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation details — click to expand</summary>

[`src/index.ts`](src/index.ts) registers each assistant with `ctx.agentPresets.register()`. The definition extends the chosen mode and changes its `persona` row, so the instructions take the place of the mode's opening line and later changes to the mode also reach the assistant. `{{…}}` in instructions is literal text.

A deleted assistant stays in the file and is registered as a hidden preset. Rosters leave it out, and its plugins load only when a chat that uses it opens.

A new chat with an assistant that names a model gets a recorded model selection when its Agent starts, or when the user picks the assistant for an unused chat. The user can choose another model afterwards. Subagents and side chats keep their own model rules. [`src/assistant-file.ts`](src/assistant-file.ts) owns the file and its limits.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Agent preset registry](../agent-preset-registry/README.md) — extension, hidden presets and revisions.
- [Persona](../persona/README.md) — the row that carries the instructions.
- [Assistants subsystem](../../../docs/subsystems/assistants.md) — the Remote contract.

<a id="model-experience"></a>
## Model Experience

### Assistant instructions

#### What the model sees

The user's instructions as the `deployment:persona-prefix` section, exactly as written. With all tools, the other sections of Standard mode follow. With web tools only, the instructions are the complete system prompt, as in Chat mode.

#### Token effect

The instructions are part of every request of the chat, in place of the mode's opening line.

#### KV Cache effect

Stable for the whole chat. After an assistant changes, a chat that is opened again receives the new instructions as an appended update.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **Changes reach open chats late** — a chat that has started keeps the earlier instructions until it is opened again after a restart.
- **Changes from another process** — an assistant saved in one running copy of the app appears in another copy after that copy restarts.
- **Switching back** — a new chat keeps an assistant's model when the user then picks a mode without one.
- **Deleted text stays on disk** — the file keeps a deleted assistant for the chats that use it.

<a id="dev-note"></a>
### Dev Note

None.
