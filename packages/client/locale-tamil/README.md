---
description: "Tamil interface language: 1,851 translated texts, with English for the rest."
kind: "package-reference"
---

# @deepseek-ai/dsh-client-locale-tamil

English | [中文](README.zh.md)

## Summary

This package adds **தமிழ்** to **Settings → General → Language**. It translates the conversation screens, sidebars, settings pages and model tools. Any text it does not cover appears in English.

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

The Web bundle mounts this package. Choose தமிழ் in the language setting; a browser whose preferred language is Tamil starts in Tamil. Removing the plugin returns the interface to the next available language.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation details — click to expand</summary>

`dictionaries/app.ts` and `dictionaries/settings.ts` hold plain text by locale namespace. The entry registers each one under `ta` and then adds the language with English as its fallback. Keys are not checked against their owning package at compile time, so a removed key is ignored and a new key shows in English.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Locale](../locale/README.md) — language registration, preference and fallback.

<a id="model-experience"></a>
## Model Experience

None, as this package changes interface text only.

#### KV Cache effect

None.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- The plugin manager and store, automation tasks, the desktop menus and update windows, sign-in and pairing pages, and experimental plugins remain in English.
- Package titles and descriptions remain in English.
- A native speaker has not yet reviewed the translation.

<a id="dev-note"></a>
### Dev Note

None.
