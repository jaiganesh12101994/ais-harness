# Cost control

English | [中文](cost-control.zh.md)

[`@deepseek-ai/dsh-cost-control`](../../packages/llm/cost-control) estimates the cost of each conversation and calendar month, and refuses requests of priced models once a limit is reached. Users see the costs and set the limits through the [spending controls](../../packages/client/ui-cost-control).

Each conversation records the price of its model as a `cost/price` event, and the `sessionCost` projection prices the usage in its log. The monthly total is one file of the AIS Harness home. The [package reference](../../packages/llm/cost-control/README.md) owns the settings, the counted requests and the limits' timing.

<!-- BEGIN GENERATED cordis-surface (gen-cordis-catalog.ts) — do not edit between markers -->

<a id="cordis-surface"></a>

## Cordis API

Generated from source by `scripts/gen-cordis-catalog.ts` (verified fresh by `pnpm run verify-cordis-catalog` in doc-sync; regenerate with `pnpm run gen-cordis-catalog`) — the language sides differ only in locale-specific paired document paths. Signature blocks use a `ts cordis-catalog` fence and keep the original source JSDoc; dispatch modes are defined in the [primer](../cordis-primer.md#dispatch-modes), and the framework-inherited `ctx` API lives in [cordis-api/inherited.md](../cordis-api/inherited.md).

<a id="ctxspending--spending"></a>

### `ctx.spending` — `Spending`

Owns the monthly totals file, the `sessionCost` projection, and the spending limits.

```ts cordis-catalog
/**
 * Read the estimated cost of the current calendar month on this computer.
 * @returns the total and the cost of each model.
 */
@Remote async month(): Promise<MonthlySpending>

/**
 * Check the monthly limit before a request that belongs to no conversation.
 * @param route - provider and model of the request.
 * @param signal - cancels the price lookup.
 * @throws {LlmError} `SPENDING_LIMIT` when the model has a price and the month reached its limit.
 */
async admit(route: Route, signal: AbortSignal): Promise<void>

/**
 * Add a finished request that belongs to no conversation to the month.
 * @param route - provider and model that served it.
 * @param usage - tokens the provider reported.
 * @returns its estimated cost in US dollars, or undefined without a known price.
 */
async charge(route: Route, usage: TokenUsage): Promise<number | undefined>
```

Source: [`packages/llm/cost-control/src/index.ts`](../../packages/llm/cost-control/src/index.ts)

<a id="spending-events"></a>

### `spending/*` events

<a id="spendingchanged--emit"></a>

#### `spending/changed` — emit

This process added a cost to the monthly total. Payload-free; consumers re-read `ctx.spending.month()` (Remote `spending/month`). Fires after the file is replaced. Listener failures cannot veto the change.

```ts cordis-catalog
/**
 * This process added a cost to the monthly total. Payload-free; consumers re-read `ctx.spending.month()` (Remote
 * `spending/month`). Fires after the file is replaced. Listener failures cannot veto the change.
 * @mode emit
 */
'spending/changed'(): void
```

Source: [`packages/llm/cost-control/src/types.ts`](../../packages/llm/cost-control/src/types.ts)
<!-- END GENERATED cordis-surface -->
