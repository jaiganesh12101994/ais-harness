---
description: "Estimated cost of each conversation and calendar month, and spending limits checked before every model request."
kind: "package-reference"
---

# @deepseek-ai/dsh-cost-control

English | [中文](README.zh.md)

## Summary

This package estimates what each conversation and each calendar month cost from token usage and token prices, and refuses the next model request once a spending limit is reached. The amounts are estimates in US dollars; the provider's bill is authoritative.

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
- id: cost-control
  name: '@deepseek-ai/dsh-cost-control'
```

| Field | Default | Meaning |
|---|---|---|
| `chatLimit` | `0` | Most one conversation may cost; `0` sets no limit |
| `monthLimit` | `0` | Most all conversations may cost in one local calendar month; `0` sets no limit |
| `prices` | `[]` | Prices per million tokens as `{ provider, model, input, output, cacheRead, cacheWrite }`; an entry replaces the included or adapter-published price |

The package includes the published prices of the official DeepSeek models. The pi-ai adapter publishes the prices of its catalog. A model without a price, such as a local one, costs nothing here and is never refused.

A limit is checked before each request of a priced model, so the last request can exceed it. A refused request ends the turn with the `SPENDING_LIMIT` failure. Raising the limit or choosing a model without a price lets the conversation continue.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation details — click to expand</summary>

[`src/index.ts`](src/index.ts) appends a `cost/price` event in `agent/pre-step` when the price of the selected model differs from the one the Session last recorded, so later price changes do not alter past costs. [`src/cost.ts`](src/cost.ts) folds those records and the reported usage of every assistant message, discarded attempt and compaction summary into the `sessionCost` projection. Rates that depend on the prompt size apply to the whole request.

[`src/spending-file.ts`](src/spending-file.ts) keeps the last 24 months in `data/spending/months.json` of the AIS Harness home. Costs are added as requests finish, under a lock shared by every process.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Cost control subsystem](../../../docs/subsystems/cost-control.md) — the Remote contract and event.
- [Spending controls](../../client/ui-cost-control/README.md) — where users see costs and set limits.
- [Token meter](../token-meter/README.md) — token counts of a conversation.

<a id="model-experience"></a>
## Model Experience

None, as the package adds nothing to a request and only decides whether the request is sent.

#### KV Cache effect

None.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **Reported usage only** — a request whose provider reports no usage is not counted, and neither are requests outside a conversation's log, such as title generation.
- **Copied conversations** — a fork starts with the cost of the history it copied; the monthly total counts that history once.
- **An unreadable totals file** — while a monthly limit is set, requests of priced models fail until the file is fixed or moved.
- **Subagents** — a subagent has its own conversation and its own chat limit; its cost counts toward the month.

<a id="dev-note"></a>
### Dev Note

None.
