# 助手

[English](assistants.md) | 中文

[`@deepseek-ai/dsh-assistants`](../../packages/preset/assistants) 保存用户自己的助手，并把每个助手注册为扩展标准模式或对话模式的 Agent 预设。[助手页面](../../packages/client/ui-assistants)用于编辑它们。

更改逐个执行：先写入文件，再替换预设，然后发出 `assistants/changed`。删除助手会隐藏其预设而不是移除，因此记录了它的对话仍可打开。[包参考](../../packages/preset/assistants/README.zh.md)负责说明各项限制以及模型收到的内容。

<!-- BEGIN GENERATED cordis-surface (gen-cordis-catalog.ts) — do not edit between markers -->

<a id="cordis-surface"></a>

## Cordis API

Generated from source by `scripts/gen-cordis-catalog.ts` (verified fresh by `pnpm run verify-cordis-catalog` in doc-sync; regenerate with `pnpm run gen-cordis-catalog`) — the language sides differ only in locale-specific paired document paths. Signature blocks use a `ts cordis-catalog` fence and keep the original source JSDoc; dispatch modes are defined in the [primer](../cordis-primer.zh.md#dispatch-modes), and the framework-inherited `ctx` API lives in [cordis-api/inherited.md](../cordis-api/inherited.md).

<a id="ctxassistants--assistantstore"></a>

### `ctx.assistants` — `AssistantStore`

Owns the assistants file, registers each assistant as an agent preset, and starts its chats on its model.

```ts cordis-catalog
/**
 * List the assistants that new chats can use.
 * @returns assistants in the order they were added.
 */
@Remote async list(): Promise<Assistant[]>

/**
 * Add an assistant or replace one's content, then announce `assistants/changed`. Open chats keep the earlier content
 * until they are opened again after a restart.
 * @param request - the assistant.
 * @returns the stored assistant.
 */
@Remote async save(request: AssistantSaveRequest): Promise<Assistant>

/**
 * Remove an assistant from the list, then announce `assistants/changed`. Its chats keep working, so its content stays
 * in the file.
 * @param id - the assistant's id.
 * @returns the removed assistant.
 */
@Remote async delete(id: string): Promise<Assistant>
```

Source: [`packages/preset/assistants/src/index.ts`](../../packages/preset/assistants/src/index.ts)

<a id="assistants-events"></a>

### `assistants/*` events

<a id="assistantschanged--emit"></a>

#### `assistants/changed` — emit

An assistant was saved or deleted through this process. Payload-free; consumers re-read `ctx.assistants.list()` (Remote `assistants/list`). Fires after new chats can use the change. Listener failures cannot veto it.

```ts cordis-catalog
/**
 * An assistant was saved or deleted through this process. Payload-free; consumers re-read `ctx.assistants.list()`
 * (Remote `assistants/list`). Fires after new chats can use the change. Listener failures cannot veto it.
 * @mode emit
 */
'assistants/changed'(): void
```

Source: [`packages/preset/assistants/src/types.ts`](../../packages/preset/assistants/src/types.ts)
<!-- END GENERATED cordis-surface -->
