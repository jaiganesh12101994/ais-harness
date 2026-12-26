# Model comparison

English | [中文](model-comparison.zh.md)

[`@deepseek-ai/dsh-model-comparison`](../../packages/llm/model-comparison) streams the answer of one model to one question outside any conversation. The [Compare page](../../packages/client/ui-model-comparison) opens one stream per chosen model.

Nothing is stored: closing a stream stops its request, and the page keeps the answers only until its window reloads. The [package reference](../../packages/llm/model-comparison/README.md) owns the frames and what the model receives.

<!-- BEGIN GENERATED cordis-surface (gen-cordis-catalog.ts) — do not edit between markers -->

<a id="cordis-surface"></a>

## Cordis API

Generated from source by `scripts/gen-cordis-catalog.ts` (verified fresh by `pnpm run verify-cordis-catalog` in doc-sync; regenerate with `pnpm run gen-cordis-catalog`) — the language sides differ only in locale-specific paired document paths. Signature blocks use a `ts cordis-catalog` fence and keep the original source JSDoc; dispatch modes are defined in the [primer](../cordis-primer.md#dispatch-modes), and the framework-inherited `ctx` API lives in [cordis-api/inherited.md](../cordis-api/inherited.md).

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
