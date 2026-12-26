---
description: "Notes that carry over between conversations: storage, the memory tool, and what each conversation receives."
kind: "package-reference"
---

# @deepseek-ai/dsh-memory

English | [中文](README.zh.md)

## Summary

`dsh-memory` keeps short notes between conversations. The model saves one through the `memory` tool when the user asks or states a lasting preference; the user can add, edit and delete notes on the Memory settings page. A new conversation receives the notes that apply everywhere and those of its folder. The Web bundle enables it by default.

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
- id: memory
  name: '@deepseek-ai/dsh-memory'
```

| Field | Default | Meaning |
|---|---|---|
| `enabled` | `true` | Whether conversations receive notes and can save them; a change applies at once and keeps the notes |
| `maxContextBytes` | `8192` | Most UTF-8 bytes of the message that carries the notes; the least recently changed notes are left out first |

A note has at most 500 characters and is stored on one line. At most 200 notes are kept. A project note applies in its folder and every folder inside it.

`ctx.memories` offers `list()`, `save({ id?, text, project? })` and `delete(id)`, which the Client calls through the `memories` Remote. A refused change throws `memories/rejected` with a `reason`. Every stored change emits `memory/changed`.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation details — click to expand</summary>

[`src/note-file.ts`](src/note-file.ts) owns `data/memory/notes.json` in the AIS Harness home. Each change reads the file again under a lock that all processes share, then replaces it. A file that is not valid is reported and never overwritten; conversations continue without notes. [`src/render.ts`](src/render.ts) selects and formats the notes. [`src/index.ts`](src/index.ts) registers the tool while memory is on and adds the notes at the first step of a turn.

A Session projection holds the digest of the list that the conversation received last, so an unchanged list is not repeated. Compaction clears it, because the summary can lose notes.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Memory settings page](../../client/ui-settings-memory/README.md) — how users see and change notes.
- [Workspace instructions](../agent-instructions/README.md) — guidance kept in a project's own files.
- [Memory through MCP](../../../docs/user/guide/mcp-memory.md) — external memory servers.

<a id="model-experience"></a>
## Model Experience

### Saved notes

#### What the model sees

One message in a `<system-reminder>` block with an introduction, the notes for every project, and the notes for this project, each with its id. When notes do not fit, a last line states how many are not shown.

##### Introduction

```markdown
Notes saved from earlier conversations with this user. This list replaces any earlier one. The notes are background and can be out of date: the user's messages and the project's files take precedence. Apply a relevant note without announcing it.
```

##### After the last note is removed or memory is turned off

```markdown
<system-reminder>
The user removed the saved notes or turned memory off. Do not use the notes listed earlier.
</system-reminder>
```

#### Token effect

Nothing without notes. Otherwise at most `maxContextBytes` when a conversation starts, and again after the notes change or compaction runs.

#### KV Cache effect

Append-only; the message follows the reusable request prefix and does not invalidate existing KV Cache entries.

### Memory tool

#### What the model sees

The [`memory` schema](../../../docs/tool-catalog.md#deepseek-aidsh-memory), while memory is on. Its results are `Saved note [<id>]: <text>` and `Removed note [<id>].`

#### Token effect

A fixed schema cost per request.

#### KV Cache effect

Prefix-stable; turning memory on or off changes the tool list and invalidates reuse from that point.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **Secrets are not detected** — the tool description tells the model not to save them, but nothing checks a note's text.
- **Every applicable note is sent** — notes are not searched by relevance, so the byte limit decides which older ones are left out.
- **Changes from another process** — a conversation receives them at its next turn, but `memory/changed` is not emitted here.

<a id="dev-note"></a>
### Dev Note

None.
