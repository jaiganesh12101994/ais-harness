# Memory

English | [中文](memory.zh.md)

[`@deepseek-ai/dsh-memory`](../../packages/context/memory) keeps short notes between conversations in one file of the AIS Harness home. The model changes them through the `memory` tool, and the user through the [Memory settings page](../../packages/client/ui-settings-memory).

At the first step of a turn, a conversation receives the notes that apply everywhere and those of its folder as one durable message. The message is added again only after its text changes or compaction runs. The [package reference](../../packages/context/memory/README.md) owns the limits, the file rules, and the exact text the model sees.

<!-- BEGIN GENERATED cordis-surface (gen-cordis-catalog.ts) — do not edit between markers -->

<a id="cordis-surface"></a>

## Cordis API

Generated from source by `scripts/gen-cordis-catalog.ts` (verified fresh by `pnpm run verify-cordis-catalog` in doc-sync; regenerate with `pnpm run gen-cordis-catalog`) — the language sides differ only in locale-specific paired document paths. Signature blocks use a `ts cordis-catalog` fence and keep the original source JSDoc; dispatch modes are defined in the [primer](../cordis-primer.md#dispatch-modes), and the framework-inherited `ctx` API lives in [cordis-api/inherited.md](../cordis-api/inherited.md).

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
