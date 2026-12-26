# 模型比较

[English](model-comparison.md) | 中文

[`@deepseek-ai/dsh-model-comparison`](../../packages/llm/model-comparison) 在任何对话之外流式传输一个模型对一个问题的回答。[比较页面](../../packages/client/ui-model-comparison)为每个所选模型打开一个流。

不保存任何内容：关闭流会停止其请求，页面仅在窗口重新加载之前保留回答。[包参考](../../packages/llm/model-comparison/README.zh.md)负责说明各帧以及模型收到的内容。

<!-- BEGIN GENERATED cordis-surface (gen-cordis-catalog.ts) — do not edit between markers -->

<a id="cordis-surface"></a>

## Cordis API

Generated from source by `scripts/gen-cordis-catalog.ts` (verified fresh by `pnpm run verify-cordis-catalog` in doc-sync; regenerate with `pnpm run gen-cordis-catalog`) — the language sides differ only in locale-specific paired document paths. Signature blocks use a `ts cordis-catalog` fence and keep the original source JSDoc; dispatch modes are defined in the [primer](../cordis-primer.zh.md#dispatch-modes), and the framework-inherited `ctx` API lives in [cordis-api/inherited.md](../cordis-api/inherited.md).

<a id="ctxmodelcomparison--modelcomparison"></a>

### `ctx.modelComparison` — `ModelComparison`

Streams the answer of one model to one question, without tools, history or project instructions.

```ts cordis-catalog
/**
 * Ask one model. The provider receives only the question; reasoning is reported, not shown.
 * @param request - the model and the question.
 * @param signal - cancellation owned by the Remote stream carrier; it stops the request.
 * @returns progress frames; a provider failure or a reached spending limit is a `failed` frame.
 */
@Remote({ mode: 'stream' }) async *answer(request: ComparisonRequest, signal: AbortSignal): AsyncIterable<ComparisonFrame>
```

Source: [`packages/llm/model-comparison/src/index.ts`](../../packages/llm/model-comparison/src/index.ts)
<!-- END GENERATED cordis-surface -->
