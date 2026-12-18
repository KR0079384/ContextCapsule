# Contributing to Context Capsule

Thank you for your interest in contributing to **Context Capsule**! We welcome thoughtful engineering contributions, bug reports, fixture contributions, and documentation improvements.

---

## Engineering Values

- **Correctness and provenance over cleverness.** Every extracted state item must remain traceable to its source.
- **Deterministic first.** Do not rely on heuristics or LLM calls for tasks that can be solved deterministically (parsing, hashing, deduplication, schema validation, compilation).
- **Minimal dependencies.** Keep the dependency footprint small and auditable.
- **Privacy by default.** Never introduce telemetry, silent network calls, or mandatory cloud dependencies.

---

## Getting Started

1. Ensure you have **Node.js >= 20** and **pnpm** installed.
2. Fork and clone the repository.
3. Install dependencies:
   ```bash
   pnpm install
   ```
4. Verify everything passes locally:
   ```bash
   pnpm check
   ```

---

## Development Workflow

- `pnpm typecheck` — Run TypeScript strict type-checking across all workspace packages.
- `pnpm lint` — Run ESLint across the repository.
- `pnpm format` / `pnpm format:check` — Format or check formatting with Prettier.
- `pnpm test` — Run the Vitest test suite.
- `pnpm build` — Build all workspace packages.
- `pnpm check` — Run `typecheck`, `lint`, `format:check`, and `test`.

---

## Pull Request Guidelines

1. Keep PRs focused on a single logical change.
2. Add or update unit tests and/or fixture-based regression tests for behavioral changes.
3. Update documentation in `docs/` if your change affects schemas, architecture, or public interfaces.
4. Ensure `pnpm check` passes before requesting review.
5. Clearly explain any trade-offs or unresolved questions in your PR description.

---

## Adding Conversation Fixtures

Fixtures live under `fixtures/` (`debugging/`, `architecture/`, `refactoring/`).
When contributing fixtures:

- Scrub all personal data, API keys, secrets, and proprietary code.
- Include realistic edge cases (missing filenames, multiple revisions, rejected paths, unverified suggestions).
