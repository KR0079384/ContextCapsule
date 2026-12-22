# Context Capsule — Project Progress Tracker

- **Project Name:** Context Capsule (`https://github.com/KR0079384/ContextCapsule`)
- **Current Version / Milestone:** `v0.1.0` (Phase 1 Foundation, Phase 2 Core Schemas, Phase 3 Normalization & Phase 4 Artifact Extraction Complete → Phase 5 Semantic Extraction Next)
- **Overall Status:** In Progress (Core schemas, cross-document provenance validation, conversation ingestion/normalization, and deterministic artifact extraction/deduplication/revision tracking complete; semantic extraction, compilers, and CLI pending)
- **Last Updated:** 2026-12-22
- **Project Objective:** Build an open-source, local-first state compiler for AI conversations that transforms raw/normalized transcripts into verifiable, source-anchored `ContextCapsuleV1` packages for model-to-model and workflow handoffs.

### Definition of Done (v0.1.0)

Context Capsule `v0.1.0` is ready to ship when:

1. `RawConversation` and `ContextCapsuleV1` Zod schemas are implemented, versioned, and strictly validated at runtime.
2. Deterministic normalization, code artifact extraction, SHA-256 deduplication, and revision/superseded tracking work without assuming later blocks are active.
3. Semantic extraction is isolated behind a pluggable interface with explicit uncertainty/verification status (`proposed`/`unverified` vs. `user_verified`), requiring zero mandatory cloud LLM calls.
4. Source-anchored provenance is preserved on all key claims and artifacts, and invalid/dangling references are rejected.
5. **Continue** and **Fresh Eyes** compilation policies and **Markdown**, **JSON**, and **Claude-compatible XML** compilers are implemented and tested.
6. `@context-capsule/cli` provides working, tested commands for validating, processing, and exporting conversations locally.
7. Unit, integration, and fixture-based regression tests cover all 8 required edge cases in [docs/VALIDATION.md](docs/VALIDATION.md), and `pnpm check` + GitHub Actions CI pass cleanly.
8. Strict local-first privacy guarantees hold (no telemetry, no mandatory cloud backend, no unintended transcript transmission).

---

## Project-Wide Summary

| Metric                       | Count                 |
| ---------------------------- | --------------------- |
| **Total Tasks**              | 66                    |
| **Completed Tasks (`[x]`)**  | 34                    |
| **Incomplete Tasks (`[ ]`)** | 32                    |
| **Blocked Tasks**            | 0                     |
| **Completion Percentage**    | **51.5%** (`34 / 66`) |

> **Audit Note:** Only items verified as genuinely implemented in the repository (passing `pnpm build` and `pnpm check`) are marked `[x]`. Placeholder module files (`export {}`) and smoke tests are not counted as feature completion.

---

## Phase 1: Project Foundation & Repository Setup

- **Objective:** Establish a strict TypeScript monorepo with workspace tooling, linting, formatting, testing, and CI.
- **Status:** Completed
- **Dependencies / Prerequisites:** Node.js `>= 20.0.0`, `pnpm >= 10`, Git.
- **Deliverables:** Monorepo configuration, package scaffolding (`core`, `cli`, `extension` placeholder), ESLint/Prettier/Vitest configs, GitHub Actions CI.
- **Verification Criteria:** `pnpm install`, `pnpm build`, and `pnpm check` (`typecheck`, `lint`, `format:check`, `test`) pass with exit code `0`.

### Checklist

- [x] Initialize Git repository on `main` and configure `.gitignore` (`.gitignore`)
- [x] Configure `pnpm` workspace (`pnpm-workspace.yaml`, `package.json`, `pnpm-lock.yaml`)
- [x] Configure strict TypeScript base and project references (`tsconfig.base.json`, `tsconfig.json`)
- [x] Scaffold `@context-capsule/core` package (`packages/core/package.json`, `packages/core/tsconfig.json`, `packages/core/src/index.ts`, module placeholders)
- [x] Scaffold `@context-capsule/cli` package (`packages/cli/package.json`, `packages/cli/tsconfig.json`, `packages/cli/src/index.ts`)
- [x] Reserve `packages/extension` placeholder for post-v0.1 browser extension (`packages/extension/README.md`)
- [x] Configure ESLint 9 flat config and Prettier formatting (`eslint.config.mjs`, `.prettierrc`, `.prettierignore`)
- [x] Configure Vitest workspace test runner and baseline smoke tests (`vitest.config.ts`, `packages/core/test/smoke.test.ts`, `packages/cli/test/smoke.test.ts`)
- [x] Configure GitHub Actions CI workflow (`.github/workflows/ci.yml`)

---

## Phase 2: Core Schemas & Data Contracts

- **Objective:** Define versioned, runtime-validated Zod schemas and TypeScript types for incoming conversations and compiled `ContextCapsuleV1` packages.
- **Status:** Completed
- **Dependencies / Prerequisites:** Phase 1.
- **Deliverables:** `packages/core/src/schema/` schemas, inferred types, version guard/migration hook, and schema unit tests.
- **Verification Criteria:** Valid payloads parse cleanly; malformed payloads, empty conversations, unverified-decision misuse, and unsupported capsule versions fail with structured Zod errors.

### Checklist

- [x] Define `RawConversation` Zod schema (`id`, optional `provider`/`model`, ordered `messages` with `index`, `role`, `content`, optional `timestamp`/metadata) in `packages/core/src/schema/` (`packages/core/src/schema/conversation.schema.ts`)
- [x] Implement `parseRawConversation` validator with actionable error formatting and empty-conversation handling (`packages/core/src/schema/conversation.schema.ts`, `packages/core/src/schema/common.schema.ts`)
- [x] Define `ContextCapsuleV1` Zod schema (`version: "1.0.0"`, `projectGoal`, `constraints`, `confirmedDecisions`, `rejectedPaths`, `activeArtifacts` / `artifacts`, `openBlockers`, `nextStep`, `sourceReferences`) (`packages/core/src/schema/capsule.schema.ts`)
- [x] Encode verification status (`unverified` / `proposed` vs. `user_verified` / `confirmed`) so assistant proposals cannot silently become confirmed decisions (`packages/core/src/schema/common.schema.ts`, `packages/core/src/schema/capsule.schema.ts`)
- [x] Require rejection context/rationale on `rejectedPaths` and provenance references on extracted items (`packages/core/src/schema/capsule.schema.ts`)
- [x] Implement capsule version check and migration registry hook for future `v1` → `v2` upgrades (`packages/core/src/schema/capsule.schema.ts`)
- [x] Add unit tests in `packages/core/test/` covering valid schemas, invalid payloads, empty conversations, unverified decisions, and incorrect capsule versions (`packages/core/test/conversation.schema.test.ts`, `packages/core/test/capsule.schema.test.ts`)

---

## Phase 3: Conversation Ingestion & Normalization

- **Objective:** Deterministically normalize incoming conversations into a canonical structure ready for artifact and semantic processing.
- **Status:** Completed
- **Dependencies / Prerequisites:** Phase 2 (`RawConversation` schema).
- **Deliverables:** `packages/core/src/normalization/` normalizer functions, input adapter boundary, JSON ingestion helpers, and unit tests.
- **Verification Criteria:** Deterministic, idempotent normalization verified across line endings, whitespace, timestamps, and message indexing.

### Checklist

- [x] Implement deterministic message line-ending (`\r\n` → `\n`) and whitespace normalization in `packages/core/src/normalization/` (`packages/core/src/normalization/normalize.ts`)
- [x] Normalize message roles, sequential indices, and optional message IDs/timestamps (`packages/core/src/normalization/normalize.ts`, `packages/core/src/normalization/types.ts`)
- [x] Handle edge cases: empty message content, missing optional metadata, and non-contiguous indices (`packages/core/src/normalization/normalize.ts`, `packages/core/src/normalization/ingest.ts`)
- [x] Define provider adapter boundary (or initial JSON adapters per Open Decision #1) without coupling core logic to a single AI provider (`packages/core/src/normalization/adapter.ts`)
- [x] Add unit tests in `packages/core/test/` verifying idempotent normalization and edge-case rejection/handling (`packages/core/test/normalization.test.ts`)

---

## Phase 4: Artifact Extraction & Deduplication

- **Objective:** Deterministically extract code artifacts, compute content hashes, deduplicate identical blocks, and preserve revision/superseded history.
- **Status:** Completed
- **Dependencies / Prerequisites:** Phase 3 (`NormalizedConversation`).
- **Deliverables:** `packages/core/src/artifacts/` extractor, hasher, deduplicator, revision linker, and unit tests.
- **Verification Criteria:** Identical blocks deduplicate by SHA-256 hash; multi-revision artifacts preserve `supersedes`/`supersededBy` links without blindly marking the latest block as active.

### Checklist

- [x] Implement deterministic fenced code block parser (language, info string, filename hints, content, message index/span) in `packages/core/src/artifacts/` (`packages/core/src/artifacts/extractor.ts`, `packages/core/src/artifacts/filename.ts`)
- [x] Implement filename extraction and path normalization (handling POSIX/Windows separators and casing) (`packages/core/src/artifacts/filename.ts`)
- [x] Implement SHA-256 content hashing for extracted code blocks (`packages/core/src/artifacts/hasher.ts`)
- [x] Implement exact-content deduplication across turns while preserving all source message references (`packages/core/src/artifacts/deduplicator.ts`)
- [x] Implement revision grouping and `supersedes` / `supersededBy` linking for multi-revision artifacts (`packages/core/src/artifacts/revisions.ts`)
- [x] Ensure later code blocks are not automatically marked as the confirmed active version (preserve explicit active/unverified status) (`packages/core/src/artifacts/revisions.ts`)
- [x] Handle missing filenames and ambiguous artifact identity (e.g., same basename in different paths or unnamed snippets) (`packages/core/src/artifacts/identity.ts`, `packages/core/src/artifacts/revisions.ts`)
- [x] Add unit tests in `packages/core/test/` covering missing filenames, duplicates, multiple revisions, and ambiguous identity (`packages/core/test/artifacts.test.ts`)

---

## Phase 5: Semantic Extraction & User Verification

- **Objective:** Separate optional semantic extraction from deterministic parsing and enforce user verification before handoff.
- **Status:** Not Started
- **Dependencies / Prerequisites:** Phase 2, Phase 3.
- **Deliverables:** `packages/core/src/extraction/` interfaces, default deterministic/unverified pass-through, verification helpers, and unit tests.
- **Verification Criteria:** Core pipeline runs with zero LLM API calls; all semantic items support uncertainty and explicit user verification transitions.

### Checklist

- [ ] Define provider-independent `SemanticExtractor` interface in `packages/core/src/extraction/`
- [ ] Implement a zero-LLM v0.1 baseline/manual-annotation extractor that never guesses intent silently and marks unconfirmed items as `unverified`
- [ ] Implement user verification state transitions (confirming/rejecting proposed decisions, marking active artifacts, recording rejection reasons)
- [ ] Define opt-in configuration contract for future local models (e.g., Ollama) and BYOK providers (strictly disabled by default)
- [ ] Add unit tests in `packages/core/test/` verifying deterministic/semantic separation and proposal-vs-confirmed invariants

---

## Phase 6: Provenance & Capsule Assembly

- **Objective:** Assemble validated `ContextCapsuleV1` objects with strict, verified source-anchored provenance.
- **Status:** In Progress
- **Dependencies / Prerequisites:** Phase 2, Phase 4, Phase 5.
- **Deliverables:** `packages/core/src/provenance/` validator, capsule assembler, and unit tests.
- **Verification Criteria:** Every assembled capsule passes `ContextCapsuleV1` Zod validation; any out-of-bounds or dangling source reference is rejected.

### Checklist

- [x] Implement `SourceReference` validation against normalized conversation message indices/IDs in `packages/core/src/provenance/` (`packages/core/src/provenance/validate.ts`, `packages/core/test/provenance.test.ts`)
- [x] Reject dangling, negative, or out-of-bounds source references with clear diagnostic errors (`packages/core/src/provenance/validate.ts`, `packages/core/test/provenance.test.ts`)
- [ ] Implement deterministic capsule assembly combining normalized metadata, deduplicated artifacts, semantic state, and provenance
- [ ] Validate every assembled capsule against `ContextCapsuleV1` before returning
- [ ] Add unit tests in `packages/core/test/` for valid provenance chains and invalid/dangling reference rejection

---

## Phase 7: Compilation Policies & Output Formats

- **Objective:** Implement transparent handoff compilation policies (**Continue** and **Fresh Eyes**) and output compilers (**Markdown**, **JSON**, **Claude-compatible XML**).
- **Status:** Not Started
- **Dependencies / Prerequisites:** Phase 6 (`ContextCapsuleV1`).
- **Deliverables:** `packages/core/src/compilers/` policy filters, formatters, and unit tests.
- **Verification Criteria:** Fresh Eyes mode excludes/separates unverified previous-model speculation; all three formats produce valid, injection-safe output.

### Checklist

- [ ] Implement **Continue** compilation policy preserving full verified state and relevant historical/unverified context in `packages/core/src/compilers/`
- [ ] Implement **Fresh Eyes** compilation policy prioritizing verified requirements, hard constraints, confirmed decisions, active artifacts, reproducible errors, verified observations, and open blockers while excluding or isolating unverified hypotheses/speculative fixes
- [ ] Implement Markdown compiler with clear sections, artifact blocks, and provenance citations
- [ ] Implement canonical JSON compiler
- [ ] Implement Claude-compatible XML compiler with safe escaping/CDATA handling for code artifacts
- [ ] Add unit tests in `packages/core/test/` comparing Continue vs. Fresh Eyes outputs and validating Markdown, JSON, and XML formatting/escaping

---

## Phase 8: CLI Implementation

- **Objective:** Build the `@context-capsule/cli` tool for local validation, processing, verification, and export of conversations.
- **Status:** Not Started
- **Dependencies / Prerequisites:** Phase 6, Phase 7.
- **Deliverables:** `packages/cli/src/` commands, error handling, and CLI integration tests.
- **Verification Criteria:** CLI commands execute end-to-end on local JSON files, emit valid Markdown/JSON/XML outputs, and return appropriate exit codes on errors.

### Checklist

- [ ] Implement `validate` command for checking `RawConversation` and `ContextCapsuleV1` JSON files (`packages/cli/src/`)
- [ ] Implement `compile` / `export` command supporting `--mode <continue|fresh-eyes>`, `--format <markdown|json|xml>`, and `--output <path>`
- [ ] Implement user verification workflow in CLI (interactive prompt or structured review/confirm flow per Open Decision #4)
- [ ] Add clear, actionable CLI error formatting and non-zero exit codes for schema, provenance, and I/O failures
- [ ] Add CLI integration tests in `packages/cli/test/` running against sample fixtures

---

## Phase 9: Testing, Quality Assurance & Security

- **Objective:** Build comprehensive fixture-based regression tests and verify security and privacy invariants.
- **Status:** Not Started
- **Dependencies / Prerequisites:** Phases 2–8.
- **Deliverables:** Sanitized fixtures under `fixtures/`, regression test suite, security/privacy verification tests.
- **Verification Criteria:** All 8 required edge cases in `docs/VALIDATION.md` pass; zero unintended network calls, telemetry, or injection/traversal vulnerabilities.

### Checklist

- [ ] Create sanitized conversation fixtures under `fixtures/debugging/`, `fixtures/architecture/`, and `fixtures/refactoring/`
- [ ] Add fixture-based regression tests covering all 8 edge cases in `docs/VALIDATION.md` (missing filenames, duplicate blocks, multiple revisions, invalid source references, empty conversations, ambiguous artifact identity, unverified decisions, incorrect capsule versions)
- [ ] Add security tests for XML/Markdown injection escaping and safe artifact filename/path handling (no path traversal)
- [ ] Verify privacy invariants: zero network calls, zero telemetry, and no remote storage during deterministic compilation
- [ ] Verify test coverage and clean `pnpm check` execution across all packages

---

## Phase 10: Documentation & Developer Experience

- **Objective:** Keep documentation synchronized with implementation and provide clear guides for users and contributors.
- **Status:** In Progress
- **Dependencies / Prerequisites:** Ongoing across Phases 1–9.
- **Deliverables:** Foundational docs (completed), public API JSDoc, verified CLI usage examples, and fixture contribution examples.
- **Verification Criteria:** All doc links resolve, documented CLI examples are verified against actual CLI output, and Prettier formatting passes.

### Checklist

- [x] Author initial `README.md` with architecture diagram, MVP scope, status, and verified commands (`README.md`)
- [x] Author foundational `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/VALIDATION.md`, and `docs/ROADMAP.md`
- [x] Author governance and security files (`LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`)
- [ ] Add JSDoc documentation for all public `@context-capsule/core` types, schemas, and functions
- [ ] Update `README.md` with verified CLI usage examples and sample compiled outputs once Phase 8 is complete
- [ ] Document `RawConversation` JSON format and fixture authoring examples in `docs/`

---

## Phase 11: Release Preparation & Shipping (v0.1.0)

- **Objective:** Finalize open scope decisions, verify packaging, and ship Context Capsule `v0.1.0`.
- **Status:** Not Started
- **Dependencies / Prerequisites:** Phases 1–10.
- **Deliverables:** Resolved open decisions, `CHANGELOG.md`, verified package tarballs, `v0.1.0` Git tag and release notes.
- **Verification Criteria:** `pnpm pack` produces clean packages, local CLI execution works from built `dist/`, and CI passes on `main`.

### Checklist

- [ ] Resolve and document all Open Decisions / Scope Clarifications below
- [ ] Create `CHANGELOG.md` summarizing `v0.1.0` capabilities and known limitations
- [ ] Verify `package.json` `exports`, `types`, `bin`, and `files` fields for `@context-capsule/core` and `@context-capsule/cli` via `pnpm pack`
- [ ] Run full end-to-end verification (`pnpm build && pnpm check`) and confirm GitHub Actions CI is green on `main`
- [ ] Tag `v0.1.0` and publish release notes

---

## Open Decisions / Scope Clarifications

The following decisions remain intentionally open and must be resolved explicitly rather than assumed during implementation:

1. **v0.1 Input Scope & Browser Extension Reconciliation:**
   - _Discrepancy:_ Earlier project discussion selected an initial input direction of "both" (file import + browser capture), and `README.md` lists browser capture for ChatGPT and Claude under MVP scope. However, `docs/PRD.md`, `docs/ARCHITECTURE.md`, and `docs/ROADMAP.md` restrict `v0.1` to pre-normalized JSON (`RawConversation`) via `@context-capsule/core` + `@context-capsule/cli`, deferring `packages/extension` (Chrome MV3 / WXT) to post-v0.1.
   - _Action needed:_ Confirm whether `v0.1.0` ships CLI + JSON file import first (with browser extension as `v0.2`), or whether ChatGPT/Claude export adapters or extension capture are required for `v0.1.0`.
2. **Provider Export Adapters (`RawConversation`):** Which provider export formats (e.g., ChatGPT `conversations.json`, Claude export, Gemini) should have built-in adapters in `v0.1` vs. requiring pre-normalized `RawConversation` JSON? (From `docs/ARCHITECTURE.md`)
3. **Unnamed Artifact Grouping:** How should code blocks without filenames be grouped across revisions (e.g., kept as ungrouped anonymous snippets vs. language/signature heuristic vs. explicit user tagging)? (From `docs/ARCHITECTURE.md`)
4. **Default Active Artifact Status:** When multiple revisions exist for a normalized filename, should `v0.1` mark the latest revision as `unverified_active` pending user confirmation, or leave active selection unset until confirmed? (From `docs/ARCHITECTURE.md`)
5. **CLI Verification UX:** Will `v0.1` CLI provide an interactive verification prompt (`verify` subcommand) or focus on JSON review/editing before `compile`? (From `docs/ARCHITECTURE.md`)
6. **Claude XML Structure & Escaping:** Exact tag schema and escaping strategy (CDATA vs. XML entity escaping) for embedded code artifacts. (From `docs/ARCHITECTURE.md`)
7. **Schema Migration Convention:** Exact registry/handler pattern for `v1` → `v2` capsule migrations when `ContextCapsuleV2` is introduced. (From `docs/ARCHITECTURE.md`)
