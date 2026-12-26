---
description: "Streams the answer of one model to one question outside any conversation, so that a page can show several answers side by side."
kind: "package-reference"
---

# @deepseek-ai/dsh-model-comparison

English | [中文](README.zh.md)

## Summary

This package asks one model one question and streams the answer. The [Compare page](../../client/ui-model-comparison/README.md) calls it once per chosen model. The question belongs to no conversation, and the answer is not stored.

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
- id: model-comparison
  name: '@deepseek-ai/dsh-model-comparison'
```

The plugin has no settings. `modelComparison/answer` takes `{ provider, model, question }` and yields frames: `thinking` when reasoning starts, `text` for each part of the answer, and one last `done` or `failed` frame. `done` carries the duration, token usage and estimated cost. A question can have up to 100,000 characters. Closing the stream stops the request.

While [cost control](../cost-control/README.md) runs, each answer counts toward the monthly total, and a reached monthly limit refuses models that have a price.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation details — click to expand</summary>

[`src/index.ts`](src/index.ts) forwards one `ctx.llm.stream()` call. Provider failures and refused requests become `failed` frames, so one failing model does not affect the others.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Model comparison subsystem](../../../docs/subsystems/model-comparison.md) — the Remote contract.
- [LLM streaming](../../../docs/subsystems/llm-streaming.md) — the chunks a provider adapter emits.

<a id="model-experience"></a>
## Model Experience

### Question

#### What the model sees

One user message with the `question` text, exactly as written. There is no system prompt, history, tool, note or project instruction.

#### Token effect

The question is billed once for each chosen model.

#### KV Cache effect

None; the requests are separate from every conversation.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **No retry** — a failed answer is not requested again automatically.
- **Default reasoning effort** — every model runs with its provider's default effort.
- **Stopped answers** — a stopped answer counts toward the month only if the provider had already reported its usage.

<a id="dev-note"></a>
### Dev Note

None.
