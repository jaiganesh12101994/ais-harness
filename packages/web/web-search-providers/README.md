---
description: "Brave Search, Tavily, and SearXNG search providers for ctx.web: keys, server address, selection, and failures."
kind: "package-reference"
---

# @deepseek-ai/dsh-web-search-providers

English | [中文](README.zh.md)

## Summary

Search the web through Brave Search, Tavily, or a SearXNG server without a DeepSeek credential. The plugin registers `brave`, `tavily`, and `searxng` on `ctx.web`. Each runs only while it is the selected search provider, so mounting the plugin does not change automatic selection. Brave and Tavily need the user's own API key; SearXNG needs a server address and no key. The providers search only; page fetching stays with the selected fetch provider.

## Table of Contents

- [Use this package](#use-this-package)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)
- [Dev Note](#dev-note)

-----

<a id="use-this-package"></a>
## Use this package

Shipped profiles mount the plugin. In **Plugins > Built-in plugin settings > Web search and fetch**, choose **Brave Search**, **Tavily**, or **SearXNG** under **Web search provider**, enter the key or server address, and save. The next search uses it. A deployment can select one in YAML instead:

```yaml
- name: '@deepseek-ai/dsh-web'
  config:
    searchProvider: searxng
- name: '@deepseek-ai/dsh-web-search-providers'
  config:
    searxngBaseURL: http://localhost:8080
```

| Field | Default | Meaning |
|---|---|---|
| `braveApiKeyEnv` | `BRAVE_SEARCH_API_KEY` | Credential reference of the Brave Search key |
| `tavilyApiKeyEnv` | `TAVILY_API_KEY` | Credential reference of the Tavily key |
| `searxngBaseURL` | omitted | HTTP(S) address of the server, including any path prefix; `/search` is appended |

A SearXNG server must list `json` under `search.formats` in its `settings.yml`; servers allow only `html` by default, and many public servers keep it that way.

### Requests and failures

Brave receives `GET https://api.search.brave.com/res/v1/web/search` with the key in `X-Subscription-Token`; Tavily receives `POST https://api.tavily.com/search` with a bearer key; SearXNG receives `GET <address>/search` with `q` and `format=json`. Brave and Tavily are asked for the request's `maxResults`, 10 without one and 20 at most. Results without an HTTP(S) address are skipped.

`ready()` answers whether the key is stored or the address is valid. A missing key fails with `WEB_PROVIDER_CREDENTIAL_MISSING`, a malformed key or address with `WEB_PROVIDER_MISCONFIGURED`, cancellation with `WEB_ABORTED`, and transport, HTTP, or response failures with `WEB_PROVIDER_ERROR`. Messages name the remedy and never include the key. Redirects are rejected before their target is contacted.

<a id="model-experience"></a>
## Model Experience

Indirectly, through `dsh-tool-web`, which renders the returned titles, addresses, snippets, and dates as `web_search` results and withholds the tool while the selected provider is not ready.

#### KV Cache effect

No direct invalidation; the named consumer owns any request-prefix changes.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **No request pacing** — queries in one tool call run at the same time, so a Brave plan that allows one request per second can answer HTTP 429, which fails the call.
- **Country, language, and date filters are not offered** — the shared search request has no such fields.
- **Brave query limit** — Brave rejects queries over 600 characters or 75 words; the provider does not shorten them.

<a id="dev-note"></a>
### Dev Note

None.
