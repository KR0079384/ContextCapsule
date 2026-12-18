# Security Policy

## Privacy & Local-First Commitment

Context Capsule is designed as a **local-first, privacy-by-default** tool:

- No mandatory cloud backend.
- No telemetry or analytics in v0.1.
- No network requests during deterministic compilation.
- Future optional BYOK (Bring Your Own Key) semantic extractors will be strictly opt-in and explicitly configured by the user.

---

## Supported Versions

Context Capsule is currently in pre-1.0 (`0.1.0`) development. Security fixes will be applied to the `main` branch.

---

## Reporting a Vulnerability

If you discover a security vulnerability (for example: XML/Markdown injection in compiled outputs, path traversal in artifact handling, prototype pollution in JSON normalization, or accidental secret exposure):

1. **Do not** open a public GitHub issue with exploit details.
2. Report the issue privately to the maintainers via GitHub Security Advisories (once enabled on the repository) or direct maintainer contact.
3. Include:
   - A clear description of the vulnerability and potential impact.
   - Steps to reproduce or a minimal sanitized fixture.
   - Any suggested mitigation, if known.

We will acknowledge receipt promptly and work to validate and patch confirmed issues before public disclosure.
