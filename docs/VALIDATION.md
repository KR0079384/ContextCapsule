# Validation & Testing Strategy — Context Capsule

## 1. Philosophy

Context Capsule is a **state compiler**. If it silently drops a constraint, misattributes a decision, or corrupts a source reference, developers will not trust it. Validation and testing are therefore first-class architectural concerns.

---

## 2. Runtime Validation (Zod)

All external inputs and compiled capsule structures are validated at runtime using **Zod**:

- **Input validation (`RawConversation`):** Rejects malformed message arrays, missing roles/content, invalid indices, or unsupported schema versions with structured, actionable error messages.
- **Output validation (`ContextCapsuleV1`):** Ensures every generated capsule conforms to the versioned schema before compilation or export.
- **Provenance integrity:** Validates that source references point to existing message indices/IDs in the source conversation (no dangling provenance pointers).

---

## 3. Static Analysis & Code Quality

- **TypeScript strict mode:** `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, `noImplicitOverride: true`, `noImplicitReturns: true`.
- **ESLint:** Enforces TypeScript best practices and prevents accidental drift.
- **Prettier:** Enforces consistent formatting across all packages and docs.

---

## 4. Test Categories

### Unit Tests (`packages/*/test/`)

Fast, isolated tests for individual deterministic functions:

- Message normalization.
- Content hashing and filename normalization.
- Artifact deduplication and revision linking.
- Schema validation (valid and invalid payloads).
- Provenance reference checking.
- Compilation policies (`continue` vs. `fresh-eyes`) and formatters (`markdown`, `json`, `xml`).

### Fixture-Based Regression Tests (`fixtures/`)

Realistic conversation scenarios organized by workflow:

- `fixtures/debugging/` — Multi-turn debugging with failed fixes, reproducible errors, and final resolution.
- `fixtures/architecture/` — Design discussions with proposed vs. confirmed decisions and rejected alternatives.
- `fixtures/refactoring/` — Multiple revisions of code artifacts across turns.

---

## 5. Required Edge Cases (v0.1)

The test suite must explicitly cover:

1. **Missing filenames** in fenced code blocks.
2. **Duplicate code blocks** (identical content across multiple turns).
3. **Multiple revisions of one artifact** (ensuring superseded links are preserved and later blocks are not blindly treated as active).
4. **Invalid source references** (out-of-bounds message indices or missing message IDs).
5. **Empty conversations** (zero messages or messages with empty content).
6. **Ambiguous artifact identity** (e.g., two different files with the same basename or unnamed blocks).
7. **Unverified decisions** (assistant proposals not confirmed by the user).
8. **Incorrect capsule versions** (version mismatch or unsupported version rejection).
