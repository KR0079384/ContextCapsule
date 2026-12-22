# Context Capsule

**An open-source, local-first state compiler for AI conversations.**

> **Don't just summarize what happened. Preserve the state of the work.**

Context Capsule transforms long AI conversations into structured, verifiable, source-anchored context packages (`ContextCapsuleV1`) that can be transferred cleanly between AI models and developer workflows.

---

## The Problem

Software engineers frequently switch between AI assistants (ChatGPT, Claude, Gemini, IDE copilots, and local models) or start new sessions when context windows degrade. Existing handoff approaches fail in predictable ways:

- **Raw transcript copy-paste** carries noisy dead ends, superseded snippets, and redundant turns that waste context capacity.
- **Traditional AI summaries** compress away critical distinctions:
  - Assistant suggestions get conflated with user-confirmed decisions.
  - Hard constraints and rejected approaches are dropped, causing the next model to re-propose failed paths.
  - Superseded code blocks get confused with active implementations.
  - Claims lose their link to the original messages, making verification impossible.

Context Capsule treats conversation handoff as a **state compilation** problem rather than a text-summarization problem.

---

## How Context Capsule Works

```mermaid
flowchart LR
    A["Conversation Input"] --> B["Normalization"]
    B --> C["Extraction & Deduplication"]
    C --> D["User Verification"]
    D --> E["Compilation Policy"]
    E --> F["Handoff Output"]
```

1. **Conversation Input** — Accepts normalized conversation JSON (and future provider/browser exports).
2. **Normalization** — Deterministically indexes messages, normalizes line endings and metadata, and validates structure with Zod.
3. **Extraction & Deduplication** — Deterministically extracts code artifacts, computes content hashes, deduplicates identical blocks, and links revisions while keeping semantic extraction behind an explicit, separate interface.
4. **User Verification** — Marks extracted decisions, constraints, and active artifacts with verification status so unconfirmed suggestions are reviewed before handoff.
5. **Compilation Policy** — Applies either **Continue** mode or **Fresh Eyes** mode over the validated `ContextCapsuleV1`.
6. **Handoff Output** — Compiles into Markdown, JSON, or Claude-compatible XML.

---

## Key Features

- **Structured context extraction** — Separates deterministic structural parsing from optional semantic extraction for goals, constraints, decisions, rejected paths, blockers, and next steps.
- **Decision tracking** — Distinguishes proposed assistant suggestions from user-confirmed decisions and preserves rejection rationales.
- **Artifact deduplication** — Normalizes filenames, hashes code blocks, deduplicates repeats, and tracks superseded revisions.
- **Source provenance** — Anchors extracted claims and artifacts back to the exact message indices that produced them.
- **Continue and Fresh Eyes modes** — Provides transparent compilation policies for either continuing an existing thread or giving a new model a clean, constraint-focused brief without prior-model speculation.
- **Multiple export formats** — Targets Markdown, JSON, and Claude-compatible XML.
- **Local-first processing** — Runs locally without requiring a cloud backend.

---

## Project Status

**Early development (`v0.1.0` foundation).**

- **Implemented now:**
  - `pnpm` TypeScript monorepo (`@context-capsule/core`, `@context-capsule/cli`)
  - Strict TypeScript configuration, ESLint, Prettier, Vitest test suite, and GitHub Actions CI
  - `RawConversation` (`1.0.0`) and `ContextCapsuleV1` (`1.0.0`) Zod schemas, inferred TypeScript types, and cross-document provenance validation (`validateCapsuleProvenance`)
  - Foundational architecture, PRD, schema, validation strategy, and roadmap documentation
- **Planned / in progress:**
  - Deterministic normalization, artifact extraction/deduplication
  - Semantic extraction interface, Continue / Fresh Eyes policies, and Markdown / JSON / XML compilers
  - CLI processing/export commands and fixture-based regression tests

No extraction, compilation, or browser-capture commands are functional yet.

---

## MVP Scope

The planned MVP capabilities span:

- **File imports** — Normalized conversation JSON input (`RawConversation`).
- **ContextCapsuleV1** — Versioned, Zod-validated state representation with provenance.
- **Markdown, JSON, and Claude XML** — Deterministic compilation targets.
- **CLI** — `@context-capsule/cli` for validating, processing, and exporting conversations.
- **Local semantic extraction** — Optional, user-verifiable semantic extraction (including local models such as Ollama) without making an LLM API mandatory.
- **Browser capture for ChatGPT and Claude** — Planned via a Chrome Manifest V3 extension (`packages/extension`, using WXT) after the core engine and CLI foundation are complete.

---

## Architecture

Context Capsule is organized as a `pnpm` TypeScript monorepo:

- [`packages/core`](packages/core) (`@context-capsule/core`) — Schema definitions, normalization, extraction interfaces, artifact deduplication, provenance tracking, and output compilers.
- [`packages/cli`](packages/cli) (`@context-capsule/cli`) — Commander.js CLI wrapping `@context-capsule/core`.
- [`packages/extension`](packages/extension) — Reserved for the post-v0.1 Chrome Manifest V3 browser extension.
- [`fixtures/`](fixtures) — Conversation fixtures organized by workflow (`debugging/`, `architecture/`, `refactoring/`).

For detailed design specifications, see:

- [Product Requirements Document (PRD)](docs/PRD.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Data Contracts & Schemas](docs/SCHEMAS.md)
- [Validation & Testing Strategy](docs/VALIDATION.md)
- [Roadmap](docs/ROADMAP.md)

---

## Installation and Development Setup

### Prerequisites

- **Node.js** `>= 20.0.0` (verified on Node `v22.14.0`)
- **pnpm** `>= 10` (configured for `pnpm@10.6.5`)

### Installation

```bash
pnpm install
```

### Development, Testing, and Type-Checking

```bash
# Build all workspace packages
pnpm build

# Run TypeScript strict type-checking across all packages
pnpm typecheck

# Run ESLint
pnpm lint

# Check Prettier formatting
pnpm format:check

# Format files with Prettier
pnpm format

# Run Vitest unit tests
pnpm test

# Run typecheck, lint, format:check, and test together
pnpm check
```

---

## Privacy and Security

Context Capsule is built with **privacy by default**:

- **Strict local-first v0.1 processing** — Core parsing, normalization, hashing, validation, and compilation run entirely on your machine.
- **No mandatory cloud backend** — Zero required external services or accounts.
- **No telemetry** — No analytics, tracking, or background network calls in v0.1.
- **No remote transcript storage** — Conversations are never uploaded or stored remotely.
- **Optional local-model processing** — Future semantic extraction is designed to support local models (such as Ollama) and opt-in BYOK providers behind an explicit interface, never silently transmitting transcripts.

See [SECURITY.md](SECURITY.md) for vulnerability reporting guidelines.

---

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, workflow, and pull request guidelines.

High-value areas for contribution include:

- **Conversation adapters** — Normalizing exports from additional AI tools into `RawConversation`.
- **Compiler targets** — Extending or refining output formatters and handoff policies.
- **Fixture tests** — Adding sanitized real-world debugging, architecture, and refactoring conversations with edge cases under `fixtures/`.

---

## License

This project is licensed under the [MIT License](LICENSE).

---

## Roadmap

### v0.1 Milestones (Planned)

1. **Milestone 1 — Core Schemas & Deterministic Engine:** `RawConversation` and `ContextCapsuleV1` Zod schemas, message normalization, artifact extraction and deduplication, provenance validation, and initial fixture regression tests.
2. **Milestone 2 — Semantic Interface, Policies & Compilers:** Pluggable semantic extraction interface with verification status, Continue and Fresh Eyes compilation policies, and Markdown / JSON / Claude XML compilers.
3. **Milestone 3 — CLI v0.1:** `context-capsule` CLI commands for validating, processing, and exporting conversations end-to-end.

### Future Capabilities (Planned, Post-v0.1)

- Browser extension (Chrome Manifest V3 / WXT) for ChatGPT and Claude capture.
- SQLite local persistence for capsule history and search.
- Optional user-assisted, local-model (Ollama), and BYOK semantic extractors.
