# 记忆

[English](memory.md) | 中文

[`@deepseek-ai/dsh-memory`](../../packages/context/memory) 在 AIS Harness 主目录的一个文件中保存对话之间的简短笔记。模型通过 `memory` 工具更改笔记，用户通过[“记忆”设置页面](../../packages/client/ui-settings-memory)更改笔记。

在一轮的第一步，对话会以一条持久消息收到适用于所有项目的笔记及其文件夹的笔记。只有在文本更改或压缩运行之后才会再次添加该消息。[包参考](../../packages/context/memory/README.zh.md)负责说明限制、文件规则以及模型看到的确切文本。

<!-- BEGIN GENERATED cordis-surface (gen-cordis-catalog.ts) — do not edit between markers -->

<a id="cordis-surface"></a>

## Cordis API

Generated from source by `scripts/gen-cordis-catalog.ts` (verified fresh by `pnpm run verify-cordis-catalog` in doc-sync; regenerate with `pnpm run gen-cordis-catalog`) — the language sides differ only in locale-specific paired document paths. Signature blocks use a `ts cordis-catalog` fence and keep the original source JSDoc; dispatch modes are defined in the [primer](../cordis-primer.zh.md#dispatch-modes), and the framework-inherited `ctx` API lives in [cordis-api/inherited.md](../cordis-api/inherited.md).

<a id="ctxmemories--memorystore"></a>

### `ctx.memories` — `MemoryStore`

Owns the notes file, the `memory` tool, and the list each conversation receives.

```ts cordis-catalog
/**
 * List every saved note.
 * @returns notes in the order they were added.
 */
@Remote list(): Promise<MemoryNote[]>

/**
 * Add a note or replace one's text, then announce `memory/changed`.
 * @param request - the note; its text is stored on one line.
 * @returns the stored note.
 */
@Remote async save(request: MemorySaveRequest): Promise<MemoryNote>

/**
 * Remove one note, then announce `memory/changed`.
 * @param id - the note's id.
 * @returns the removed note.
 */
@Remote async delete(id: string): Promise<MemoryNote>
```

Source: [`packages/context/memory/src/index.ts`](../../packages/context/memory/src/index.ts)

<a id="memory-events"></a>

### `memory/*` events

<a id="memorychanged--emit"></a>

#### `memory/changed` — emit

A note was saved or removed through this process. Payload-free; consumers re-read `ctx.memories.list()` (Remote `memories/list`). Fires after the file is replaced. Listener failures cannot veto the change.

```ts cordis-catalog
/**
 * A note was saved or removed through this process. Payload-free; consumers re-read `ctx.memories.list()`
 * (Remote `memories/list`). Fires after the file is replaced. Listener failures cannot veto the change.
 * @mode emit
 */
'memory/changed'(): void
```

Source: [`packages/context/memory/src/types.ts`](../../packages/context/memory/src/types.ts)
<!-- END GENERATED cordis-surface -->
