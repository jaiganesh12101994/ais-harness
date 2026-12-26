---
description: "Cost of the open chat below the composer, and a Models page card with this month's cost and the spending limits."
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-cost-control

English | [中文](README.zh.md)

## Summary

The composer shows the estimated cost of the open chat, and **Settings → Models** gets a card with this month's cost per model and the two spending limits. Both appear only while the Host runs `dsh-cost-control`.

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

The Web bundle mounts these controls. The chat cost appears after the first request with a price; a `+` marks a chat that also used a model without one. A limit is saved on Enter or when its field loses focus, and an empty field removes it.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation details — click to expand</summary>

The package contributes one entry to `conversation.composer.dock`, which reads the `sessionCost` projection, and one to `settings.models.footer`, which reads `spending/month` and edits the `cost-control` settings. The card reads the month again after `spending/changed` and after a reconnect.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Cost control](../../llm/cost-control/README.md) — how costs are estimated and limits applied.
- [Chat](../ui-chat/README.md) — the token usage figures beside the cost.

<a id="model-experience"></a>
## Model Experience

Indirectly, through `dsh-cost-control`, which applies the limits this card edits.

#### KV Cache effect

None; the controls add no request content.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- Prices can only be edited in the plugin settings, not on the card.

<a id="dev-note"></a>
### Dev Note

None.
