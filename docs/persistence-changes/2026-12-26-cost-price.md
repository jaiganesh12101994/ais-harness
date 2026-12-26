---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-12-26-cost-price

English | [中文](2026-12-26-cost-price.zh.md)

## Summary

Adds the `cost/price` event, which records the token prices of a model route when they differ from the last recorded ones, so that the estimated cost of a Session does not change with later prices.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

```yaml persistence-change
schemaVersion: 1
id: 2026-12-26-cost-price
baseline: false
changes:
  - root: "event:cost/price"
    previous: null
    after: "769366ce2b51fb4785e986cafe9497bd9b15e441143c22552613441592ddb30d"
    decision: same-version
```

<a id="compatibility"></a>
## Compatibility

Additive. Existing Sessions contain no such event and show no cost for their earlier requests. Readers that do not know the event keep the rest of the log unchanged, and no model-visible content depends on it.

<a id="verification"></a>
## Verification

Unit tests fold recorded prices, price changes, and removed prices into the Session cost.

<a id="dev-note"></a>
## Dev Note

None.
