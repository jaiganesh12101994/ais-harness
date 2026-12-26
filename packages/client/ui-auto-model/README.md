---
description: "Controls for automatic model choice: the quick model on the Models page and a switch in the model menu."
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-auto-model

English | [中文](README.zh.md)

## Summary

**Settings → Models** gets a card where users choose the quick model that new chats start on. Once one is chosen, the model menu of a chat also shows a switch for automatic model choice. Both appear only while the Host runs `dsh-auto-model`.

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

The Web bundle mounts these controls. The card lists the same models as the model menu. Choosing a model also turns automatic choice on, and **None** keeps every chat on the chosen model. A saved model that no provider lists any more is shown as unavailable.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation details — click to expand</summary>

The package contributes one entry to `settings.models.footer` and one to `conversation.input.model.options` while the Host serves the `auto-model` settings. Both read and write the shared configuration form; the card reads the shared model catalog.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Automatic model choice](../../llm/auto-model/README.md) — when a chat uses which model.
- [Model selection](../ui-model-selection/README.md) — the model menu and shared catalog.

<a id="model-experience"></a>
## Model Experience

Indirectly, through `dsh-auto-model`, which applies the settings these controls edit.

#### KV Cache effect

Owned by `dsh-auto-model`; the controls add no request content.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- The switch applies to every chat, not only to the open one.

<a id="dev-note"></a>
### Dev Note

None.
