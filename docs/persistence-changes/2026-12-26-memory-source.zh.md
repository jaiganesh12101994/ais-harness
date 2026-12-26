---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-12-26-memory-source

[English](2026-12-26-memory-source.md) | 中文

## 概述

为把已保存笔记带入对话的消息添加 `memory` 来源类型。

## 目录

- [声明](#declaration)
- [兼容性](#compatibility)
- [验证](#verification)
- [开发备注](#dev-note)

<a id="declaration"></a>
## 声明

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
## 兼容性

已有记录仍然有效。该类型只标注消息来源：没有记忆插件的读取方会像其他带来源的消息一样保留并回放消息内容。记忆插件读取该类型以避免重复未更改的列表。

<a id="verification"></a>
## 验证

`pnpm exec vitest run packages/context/memory`：14 个测试通过，包括在第二个 Session 中送达、不重复未更改的列表，以及在更改后和压缩后重新送达。

<a id="dev-note"></a>
## 开发备注

无。
