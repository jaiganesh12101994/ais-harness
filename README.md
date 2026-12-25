# AIS Harness

English | [中文](README.zh.md)

AIS Harness (`ais`) is an open-source agent harness with Web, desktop, and command-line interfaces. It is the harness of the AIS family, next to AIS IDE and AIS Agent.

AIS Harness is built on [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) by DeepSeek AI, used under the MIT license. It is an independent distribution and is not affiliated with or endorsed by DeepSeek.

It is built on an **everything-is-a-plugin** architecture and powered by [Cordis](https://github.com/cordiverse/cordis), whose design is described in [_A Programming Paradigm for Spatiotemporal Composability_](https://arxiv.org/abs/2608.25512).

Documentation: [docs](docs/user/index.md)

## Developer preview

AIS Harness is in _developer preview_ and iterating rapidly. **THERE WILL BE COMPATIBILITY-BREAKING CHANGES.**

Review the [safety notice](SAFETY.md) before running the project.

## Run

Install `Node.js` and `pnpm`, then run from this checkout:

```sh
pnpm install
pnpm run build
pnpm ais web
```

The command starts the Web UI at `http://127.0.0.1:3080` by default and opens it in the default browser for a local launch. An SSH launch only prints the host URL because the SSH client or editor owns the local forwarded address. Pass `--no-open` to run the server without opening a browser. See [Web UI guide](docs/user/guide/index.md).

<a id="run-from-source"></a>

`pnpm run build` prepares the repository artifacts. `pnpm ais web` uses those built artifacts without rebuilding.

## Plugins

Plugins published for DeepSeek Harness under the [`dsh-plugin`](https://github.com/topics/dsh-plugin) topic work with AIS Harness: package names, the `dsh` manifest field, and `DSH_*` environment variables are unchanged.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Development

Start with the [development guide](docs/development.md) and [architecture documentation](docs/architecture.md).

`pnpm run dev:web` builds, serves, and rebuilds client bundles on source edits in one terminal, and `make help` lists the matching Make targets for Web and Desktop; the guide's application commands section owns the full table.

For agents, follow [AGENTS.md](AGENTS.md).

## Citation

To cite the upstream project this work builds on:

```bibtex
@misc{deepseek-harness2026,
  title={DeepSeek Harness: Everything is a Plugin},
  author={DeepSeek-AI},
  year={2026},
  publisher={GitHub},
  howpublished={\url{https://github.com/deepseek-ai/deepseek-harness}},
}
```

## License

[MIT](LICENSE)

Third-party dependencies and their licenses are disclosed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
