# Architecture — Context Capsule

## 1. Architectural Overview

Context Capsule is structured as a TypeScript monorepo using `pnpm` workspaces:

- **`packages/core` (`@context-capsule/core`)** — Provider-independent state compilation engine, Zod schemas, deterministic artifact/provenance processors, extraction interfaces, and output compilers.
- **`packages/cli` (`@context-capsule/cli`)** — Commander.js CLI wrapping `@context-capsule/core` for local file processing and export.
- **`packages/extension`** — Reserved for future Chrome Manifest V3 extension (WXT), out of scope for v0.1.

---

## 2. Core Pipeline

```text
RawConversation (JSON)
  │
  ▼  [1. Validate & Normalize] (Deterministic)
NormalizedConversation
  │
  ├──▶ [2a. Artifact Extraction & Deduplication] (Deterministic)
  │      - Code fence / block extraction
  │      - Filename normalization & content hashing
  │      - Revision linking & superseded references
  │
  ├──▶ [2b. Semantic Extraction Interface] (Pluggable / User-Verified)
  │      - Goal, constraints, decisions, rejected paths, blockers, next step
  │      - Explicitly tracks verification status (unverified by default in v0.1)
  │
  ▼  [3. Provenance & Capsule Assembly] (Deterministic)
ContextCapsuleV1 (Zod-validated)
  │
  ▼  [4. Compilation Policy + Formatter] (Deterministic)
  ├── Continue Mode    ──▶ Markdown | JSON | Claude XML
  └── Fresh Eyes Mode  ──▶ Markdown | JSON | Claude XML
```

---

## 3. Module Boundaries (`packages/core/src/`)

| Module           | Responsibility                                                                                                                   |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `schema/`        | Versioned Zod schemas (`RawConversation`, `ContextCapsuleV1`) and TypeScript types inferred from schemas.                        |
| `normalization/` | Deterministic message normalization (timestamps, roles, whitespace/line-ending normalization, indexing).                         |
| `extraction/`    | Interfaces separating deterministic structural extraction from optional semantic extractors (user-assisted, BYOK, local Ollama). |
| `artifacts/`     | Code block extraction, filename normalization, SHA-256 hashing, deduplication, and revision/superseded tracking.                 |
| `provenance/`    | Source reference types and validation helpers ensuring claims map back to valid message indices/IDs.                             |
| `compilers/`     | Transparent handoff policies (`continue`, `fresh-eyes`) and formatters (`markdown`, `json`, `xml`).                              |

---

## 4. Deterministic vs. Semantic Separation

A foundational design rule of Context Capsule is **never pretending deterministic regexes can reliably understand natural-language intent**.

- **Deterministic layer:** Structural parsing, message indexing, content hashing, artifact grouping, duplicate detection, provenance index validation, schema validation, and output compilation.
- **Semantic layer:** Identifying goals, constraints, confirmed vs. proposed decisions, rejection rationales, and blockers. Designed behind an explicit interface so v0.1 can operate without any LLM API (marking unconfirmed items as unverified / requiring user confirmation) while later supporting interactive user classification, BYOK providers, or local models (e.g., Ollama).

---

## 5. Handoff Compilation Policies

Both **Continue** and **Fresh Eyes** are implemented as explicit, inspectable compilation policies over a validated `ContextCapsuleV1` rather than ad-hoc text truncation:

- **Continue Mode:** Emits full verified state plus relevant unverified/historical context for continuing the existing thread of work.
- **Fresh Eyes Mode:** Emits verified requirements, hard constraints, confirmed decisions, active code artifacts, reproducible errors, verified observations, and open blockers—explicitly excluding or isolating unverified hypotheses and speculative fixes from the previous model.

---

## 6. Unresolved Architectural Decisions

The following decisions remain intentionally open and will be resolved before or during their respective milestones:

1. **RawConversation provider adapters:** Which exact provider export formats (ChatGPT `conversations.json`, Claude export, Gemini, generic JSON) will have built-in adapters in v0.1 vs. requiring pre-normalized `RawConversation` JSON?
2. **Artifact identity when filenames are missing:** How should unnamed code blocks be grouped across revisions (e.g., language + AST/signature heuristic vs. explicit user tagging vs. keeping them ungrouped as anonymous snippets)?
3. **Active vs. superseded artifact resolution:** When multiple revisions exist for a normalized filename, should v0.1 default to marking the latest revision as `unverified_active` until user confirmation, or leave active selection explicit?
4. **Verification UX in CLI:** Will v0.1 CLI support an interactive verification prompt (e.g., `verify` subcommand) or focus on JSON-based review/editing before `compile`?
5. **XML escaping & tag structure:** Exact schema for Claude-compatible XML tags and CDATA vs. entity escaping for embedded code blocks.
6. **Future schema migrations:** Convention for `v1` -> `v2` migration registry when `ContextCapsuleV2` is introduced.
