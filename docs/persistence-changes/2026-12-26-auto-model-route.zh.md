---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-12-26-auto-model-route

[English](2026-12-26-auto-model-route.md) | 中文

## 概述

添加 `auto-model/route` 事件，记录自动选择模型何时把 Session 转到其快速模型或主模型。

## 目录

- [声明](#declaration)
- [兼容性](#compatibility)
- [验证](#verification)
- [开发备注](#dev-note)

<a id="declaration"></a>
## 声明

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
## 兼容性

已有记录仍然有效。该事件仅写入日志，从不进入模型历史。随后的 `model/selection` 事件已经设置模型，因此没有该插件的读取方会继续使用正确的模型。

<a id="verification"></a>
## 验证

`pnpm exec vitest run packages/llm/auto-model`：12 个测试通过，包括从快速模型开始、移交、停留在主模型以及关闭开关。

<a id="dev-note"></a>
## 开发备注

无。
