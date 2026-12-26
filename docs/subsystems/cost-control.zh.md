# 费用控制

[English](cost-control.md) | 中文

[`@deepseek-ai/dsh-cost-control`](../../packages/llm/cost-control) 估算每个对话和每个自然月的费用，并在达到上限后拒绝有价格的模型的请求。用户通过[支出控件](../../packages/client/ui-cost-control)查看费用并设置上限。

每个对话以 `cost/price` 事件记录其模型的价格，`sessionCost` 投影为其日志中的用量计价。每月总额是 AIS Harness 主目录中的一个文件。[包参考](../../packages/llm/cost-control/README.zh.md)负责说明设置、计入的请求以及检查上限的时机。

<!-- BEGIN GENERATED cordis-surface (gen-cordis-catalog.ts) — do not edit between markers -->

<a id="cordis-surface"></a>

## Cordis API

Generated from source by `scripts/gen-cordis-catalog.ts` (verified fresh by `pnpm run verify-cordis-catalog` in doc-sync; regenerate with `pnpm run gen-cordis-catalog`) — the language sides differ only in locale-specific paired document paths. Signature blocks use a `ts cordis-catalog` fence and keep the original source JSDoc; dispatch modes are defined in the [primer](../cordis-primer.zh.md#dispatch-modes), and the framework-inherited `ctx` API lives in [cordis-api/inherited.md](../cordis-api/inherited.md).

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
