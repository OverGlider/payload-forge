<div align="center">

```text
██████╗  █████╗ ██╗   ██╗██╗      ██████╗  █████╗ ██████╗ ███████╗ ██████╗ 
██╔══██╗██╔══██╗╚██╗ ██╔╝██║     ██╔═══██╗██╔══██╗██╔══██╗██╔════╝██╔═══██╗
██████╔╝███████║ ╚████╔╝ ██║     ██║   ██║███████║██║  ██║█████╗  ██║   ██║
██╔═══╝ ██╔══██║  ╚██╔╝  ██║     ██║   ██║██╔══██║██║  ██║██╔══╝  ██║   ██║
██║     ██║  ██║   ██║   ███████╗╚██████╔╝██║  ██║██████╔╝██║     ╚██████╔╝
╚═╝     ╚═╝  ╚═╝   ╚═╝   ╚══════╝ ╚═════╝ ╚═╝  ╚═╝╚═════╝ ╚═╝      ╚═════╝ 
```

**⚒️ Template-driven payload generator — forge it, encode it, ship it.**

[![Version](https://img.shields.io/badge/version-0.1.0-blue?style=flat-square)](https://github.com/OverGlider/payload-forge/releases)
[![License](https://img.shields.io/badge/license-MIT-green?style=flat-square)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-93%2F93_passing-brightgreen?style=flat-square)](#-testing)
[![Templates](https://img.shields.io/badge/templates-19-orange?style=flat-square)](#-catalog)
[![Encoders](https://img.shields.io/badge/encoders-8-red?style=flat-square)](#-encoder-pipeline)
[![Electron](https://img.shields.io/badge/Electron-33-47848F?style=flat-square&logo=electron&logoColor=white)](https://www.electronjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![AI assisted](https://img.shields.io/badge/AI_assisted-minor-purple?style=flat-square)](#-ai-assistance)

</div>

---

## ✨ What is this?

**PayloadForge** is a desktop payload multitool for red teamers, pentesters and
CTF players. Pick a template, fill in the blanks, chain encoders, and get
copy-paste-ready output — with per-context escaping and value validation baked
into the pipeline so you never ship a malformed payload by accident.

Everything is **template-driven**: the catalog is declarative JSON, the UI is
generated from the template schema, and adding a new exploit family is a
content change — not an engine change.

## 🚀 Features

- 🗂️ **Declarative JSON catalog** — 19 templates across 2 categories, bundled at build time (nothing is fetched at runtime)
- 🧩 **Schema-driven forms** — the UI generates itself from template fields; zero per-template UI code
- 🔒 **Context-aware escaping** — shell / SQL / URL contexts, with per-field overrides
- ⛓️ **Ordered encoder pipeline** — 8 encoders, deterministic ordering, proven by tests
- ✅ **Value-level validation** — IPv4 / IPv6 / port-range checks run *before* interpolation, so bad input never reaches a template
- 📋 **Copy-paste-ready output** — raw / url / base64 variants, per-context quoting, line-ending control, one-click copy
- 🛡️ **Hardened Electron shell** — `contextIsolation`, no `nodeIntegration`, strict CSP, sandboxed renderer
- 🧪 **93 tests** — engine, catalog and UI smoke tests, all green

## 🗃️ Catalog

| Category | Templates |
|---|---|
| 🐚 **Reverse shells** (9) | `bash` · `python` · `php` · `perl` · `ruby` · `powershell` · `java` · `node` · `socat` |
| 💉 **SQL injection** (10) | `mysql` union/error/blind · `mssql` union/error/blind · `postgres` union/error · `oracle` union · `sqlite` union |

Every template ships with provenance in [`SOURCES.md`](SOURCES.md) — original
work or adapted from permissively-licensed public references.

## ⚙️ The pipeline

```text
user values ──► validate ──► fill + escape ──► ordered encoder chain ──► output
                (IPv4, ports,   (per-context:      (see below)             raw / url / base64
                 required…)     shell·sql·url)                          + quoting + line endings
```

### Encoder pipeline

`none` · `base64` · `hex` · `url` · `xor` · `uppercase` · `lowercase` · `comment-insert`

Order matters — and it's **proven by tests**: `base64 → xor` ≠ `xor → base64`.
All encoders are pure-JS and `Buffer`-based, so NUL bytes survive the chain.

## 🛡️ Security & architecture

- 🔒 `contextIsolation: true` · `nodeIntegration: false` · sandboxed renderer
- 🧠 Strict CSP — no remote content, no inline scripts
- 🖥️ All generation runs in the **main process**, behind a typed preload bridge
- ⚙️ **No shelling out** to system tools — pure-JS encoders only, so there is no argv-injection surface
- ✅ Validation happens *before* interpolation, by design

## 📁 Project structure

```text
payload-forge/
├── electron/              # main process, preload bridge, IPC handlers
│   ├── main.ts
│   ├── preload.ts
│   └── ipc.ts
├── src/
│   ├── engine/            # pure-TS core (no Electron deps)
│   │   ├── fill.ts        # template interpolation + context escaping
│   │   ├── validate.ts    # schema + value validation
│   │   ├── encoders.ts    # the 8 encoders
│   │   ├── pipeline.ts    # ordered encoder chain
│   │   └── generate.ts    # full pipeline: fill → encode → variants
│   ├── catalog/           # JSON template catalog + build-time loader
│   │   └── templates/
│   │       ├── revshell/  # 9 reverse-shell templates
│   │       └── sqli/      # 10 SQL injection templates
│   ├── ui/                # sidebar, form, output, renderer
│   ├── renderer/          # index.html + styles.css
│   └── types.ts           # shared schema types
├── scripts/               # build helpers
├── build/                 # app icons
├── SOURCES.md             # template provenance & licenses
└── electron-builder.yml   # packaging (NSIS / portable / dmg / AppImage / deb)
```

## 🛠️ Getting started

```bash
git clone https://github.com/OverGlider/payload-forge.git
cd payload-forge
npm install

npm start          # launch the app
npm test           # run the 93-test suite
npm run typecheck  # strict TS, no emit
npm run dist:win   # build installer → release/  (also: dist:mac, dist:linux)
```

## 🧪 Testing

```text
$ npm test
tests 93 · pass 93 · fail 0
```

Covers: fill + escaping, encoder determinism (incl. the base64↔XOR ordering
proof), value validation, full-catalog load/fill/pipeline smoke tests, and a
headless DOM-shim UI test.

## 🤖 AI Assistance

Minor AI assistance was used during development for the tedious parts —
boilerplate, repetitive scaffolding and documentation. Design, architecture
and security decisions are by **deco**.

## ⚖️ Responsible use

PayloadForge is a security research and education tool. Only use it against
systems you own or have explicit written permission to test. You are solely
responsible for how you use this software.

## 📄 License

[MIT](LICENSE) © 2026 deco

---

<div align="center">

**made by deco** ⚒️

If PayloadForge saved you time, consider starring the repo ⭐

</div>
