---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-12-26-memory-source

English | [中文](2026-12-26-memory-source.zh.md)

## Summary

Adds the `memory` source kind to messages that carry saved notes into a conversation.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

```yaml persistence-change
schemaVersion: 1
id: 2026-12-26-memory-source
baseline: false
changes:
  - root: "event:agent/inbox/spliced"
    previous: "2026-11-25-latest-reminder-source"
    after: "ec2da257889a5b5080631cec0e600fd668865b03e59962f63216eaaf1ebcfe62"
    decision: same-version
  - root: "event:developer/message"
    previous: "2026-11-25-latest-reminder-source"
    after: "7b5646c5b1ab7cb4882100aa69ffb8285645e53c267a0622708d0e69954e2d90"
    decision: same-version
  - root: "event:session/title-llm-request"
    previous: "2026-11-25-latest-reminder-source"
    after: "12aa5373f91e1c63a6a76f9f5863f073964a5ac1c2264108980ac896df2f16cf"
    decision: same-version
  - root: "event:user/message"
    previous: "2026-11-25-latest-reminder-source"
    after: "7e5f0fc5f1bf575df44adecaf8c2300e15aef32fb3a4e9cfeaa46c27e536ad00"
    decision: same-version
```

<a id="compatibility"></a>
## Compatibility

Existing records remain valid. The kind only attributes a message: readers without the memory plugin keep and replay the message content like any other sourced message. The memory plugin reads the kind to avoid repeating an unchanged list.

<a id="verification"></a>
## Verification

`pnpm exec vitest run packages/context/memory`: 14 tests passed, including delivery in a second Session, no repetition of an unchanged list, and a new delivery after a change and after compaction.

<a id="dev-note"></a>
## Dev Note

None.
