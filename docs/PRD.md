# Product Requirements Document (PRD) — Context Capsule

## 1. Problem Statement

Software developers, engineers, and architects frequently switch between AI assistants (ChatGPT, Claude, Gemini, IDE assistants, local models) or start fresh conversations when context windows degrade.

Today, transferring work requires either:

- Copying raw chat transcripts (noisy, token-heavy, full of superseded code and dead ends), or
- Asking the model to "summarize" the chat (lossy, unverified, conflates assistant suggestions with confirmed decisions, drops rejection reasons, and loses source provenance).

As a result, the receiving model re-proposes rejected approaches, violates hard constraints, or edits outdated versions of code.

---

## 2. Product Vision

**Context Capsule** is an open-source, local-first **state compiler** for AI conversations.

> **Don't just summarize what happened. Preserve the state of the work.**

It transforms normalized AI conversations into structured, verifiable, source-anchored context packages (`ContextCapsuleV1`) that can be inspected by the user and compiled into target-ready formats for handoff.

---

## 3. Target Users

- Software developers debugging complex issues across multiple models.
- Engineers and architects conducting design, refactoring, and system planning with AI assistants.
- Teams or solo builders using a mix of cloud models, IDE copilots, and local LLMs.

---

## 4. Product Principles

1. **Local-first architecture** — All core processing runs locally.
2. **Privacy by default** — Conversations never leave the user's machine by default.
3. **No mandatory cloud backend** — Zero required hosted services.
4. **No telemetry in v0.1** — Zero analytics or usage tracking.
5. **No silent context compression** — Any filtering or omission must be governed by an explicit, transparent policy.
6. **Source-anchored provenance** — Important extracted claims must reference the original conversation message(s).
7. **Deterministic vs. semantic separation** — Deterministic parsing, normalization, hashing, deduplication, and compilation are strictly separated from optional semantic extraction.
8. **User verification before handoff** — Semantic classifications support uncertainty (`unverified` / `proposed` vs. `confirmed`) and user verification before export.
9. **Provider-independent** — No lock-in to a single AI provider's format.
10. **Strict schema validation & comprehensive testing** — Versioned Zod schemas and fixture-based regression tests.

---

## 5. MVP Scope (v0.1)

The v0.1 release focuses exclusively on `@context-capsule/core` and `@context-capsule/cli`:

1. Accept normalized conversation JSON (`RawConversation`).
2. Validate incoming conversations with Zod.
3. Normalize message data deterministically.
4. Extract code artifacts from messages.
5. Deduplicate artifacts using normalized filenames and content hashes.
6. Preserve provenance (message indices, artifact revision/superseded references).
7. Represent project goal, constraints, confirmed decisions, rejected paths (with rejection context), active/superseded artifacts, open blockers, next step, and source references.
8. Generate a `ContextCapsuleV1` object.
9. Validate the resulting capsule against `ContextCapsuleV1` schema.
10. Compile into:
    - Markdown
    - JSON
    - Claude-compatible XML
11. Support explicit handoff compilation modes:
    - **Continue mode** — Preserves broader relevant project history.
    - **Fresh Eyes mode** — Prioritizes verified requirements, hard constraints, confirmed decisions, current artifacts, reproducible errors, verified observations, and open blockers while excluding or clearly separating unverified previous-model hypotheses and speculative fixes.
12. Provide a basic CLI for processing and exporting conversations.

### Explicitly Out of Scope for v0.1

- Browser extension (Chrome Manifest V3 / WXT) — deferred to post-v0.1.
- Mandatory LLM API calls or cloud backend.
- SQLite persistence layer (planned for future local history/indexing).
- Telemetry or analytics.

---

## 6. Key Semantic Distinctions

To prevent context corruption during handoffs, Context Capsule enforces:

- **Proposed ≠ Confirmed:** Assistant suggestions are not automatically user-approved decisions.
- **Later ≠ Active:** A later code block is not automatically the active version of an artifact.
- **Rejections keep context:** Rejected approaches must retain _why_ they were rejected.
- **Uncertainty is first-class:** Semantic items must support verification status (`unverified`, `user_verified`, etc.) rather than pretending deterministic parsing can infer intent with 100% certainty.
