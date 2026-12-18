# Roadmap — Context Capsule

## Phase 0: Repository & Engineering Foundation (Current)

- [x] Initialize monorepo (`pnpm` workspaces)
- [x] Configure strict TypeScript, ESLint, Prettier, Vitest
- [x] Establish foundational documentation (`PRD.md`, `ARCHITECTURE.md`, `VALIDATION.md`, `ROADMAP.md`)
- [x] Configure GitHub Actions CI

---

## Phase 1: Core Schemas & Deterministic Artifact Engine (Milestone 1)

- [ ] `RawConversation` Zod schema and validator
- [ ] `ContextCapsuleV1` Zod schema and versioned migration hook
- [ ] Deterministic message normalization
- [ ] Code artifact extraction and content hashing
- [ ] Artifact deduplication and revision/superseded tracking
- [ ] Source-anchored provenance tracking and validation
- [ ] Initial fixture-based regression tests covering edge cases

---

## Phase 2: Semantic Interface, Policies & Compilers (Milestone 2)

- [ ] Separate semantic extraction interface (supporting unverified markers and user confirmation)
- [ ] Representation of constraints, confirmed decisions, rejected paths, blockers, and next steps
- [ ] Compilation policies: **Continue** mode and **Fresh Eyes** mode
- [ ] Output compilers: Markdown, JSON, and Claude-compatible XML

---

## Phase 3: CLI v0.1 Release (Milestone 3)

- [ ] `context-capsule` CLI commands for validating, processing, and exporting conversations
- [ ] Useful CLI error reporting and exit codes
- [ ] End-to-end CLI tests against `fixtures/`
- [ ] v0.1 release preparation

---

## Post-v0.1: Future Directions

- **Optional semantic extractors:** User-assisted interactive classification, BYOK LLM providers, and local models (e.g., Ollama).
- **Local persistence:** SQLite storage for capsule history, revisions, and search.
- **Browser extension:** Chrome Manifest V3 extension (using WXT) for capturing conversations directly from web AI interfaces.
- **IDE integrations:** Workflows for VS Code / Cursor / terminal agents.
