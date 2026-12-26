---
description: "The Memory settings page: view, add, edit and delete the notes AIS Harness remembers."
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-settings-memory

English | [中文](README.zh.md)

## Summary

**Settings → Memory** shows every note AIS Harness keeps between conversations. Users can add a note for every project, edit or delete any note, and turn memory off without losing the notes. The page appears only while the Host runs the memory plugin.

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

The Web bundle mounts this page. Notes are grouped by the folder they apply to, and a note saved by a conversation appears without a reload. Deleting a note asks for confirmation first.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation details — click to expand</summary>

The package contributes one `settings.section` entry while the Host serves the `memory` settings. `MemoryController` reads and changes notes through the `memories` Remote, and reads them again after every change, `memory/changed`, and a reconnect. The switch writes the shared configuration form.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Memory](../../context/memory/README.md) — storage, limits, and what the model receives.
- [Settings forms](../ui-settings/README.md) — accepted Host values and ordered writes.

<a id="model-experience"></a>
## Model Experience

Indirectly, through `dsh-memory`, which gives conversations the notes this page edits.

#### KV Cache effect

Owned by `dsh-memory`; the page adds no request content.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- A note added here applies to every project; project notes come from conversations.

<a id="dev-note"></a>
### Dev Note

None.
