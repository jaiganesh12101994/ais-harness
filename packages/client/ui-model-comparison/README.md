---
description: "The Compare page: one question, two to four models, and their answers side by side."
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-model-comparison

English | [中文](README.zh.md)

## Summary

**Compare** in the sidebar opens a page where users write a question, choose two to four models, and watch the answers arrive side by side with their time, output tokens and estimated cost.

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

The Web bundle mounts the page. `Ctrl+Enter` (`⌘+Enter` on a Mac) in the question starts the comparison. **Stop** ends every unfinished answer and keeps its text. **Ask in a new chat** opens a chat on that model with the question as its draft. The question, models and answers stay until the app window reloads.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation details — click to expand</summary>

The package registers one `main` panel and one `sidebar.panellist` entry. [`src/client/comparison-controller.ts`](src/client/comparison-controller.ts) opens one `modelComparison/answer` stream per model and collects text for 60 ms before each update.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Model comparison](../../llm/model-comparison/README.md) — what each model receives.
- [Model selection](../ui-model-selection/README.md) — the shared model catalog.

<a id="model-experience"></a>
## Model Experience

Indirectly, through `dsh-model-comparison`, which sends the question.

#### KV Cache effect

None; the page changes no conversation.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- Answers are not saved, and there are no follow-up questions on the page.
- Questions are text only.

<a id="dev-note"></a>
### Dev Note

None.
