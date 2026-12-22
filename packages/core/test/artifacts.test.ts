import { describe, expect, it } from "vitest";
import {
  ArtifactReferenceSchema,
  RAW_CONVERSATION_SCHEMA_VERSION,
  computeContentHash,
  extractArtifacts,
  ingestConversation,
  normalizeArtifactPath,
  toCapsuleArtifactReferences,
  validateCapsuleProvenance,
  type ContextCapsuleV1,
  type RawConversation
} from "../src/index.js";

function buildConversation(
  messages: RawConversation["messages"],
  id = "conv-artifacts-01"
): RawConversation {
  return {
    schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
    id,
    messages
  };
}

describe("Artifact extraction, deduplication, and revision tracking", () => {
  it("extracts basic fenced code blocks with source message ID, sourceIndex, and exact content", () => {
    const raw = buildConversation([
      {
        id: "msg-10",
        sourceIndex: 5,
        role: "assistant",
        content: [
          {
            type: "text",
            text: [
              "Here is the cookie helper:",
              "```ts src/auth/cookies.ts",
              "export const SESSION_COOKIE = 'cc_session';",
              "  export const TTL = 3600;",
              "```"
            ].join("\n")
          }
        ]
      }
    ]);

    const normalized = ingestConversation(raw);
    const result = extractArtifacts(normalized);

    expect(result.diagnostics).toHaveLength(0);
    expect(result.extractedBlocks).toHaveLength(1);

    const block = result.extractedBlocks[0];
    expect(block).toBeDefined();
    expect(block?.messageId).toBe("msg-10");
    expect(block?.sourceIndex).toBe(5);
    expect(block?.normalizedIndex).toBe(0);
    expect(block?.language).toBe("typescript");
    expect(block?.normalizedFilename).toBe("src/auth/cookies.ts");
    expect(block?.code).toBe(
      "export const SESSION_COOKIE = 'cc_session';\n  export const TTL = 3600;"
    );
    expect(block?.contentHash).toBe(computeContentHash(block?.code ?? ""));
    expect(block?.identity.kind).toBe("resolved_path");
    expect(block?.provenance).toStrictEqual({
      conversationId: "conv-artifacts-01",
      messageId: "msg-10",
      sourceIndex: 5
    });
  });

  it("extracts multiple fenced code blocks and explicit code blocks in exact message and block order", () => {
    const raw = buildConversation([
      {
        id: "msg-1",
        sourceIndex: 0,
        role: "assistant",
        content: [
          {
            type: "text",
            text: [
              "First block:",
              "```ts:src/a.ts",
              "export const a = 1;",
              "```",
              "Second block:",
              "~~~python src/b.py",
              "b = 2",
              "~~~"
            ].join("\n")
          },
          {
            type: "code",
            filename: ".\\src\\c.js",
            code: "export const c = 3;"
          }
        ]
      }
    ]);

    const result = extractArtifacts(ingestConversation(raw));
    expect(result.extractedBlocks).toHaveLength(3);
    expect(result.extractedBlocks.map((b) => b.normalizedFilename)).toStrictEqual([
      "src/a.ts",
      "src/b.py",
      "src/c.js"
    ]);
    expect(result.extractedBlocks.map((b) => b.language)).toStrictEqual([
      "typescript",
      "python",
      "javascript"
    ]);
    expect(result.extractedBlocks.map((b) => b.sourceKind)).toStrictEqual([
      "fenced_text",
      "fenced_text",
      "code_block"
    ]);
  });

  it("handles unnamed code blocks without guessing filenames or merging them into revision chains", () => {
    const raw = buildConversation([
      {
        id: "msg-1",
        sourceIndex: 0,
        role: "assistant",
        content: [
          {
            type: "text",
            text: ["```ts", "const x = 1;", "```"].join("\n")
          }
        ]
      },
      {
        id: "msg-2",
        sourceIndex: 1,
        role: "assistant",
        content: [
          {
            type: "text",
            text: ["```ts", "const x = 2;", "```"].join("\n")
          }
        ]
      }
    ]);

    const result = extractArtifacts(ingestConversation(raw));
    expect(result.extractedBlocks).toHaveLength(2);
    expect(result.extractedBlocks[0]?.identity.kind).toBe("unnamed");
    expect(result.extractedBlocks[1]?.identity.kind).toBe("unnamed");
    expect(result.extractedBlocks[0]?.identity.key).not.toBe(
      result.extractedBlocks[1]?.identity.key
    );

    expect(result.revisions).toHaveLength(2);
    expect(result.revisions.every((r) => r.revision === 1 && r.status === "unverified")).toBe(true);
    expect(
      result.revisions.every((r) => r.supersedes === undefined && r.supersededBy === undefined)
    ).toBe(true);
    expect(result.ambiguousIdentities).toHaveLength(2);
  });

  it("detects languages from info strings, key-value attributes, and file extensions", () => {
    const raw = buildConversation([
      {
        id: "msg-1",
        sourceIndex: 0,
        role: "assistant",
        content: [
          {
            type: "text",
            text: [
              '```rs filename="src/main.rs"',
              'fn main() { println!("hi"); }',
              "```",
              "```",
              "// config/settings.yaml",
              "port: 8080",
              "```"
            ].join("\n")
          }
        ]
      }
    ]);

    const result = extractArtifacts(ingestConversation(raw));
    expect(result.extractedBlocks).toHaveLength(2);
    expect(result.extractedBlocks[0]?.language).toBe("rust");
    expect(result.extractedBlocks[0]?.normalizedFilename).toBe("src/main.rs");
    expect(result.extractedBlocks[1]?.language).toBe("yaml");
    expect(result.extractedBlocks[1]?.normalizedFilename).toBe("config/settings.yaml");
  });

  it("deduplicates identical content by SHA-256 while preserving all occurrences and keeping different files separate", () => {
    const sharedCode = "export const VERSION = '1.0.0';";
    const raw = buildConversation([
      {
        id: "msg-1",
        sourceIndex: 0,
        role: "assistant",
        content: [{ type: "code", filename: "src/version.ts", code: sharedCode }]
      },
      {
        id: "msg-2",
        sourceIndex: 1,
        role: "user",
        content: [
          {
            type: "text",
            text: ["```ts src/version.ts", sharedCode, "```"].join("\n")
          }
        ]
      },
      {
        id: "msg-3",
        sourceIndex: 2,
        role: "assistant",
        content: [{ type: "code", filename: "packages/cli/version.ts", code: sharedCode }]
      }
    ]);

    const result = extractArtifacts(ingestConversation(raw));

    // Content identity deduplicates all 3 occurrences into 1 content group with all 3 provenance refs
    expect(result.deduplicatedContents).toHaveLength(1);
    const dedup = result.deduplicatedContents[0];
    expect(dedup?.occurrenceCount).toBe(3);
    expect(dedup?.provenance.map((p) => p.messageId)).toStrictEqual(["msg-1", "msg-2", "msg-3"]);
    expect(dedup?.filenames).toStrictEqual(["src/version.ts", "packages/cli/version.ts"]);

    // Artifact identity remains independent: src/version.ts and packages/cli/version.ts do NOT merge
    expect(result.revisions).toHaveLength(2);
    expect(result.revisions[0]?.filename).toBe("src/version.ts");
    expect(result.revisions[0]?.provenance.map((p) => p.messageId)).toStrictEqual([
      "msg-1",
      "msg-2"
    ]);
    expect(result.revisions[1]?.filename).toBe("packages/cli/version.ts");
    expect(result.revisions[1]?.provenance.map((p) => p.messageId)).toStrictEqual(["msg-3"]);
  });

  it("keeps different content in distinct paths with identical basenames separate", () => {
    const raw = buildConversation([
      {
        id: "msg-1",
        sourceIndex: 0,
        role: "assistant",
        content: [{ type: "code", filename: "src/index.ts", code: "export const src = true;" }]
      },
      {
        id: "msg-2",
        sourceIndex: 1,
        role: "assistant",
        content: [{ type: "code", filename: "test/index.ts", code: "export const test = true;" }]
      }
    ]);

    const result = extractArtifacts(ingestConversation(raw));
    expect(result.revisions).toHaveLength(2);
    expect(result.revisions[0]?.filename).toBe("src/index.ts");
    expect(result.revisions[0]?.revision).toBe(1);
    expect(result.revisions[1]?.filename).toBe("test/index.ts");
    expect(result.revisions[1]?.revision).toBe(1);
    expect(result.revisions[0]?.supersedes).toBeUndefined();
    expect(result.revisions[1]?.supersedes).toBeUndefined();
  });

  it("tracks multiple revisions in conversation occurrence order with superseded links and leaves latest unverified", () => {
    const raw = buildConversation([
      {
        id: "msg-1",
        sourceIndex: 0,
        role: "assistant",
        content: [{ type: "code", filename: "src/auth.ts", code: "export const v = 1;" }]
      },
      {
        id: "msg-2",
        sourceIndex: 2,
        role: "assistant",
        content: [{ type: "code", filename: "src/auth.ts", code: "export const v = 2;" }]
      },
      {
        id: "msg-3",
        sourceIndex: 4,
        role: "assistant",
        content: [{ type: "code", filename: "src/auth.ts", code: "export const v = 3;" }]
      }
    ]);

    const result = extractArtifacts(ingestConversation(raw));
    expect(result.revisions).toHaveLength(3);

    const [rev1, rev2, rev3] = result.revisions;
    expect(rev1?.revision).toBe(1);
    expect(rev1?.status).toBe("superseded");
    expect(rev1?.supersedes).toBeUndefined();
    expect(rev1?.supersededBy).toBe(rev2?.id);

    expect(rev2?.revision).toBe(2);
    expect(rev2?.status).toBe("superseded");
    expect(rev2?.supersedes).toBe(rev1?.id);
    expect(rev2?.supersededBy).toBe(rev3?.id);

    expect(rev3?.revision).toBe(3);
    // Latest revision must NEVER be blindly marked "active"
    expect(rev3?.status).toBe("unverified");
    expect(rev3?.supersedes).toBe(rev2?.id);
    expect(rev3?.supersededBy).toBeUndefined();
    expect(rev3?.orderingBasis).toBe("conversation_occurrence_order");
  });

  it("marks bare basenames as ambiguous when directory-qualified paths share the same basename", () => {
    const raw = buildConversation([
      {
        id: "msg-1",
        sourceIndex: 0,
        role: "assistant",
        content: [{ type: "code", filename: "src/auth/cookies.ts", code: "export const a = 1;" }]
      },
      {
        id: "msg-2",
        sourceIndex: 1,
        role: "assistant",
        content: [{ type: "code", filename: "cookies.ts", code: "export const a = 2;" }]
      }
    ]);

    const result = extractArtifacts(ingestConversation(raw));
    expect(result.extractedBlocks).toHaveLength(2);
    expect(result.extractedBlocks[0]?.identity.kind).toBe("resolved_path");
    expect(result.extractedBlocks[1]?.identity.kind).toBe("ambiguous_basename");
    expect(result.ambiguousIdentities).toHaveLength(1);
    expect(result.ambiguousIdentities[0]?.filename).toBe("cookies.ts");

    // Must not falsely link cookies.ts as revision 2 of src/auth/cookies.ts
    expect(result.revisions).toHaveLength(2);
    expect(result.revisions[0]?.status).toBe("unverified");
    expect(result.revisions[0]?.supersededBy).toBeUndefined();
    expect(result.revisions[1]?.status).toBe("unverified");
    expect(result.revisions[1]?.supersedes).toBeUndefined();
  });

  it("produces ContextCapsuleV1-compatible ArtifactReferences with valid provenance", () => {
    const raw = buildConversation([
      {
        id: "msg-1",
        sourceIndex: 0,
        role: "assistant",
        content: [{ type: "code", filename: "src/app.ts", code: "const a = 1;" }]
      },
      {
        id: "msg-2",
        sourceIndex: 1,
        role: "assistant",
        content: [{ type: "code", filename: "src/app.ts", code: "const a = 2;" }]
      }
    ]);

    const result = extractArtifacts(ingestConversation(raw));
    const capsuleArtifacts = toCapsuleArtifactReferences(result.revisions);

    for (const art of capsuleArtifacts) {
      expect(() => ArtifactReferenceSchema.parse(art)).not.toThrow();
    }

    const capsule: ContextCapsuleV1 = {
      version: "1.0.0",
      project: { name: "Test", goal: "Verify artifact provenance" },
      constraints: [],
      decisions: [],
      rejectedApproaches: [],
      artifacts: capsuleArtifacts,
      blockers: [],
      nextSteps: [],
      sourceReferences: [
        { conversationId: raw.id, messageId: "msg-1", sourceIndex: 0 },
        { conversationId: raw.id, messageId: "msg-2", sourceIndex: 1 }
      ]
    };

    const provenanceCheck = validateCapsuleProvenance(capsule, raw);
    expect(provenanceCheck.valid).toBe(true);
    expect(provenanceCheck.issues).toHaveLength(0);
  });

  it("emits structured diagnostics for unclosed fences, empty fences, and unsafe filename hints without silently discarding them", () => {
    const raw = buildConversation([
      {
        id: "msg-1",
        sourceIndex: 0,
        role: "assistant",
        content: [
          {
            type: "text",
            text: [
              "Inline ` ```code``` ` should not trigger an unclosed fence.",
              "```ts",
              "```",
              "```ts ../../etc/passwd",
              "const safe = true;",
              "```",
              "```python",
              "def unclosed():"
            ].join("\n")
          }
        ]
      }
    ]);

    const result = extractArtifacts(ingestConversation(raw));

    expect(result.diagnostics.map((d) => d.code)).toStrictEqual([
      "empty_code_block",
      "unclosed_fence",
      "invalid_filename_hint"
    ]);
    expect(result.diagnostics[0]?.provenance.messageId).toBe("msg-1");
    expect(result.diagnostics[1]?.infoString).toBe("python");

    // The block with the unsafe filename hint is still extracted as an unnamed block
    expect(result.extractedBlocks).toHaveLength(1);
    expect(result.extractedBlocks[0]?.normalizedFilename).toBeUndefined();
    expect(result.extractedBlocks[0]?.identity.kind).toBe("unnamed");
  });

  it("normalizes paths safely and rejects traversal", () => {
    expect(normalizeArtifactPath("./src\\auth\\cookies.ts")).toBe("src/auth/cookies.ts");
    expect(normalizeArtifactPath("src//auth///Cookies.ts")).toBe("src/auth/Cookies.ts");
    expect(normalizeArtifactPath("../secret.ts")).toBeUndefined();
    expect(normalizeArtifactPath("src/../secret.ts")).toBeUndefined();
    expect(normalizeArtifactPath("")).toBeUndefined();
  });

  it("is strictly deterministic across repeated extractions and supports custom content hashers", () => {
    const raw = buildConversation([
      {
        id: "msg-1",
        sourceIndex: 0,
        role: "assistant",
        content: [{ type: "code", filename: "src/a.ts", code: "export const a = 1;" }]
      },
      {
        id: "msg-2",
        sourceIndex: 1,
        role: "assistant",
        content: [{ type: "code", filename: "src/a.ts", code: "export const a = 2;" }]
      }
    ]);

    const normalized = ingestConversation(raw);
    const first = extractArtifacts(normalized);
    const second = extractArtifacts(normalized);
    expect(first).toStrictEqual(second);

    const customHashed = extractArtifacts(normalized, {
      hashContent: (content) => "a".repeat(63) + String(content.length % 10)
    });
    expect(customHashed.extractedBlocks[0]?.contentHash).toMatch(/^a{63}\d$/);
  });
});
