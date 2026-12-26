---
description: "The Assistants page: create, edit and delete assistants, and start chats with them."
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-assistants

English | [中文](README.zh.md)

## Summary

**Assistants** in the sidebar opens a page where users write their own assistants or start from a ready-made one, and open chats with them.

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

The Web bundle mounts the page. **New assistant** and **Use** on a ready-made assistant open the same form; nothing is stored until **Save**. **Start chat** opens an unused chat with the assistant. An assistant can also be picked in the mode menu beside the message box of a new chat.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation details — click to expand</summary>

The package registers one `main` panel and one `sidebar.panellist` entry. [`src/client/assistants-controller.ts`](src/client/assistants-controller.ts) reads the list again after every change. [`src/client/templates.ts`](src/client/templates.ts) holds the ready-made assistants: names and descriptions come from the dictionaries, and the instructions are English text that asks the model to answer in the user's language.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Assistants](../../preset/assistants/README.md) — storage, tools and models.
- [Agent preset pickers](../ui-agent-preset/README.md) — the mode menu.

<a id="model-experience"></a>
## Model Experience

Indirectly, through `dsh-assistants`, which registers the instructions.

#### KV Cache effect

None; the page changes no started conversation.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- Unsaved text in the form is lost when the user opens another page.
- The instructions of ready-made assistants are not translated.

<a id="dev-note"></a>
### Dev Note

None.
