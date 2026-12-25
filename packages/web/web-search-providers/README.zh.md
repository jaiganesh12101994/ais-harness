---
description: "ctx.web 的 Brave Search、Tavily 与 SearXNG 搜索提供方：密钥、服务器地址、选择与失败。"
kind: "package-reference"
---

# @deepseek-ai/dsh-web-search-providers

[English](README.md) | 中文

## 概述

无需 DeepSeek 凭据，即可通过 Brave Search、Tavily 或 SearXNG 服务器搜索网页。插件在 `ctx.web` 上注册 `brave`、`tavily` 与 `searxng`。每个提供方只在被选为搜索提供方时运行，因此挂载本插件不会改变自动选择。Brave 与 Tavily 需要用户自己的 API Key；SearXNG 需要服务器地址，不需要密钥。这些提供方只负责搜索；网页获取仍由所选的获取提供方完成。

## 目录

- [使用本包](#use-this-package)
- [模型体验](#model-experience)
- [已知限制与延期工作](#known-limitations-and-deferred-work)
- [开发备注](#dev-note)

-----

<a id="use-this-package"></a>
## 使用本包

随附的 profile 会挂载本插件。在**插件 > 内置插件设置 > 网页搜索与获取**中，于**网页搜索提供方**下选择 **Brave Search**、**Tavily** 或 **SearXNG**，填写密钥或服务器地址并保存，下一次搜索即会使用。部署也可以在 YAML 中选择：

```yaml
- name: '@deepseek-ai/dsh-web'
  config:
    searchProvider: searxng
- name: '@deepseek-ai/dsh-web-search-providers'
  config:
    searxngBaseURL: http://localhost:8080
```

| 字段 | 默认值 | 含义 |
|---|---|---|
| `braveApiKeyEnv` | `BRAVE_SEARCH_API_KEY` | Brave Search 密钥的凭据引用 |
| `tavilyApiKeyEnv` | `TAVILY_API_KEY` | Tavily 密钥的凭据引用 |
| `searxngBaseURL` | 省略 | 服务器的 HTTP(S) 地址，含路径前缀；程序追加 `/search` |

SearXNG 服务器必须在 `settings.yml` 的 `search.formats` 中列出 `json`；服务器默认只允许 `html`，许多公共服务器保持该默认值。

### 请求与失败

Brave 收到 `GET https://api.search.brave.com/res/v1/web/search`，密钥位于 `X-Subscription-Token`；Tavily 收到带 bearer 密钥的 `POST https://api.tavily.com/search`；SearXNG 收到带 `q` 与 `format=json` 的 `GET <address>/search`。向 Brave 与 Tavily 请求的数量为请求的 `maxResults`，未给出时为 10，最多 20。没有 HTTP(S) 地址的结果会被跳过。

`ready()` 回答密钥是否已保存或地址是否有效。缺少密钥时以 `WEB_PROVIDER_CREDENTIAL_MISSING` 失败，密钥或地址格式错误时为 `WEB_PROVIDER_MISCONFIGURED`，取消时为 `WEB_ABORTED`，传输、HTTP 或响应失败时为 `WEB_PROVIDER_ERROR`。消息会给出处理办法，且从不包含密钥。重定向在联系其目标之前即被拒绝。

<a id="model-experience"></a>
## 模型体验

通过 `dsh-tool-web` 间接影响：它把返回的标题、地址、摘要与日期渲染为 `web_search` 结果，并在所选提供方未就绪时不提供该工具。

#### KV Cache 影响

不会直接使缓存失效；请求前缀的任何变化由上述使用方负责。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- **没有请求节流**——一次工具调用中的查询同时运行，因此每秒只允许一次请求的 Brave 套餐可能返回 HTTP 429，使整次调用失败。
- **不提供国家、语言与日期筛选**——共享的搜索请求没有这些字段。
- **Brave 查询长度限制**——Brave 拒绝超过 600 个字符或 75 个词的查询；提供方不会缩短查询。

<a id="dev-note"></a>
### 开发备注

无。
