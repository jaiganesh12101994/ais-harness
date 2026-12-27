---
description: "泰米尔语界面语言：1,851 条已翻译文本，其余显示英文。"
kind: "package-reference"
---

# @deepseek-ai/dsh-client-locale-tamil

[English](README.md) | 中文

## 概述

该包在**设置 → 通用 → 语言**中添加 **தமிழ்**。它翻译对话界面、侧边栏、设置页面和模型工具。未覆盖的文本显示英文。

## 目录

- [使用本包](#use-this-package)
- [了解实现](#understand-the-implementation)
- [延伸阅读](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与延期工作](#known-limitations-and-deferred-work)
- [开发备注](#dev-note)

-----

<a id="use-this-package"></a>
## 使用本包

Web bundle 挂载此包。在语言设置中选择 தமிழ்；首选语言为泰米尔语的浏览器会以泰米尔语启动。移除该插件后，界面会回到下一个可用语言。

-----

<a id="understand-the-implementation"></a>
## 了解实现

<details>
<summary>实现细节 — 点击展开</summary>

`dictionaries/app.ts` 和 `dictionaries/settings.ts` 按 locale 命名空间保存纯文本。入口将每个命名空间注册到 `ta`，然后以英文为回退添加该语言。键不会在编译时与其所属包核对，因此已移除的键会被忽略，新键显示英文。

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [Locale](../locale/README.zh.md) — 语言注册、偏好和回退。

<a id="model-experience"></a>
## 模型体验

无。该包只更改界面文本。

#### KV Cache 影响

无。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- 插件管理器的大部分内容、自动化任务、桌面菜单和更新窗口、登录和配对页面以及实验性插件仍为英文。
- 包标题和描述仍为英文。
- 译文尚未经过母语者审阅。

<a id="dev-note"></a>
### 开发备注

无。
