---
description: "Automatic model choice: new chats start on a quick model and move to the chosen model when a task needs it."
kind: "package-reference"
---

# @deepseek-ai/dsh-auto-model

English | [中文](README.zh.md)

## Summary

`dsh-auto-model` starts new chats on a quick model and moves them to the model the user chose when a task needs more. The move happens once, and the chat then stays on that model. The Web bundle loads the package, which does nothing until a quick model is chosen.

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
- id: auto-model
  name: '@deepseek-ai/dsh-auto-model'
```

| Field | Default | Meaning |
|---|---|---|
| `enabled` | `true` | Whether new chats start on the quick model; turning it off moves open chats back at their next turn |
| `model` | `none` | The quick model as `{ provider, model }`; `none` keeps every chat on the chosen model |
| `maxInputChars` | `2000` | Longest message, in characters, that the quick model receives |
| `maxSteps` | `5` | Most steps one turn runs on the quick model |
| `minMainContextTokens` | `90000` | Smallest context window, after the output reservation, that the chosen model needs to take over a chat |

A new chat starts on the quick model when its first message is short text, the provider lists the model, and the chosen model has a large enough context window. It moves to the chosen model when the quick model hands over, a message is long or has an attachment, a turn takes more than `maxSteps` steps, or the previous turn failed. A model the user picks in the chat always wins and ends automatic choice there. Subagents, side chats and work that no user message started never use the quick model.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation details — click to expand</summary>

[`src/index.ts`](src/index.ts) decides in `agent/turn-starting`, before the turn reads its model, and counts steps in `agent/pre-step`. Each move appends an `auto-model/route` event and then selects the model through `agent.model`; the user's default model is never changed. A Session projection folds these events, so a resumed chat keeps its state. [`src/tool.ts`](src/tool.ts) defines `use_main_model`, which is registered only for an Agent that runs on its quick model.

The model details are read once for a new chat. If it fails or takes longer than three seconds, the chat starts on the chosen model.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Automatic model choice controls](../../client/ui-auto-model/README.md) — where users choose the quick model and switch the feature.
- [Auxiliary models](../auxiliary-model/README.md) — models for titles, reports and other background tasks.
- [Agent lifecycle](../../../docs/agent-lifecycle.md) — when a turn reads its model.

<a id="model-experience"></a>
## Model Experience

### Hand-over tool

#### What the model sees

The [`use_main_model` schema](../../../docs/tool-catalog.md#deepseek-aidsh-auto-model), only while a chat runs on its quick model. Its result is `<model id> continues this conversation. Complete the user's request.` The chosen model also receives the usual notice that the model changed.

#### Token effect

A fixed schema cost per quick-model request, and one extra request when the quick model hands over.

#### KV Cache effect

Prefix-stable on the quick model. A move starts a new cache on the chosen model; it happens at most once in a chat.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **The quick model decides** — a weak quick model can answer a request that it should have handed over; the user can pick another model at any time.
- **A failed turn is not repeated** — when the quick model fails, the next message uses the chosen model.
- **Small context windows** — [compaction](../../compaction/compaction-basic/README.md) refuses a switch to a model whose window its headroom fills. A chat whose chosen model has less than `minMainContextTokens`, or an unknown window, therefore never uses the quick model. Lower the value together with that model's compaction headroom.
- **One direction** — a chat does not return to the quick model after it moved.

<a id="dev-note"></a>
### Dev Note

None.
