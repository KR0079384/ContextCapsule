# Data Contracts & Schemas — Context Capsule

Context Capsule uses strict, versioned [Zod](https://zod.dev/) schemas in `@context-capsule/core` (`packages/core/src/schema/`) to validate both incoming conversations (`RawConversation`) and compiled state packages (`ContextCapsuleV1`).

All structured domain objects use `.strict()` so unknown fields are rejected explicitly rather than silently dropped, and string validation rejects whitespace-only values without mutating input.

---

## 1. Versioning Rules

- **`RawConversation`:** `RAW_CONVERSATION_SCHEMA_VERSION = "1.0.0"` (`schemaVersion` field).
- **`ContextCapsuleV1`:** `CONTEXT_CAPSULE_V1_VERSION = "1.0.0"` (`version` field).
- **Strict rejection:** Unsupported version strings fail validation with a `SchemaValidationError` (or structured `ValidationIssue[]` from `safeParse*`).
- **Future migrations:** `CapsuleMigrator` in `packages/core/src/schema/capsule.schema.ts` defines the extension point for future `v1` → `v2` migrations. No speculative migrations are implemented in `v0.1`.

---

## 2. `RawConversation` (`1.0.0`)

Represents a normalized external conversation input.

### Top-Level Fields

| Field           | Type                    | Required | Description                                                                      |
| --------------- | ----------------------- | -------- | -------------------------------------------------------------------------------- |
| `schemaVersion` | `"1.0.0"`               | Yes      | Must match `RAW_CONVERSATION_SCHEMA_VERSION`.                                    |
| `id`            | `string`                | Yes      | Stable conversation identifier (non-empty).                                      |
| `title`         | `string`                | No       | Optional conversation title.                                                     |
| `source`        | `ConversationSource`    | No       | Optional origin metadata (`provider`, `exportFormat`, `capturedAt`, `metadata`). |
| `messages`      | `ConversationMessage[]` | Yes      | Non-empty ordered list of messages.                                              |

### `ConversationMessage` & Ordering Policy

| Field         | Type                                                         | Required | Description                                                                                                                                                 |
| ------------- | ------------------------------------------------------------ | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`          | `string`                                                     | Yes      | Stable, unique message identifier within the conversation.                                                                                                  |
| `sourceIndex` | `number`                                                     | Yes      | Non-negative integer position in the source conversation. Must be unique and strictly increasing across `messages` (messages are never silently reordered). |
| `role`        | `"system" \| "developer" \| "user" \| "assistant" \| "tool"` | Yes      | Message author role.                                                                                                                                        |
| `content`     | `ContentBlock[]`                                             | Yes      | Non-empty array of structured content blocks.                                                                                                               |
| `timestamp`   | `string`                                                     | No       | ISO 8601 datetime string with UTC (`Z`) or explicit offset (e.g. `+05:30`).                                                                                 |
| `metadata`    | `Record<string, unknown>`                                    | No       | Optional external provider metadata.                                                                                                                        |

**Empty conversation policy:** Conversations with `messages: []` and messages with `content: []` are rejected.

### Supported Content Block Types

`ContentBlockSchema` is a discriminated union on `type`:

1. **`text`** — `{ type: "text", text: string }`
2. **`code`** — `{ type: "code", code: string, language?: string, filename?: string }`
3. **`image_ref`** — `{ type: "image_ref", uri: string, mimeType?: string, altText?: string, metadata?: Record<string, unknown> }`
4. **`attachment_ref`** — `{ type: "attachment_ref", uri: string, filename?: string, mimeType?: string, sizeBytes?: number, metadata?: Record<string, unknown> }`

> **v0.1 vs. Future:** Binary image/attachment payloads are intentionally excluded from the schema; only external references and metadata are stored. v0.1 processing focuses on `text` and `code` blocks while keeping `image_ref` and `attachment_ref` valid for future multimodal support.

### Example `RawConversation` JSON

```json
{
  "schemaVersion": "1.0.0",
  "id": "conv-auth-refactor-01",
  "title": "JWT to session cookie migration",
  "source": {
    "provider": "claude",
    "exportFormat": "normalized-json",
    "capturedAt": "2026-12-20T10:00:00Z"
  },
  "messages": [
    {
      "id": "msg-1",
      "sourceIndex": 0,
      "role": "user",
      "content": [
        { "type": "text", "text": "Migrate auth from localStorage JWTs to HttpOnly cookies." }
      ],
      "timestamp": "2026-12-20T10:00:00Z"
    },
    {
      "id": "msg-2",
      "sourceIndex": 1,
      "role": "assistant",
      "content": [
        { "type": "text", "text": "Here is the cookie helper:" },
        {
          "type": "code",
          "language": "typescript",
          "filename": "src/auth/cookies.ts",
          "code": "export const SESSION_COOKIE = \"cc_session\";"
        }
      ],
      "timestamp": "2026-12-20T10:01:15+00:00"
    }
  ]
}
```

---

## 3. `ContextCapsuleV1` (`1.0.0`)

Represents the compiled, verifiable project state package.

### Verification Statuses

`VerificationStatusSchema` distinguishes three states:

- `"verified"` — Deterministically verified or backed by an external check.
- `"unverified"` — Extracted or proposed without user confirmation.
- `"user_confirmed"` — Explicitly confirmed by the user.

> **Key invariant:** A `DecisionItem` with `status: "confirmed"` cannot have `verificationStatus: "unverified"`.

### Provenance References

`ProvenanceReferenceSchema` anchors claims and artifacts back to their source:

```json
{
  "conversationId": "conv-auth-refactor-01",
  "messageId": "msg-1",
  "sourceIndex": 0,
  "excerpt": "Migrate auth from localStorage JWTs to HttpOnly cookies."
}
```

Cross-document provenance integrity is checked separately via `validateCapsuleProvenance(capsule, conversation)` in `@context-capsule/core`, which detects:

- `conversation_mismatch` — Reference points to a different `conversationId`.
- `missing_message_id` — Referenced `messageId` does not exist in `conversation.messages`.
- `invalid_source_index` — Referenced `sourceIndex` is out of range or missing.
- `message_index_mismatch` — `messageId` and `sourceIndex` refer to different messages.

### Capsule Sections

- **`project`**: `{ name, goal, description? }`
- **`constraints[]`**: `{ id, description, type: "hard" | "soft", verificationStatus, provenance? }`
- **`decisions[]`**: `{ id, description, status: "proposed" | "confirmed" | "rejected", rationale?, verificationStatus, provenance }` (at least 1 provenance reference required)
- **`rejectedApproaches[]`**: `{ id, description, reason, alternative?, provenance }` (`reason` and at least 1 provenance reference required)
- **`artifacts[]`**: `{ id, filename?, language?, contentHash?, status: "active" | "superseded" | "unverified", revision, supersedes?, supersededBy?, provenance }` (`status` defaults to `"unverified"` so later code blocks are not blindly treated as active; `contentHash` must be a 64-character hex SHA-256 digest)
- **`blockers[]`**: `{ id, description, status: "open" | "resolved" | "mitigated", provenance? }`
- **`nextSteps[]`**: `{ id, description, status?: "pending" | "in_progress" | "blocked" | "completed" }`
- **`sourceReferences[]`**: `ProvenanceReference[]`

### Example `ContextCapsuleV1` JSON

```json
{
  "version": "1.0.0",
  "project": {
    "name": "Auth Migration",
    "goal": "Replace localStorage JWTs with HttpOnly session cookies"
  },
  "constraints": [
    {
      "id": "con-1",
      "description": "Tokens must never be readable from client-side JavaScript",
      "type": "hard",
      "verificationStatus": "user_confirmed",
      "provenance": [
        {
          "conversationId": "conv-auth-refactor-01",
          "messageId": "msg-1",
          "sourceIndex": 0
        }
      ]
    }
  ],
  "decisions": [
    {
      "id": "dec-1",
      "description": "Store session ID in an HttpOnly cookie named cc_session",
      "status": "proposed",
      "verificationStatus": "unverified",
      "provenance": [
        {
          "conversationId": "conv-auth-refactor-01",
          "messageId": "msg-2",
          "sourceIndex": 1
        }
      ]
    }
  ],
  "rejectedApproaches": [
    {
      "id": "rej-1",
      "description": "Keep JWT in localStorage with short TTL",
      "reason": "Still vulnerable to XSS token exfiltration",
      "alternative": "HttpOnly SameSite=Lax session cookie",
      "provenance": [
        {
          "conversationId": "conv-auth-refactor-01",
          "messageId": "msg-1",
          "sourceIndex": 0
        }
      ]
    }
  ],
  "artifacts": [
    {
      "id": "art-1",
      "filename": "src/auth/cookies.ts",
      "language": "typescript",
      "status": "unverified",
      "revision": 1,
      "provenance": [
        {
          "conversationId": "conv-auth-refactor-01",
          "messageId": "msg-2",
          "sourceIndex": 1
        }
      ]
    }
  ],
  "blockers": [],
  "nextSteps": [
    {
      "id": "step-1",
      "description": "Confirm cookie name and SameSite policy",
      "status": "pending"
    }
  ],
  "sourceReferences": [
    {
      "conversationId": "conv-auth-refactor-01",
      "messageId": "msg-1",
      "sourceIndex": 0
    },
    {
      "conversationId": "conv-auth-refactor-01",
      "messageId": "msg-2",
      "sourceIndex": 1
    }
  ]
}
```
