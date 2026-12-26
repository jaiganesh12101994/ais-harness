---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-12-26-auto-model-route

English | [中文](2026-12-26-auto-model-route.zh.md)

## Summary

Adds the `auto-model/route` event, which records when automatic model choice moves a Session to its quick or main model.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

```yaml persistence-change
schemaVersion: 1
id: 2026-12-26-auto-model-route
baseline: false
changes:
  - root: "event:auto-model/route"
    previous: null
    after: "66278c03ebe0520af9b840a89aaf29e401879de6f9881941c06a0536e7ae1602"
    decision: same-version
```

<a id="compatibility"></a>
## Compatibility

Existing records remain valid. The event is log-only and never enters model history. The `model/selection` event that follows it already sets the model, so readers without the plugin continue on the right model.

<a id="verification"></a>
## Verification

`pnpm exec vitest run packages/llm/auto-model`: 12 tests passed, including starting on the quick model, handing over, staying on the main model, and the off switch.

<a id="dev-note"></a>
## Dev Note

None.
