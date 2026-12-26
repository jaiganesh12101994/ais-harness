---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-12-26-cost-price

[English](2026-12-26-cost-price.md) | 中文

## 概述

新增 `cost/price` 事件：当模型路由的 token 价格与上次记录的价格不同时予以记录，使 Session 的估算费用不会随之后的价格变化而改变。

## 目录

- [声明](#declaration)
- [兼容性](#compatibility)
- [验证](#verification)
- [开发备注](#dev-note)

<a id="declaration"></a>
## 声明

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
## 兼容性

仅为新增。现有 Session 不包含该事件，其先前的请求不显示费用。不识别该事件的读取方会保持日志其余部分不变，且没有任何模型可见内容依赖它。

<a id="verification"></a>
## 验证

单元测试将已记录的价格、价格变化和被移除的价格折叠为 Session 费用。

<a id="dev-note"></a>
## 开发备注

无。
