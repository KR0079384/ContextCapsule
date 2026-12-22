import { describe, expect, it } from "vitest";
import {
  AdapterParseError,
  RAW_CONVERSATION_SCHEMA_VERSION,
  SchemaValidationError,
  ingestConversation,
  normalizeCodeContent,
  normalizeConversation,
  normalizeTextContent,
  normalizeTimestamp,
  safeIngestConversation,
  safeParseRawConversation,
  type ConversationInputAdapter,
  type RawConversation
} from "../src/index.js";

describe("Conversation ingestion and normalization", () => {
  it("ingests valid RawConversation JSON strings and objects", () => {
    const raw: RawConversation = {
      schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
      id: "conv-json-01",
      title: "  Cookie Auth Migration  ",
      source: {
        provider: "claude",
        exportFormat: "normalized-json",
        capturedAt: "2026-12-20T15:30:00+05:30",
        metadata: { tags: ["auth", "security"] }
      },
      messages: [
        {
          id: "msg-1",
          sourceIndex: 0,
          role: "user",
          content: [{ type: "text", text: "Migrate auth to HttpOnly cookies." }],
          timestamp: "2026-12-20T10:00:00Z"
        }
      ]
    };

    const fromString = safeIngestConversation(JSON.stringify(raw));
    const fromObject = ingestConversation(raw);

    expect(fromString.success).toBe(true);
    if (fromString.success) {
      expect(fromString.data).toStrictEqual(fromObject);
      expect(fromString.data.title).toBe("Cookie Auth Migration");
      expect(fromString.data.source?.capturedAt).toBe("2026-12-20T10:00:00.000Z");
      expect(fromString.data.messages[0]?.timestamp).toBe("2026-12-20T10:00:00.000Z");
    }
  });

  it("distinguishes adapter JSON syntax errors from schema validation errors", () => {
    const malformedJson = safeIngestConversation("{ not valid json");
    expect(malformedJson.success).toBe(false);
    if (!malformedJson.success) {
      expect(malformedJson.stage).toBe("adapter");
      expect(malformedJson.errors[0]?.code).toBe("invalid_json");
    }
    expect(() => ingestConversation("{ not valid json")).toThrow(AdapterParseError);

    const invalidSchema = safeIngestConversation(
      JSON.stringify({
        schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
        id: "conv-empty",
        messages: []
      })
    );
    expect(invalidSchema.success).toBe(false);
    if (!invalidSchema.success) {
      expect(invalidSchema.stage).toBe("schema");
      expect(invalidSchema.errors.some((issue) => issue.path === "messages")).toBe(true);
    }
    expect(() =>
      ingestConversation({
        schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
        id: "conv-empty",
        messages: []
      })
    ).toThrow(SchemaValidationError);
  });

  it("rejects empty message content and invalid payloads cleanly", () => {
    const emptyContent = safeIngestConversation({
      schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
      id: "conv-empty-content",
      messages: [
        {
          id: "msg-1",
          sourceIndex: 0,
          role: "user",
          content: []
        }
      ]
    });

    expect(emptyContent.success).toBe(false);
    if (!emptyContent.success) {
      expect(emptyContent.stage).toBe("schema");
    }
  });

  it("supports custom provider-independent ConversationInputAdapter implementations", () => {
    interface CustomPayload {
      conversationKey: string;
      prompt: string;
    }

    const customAdapter: ConversationInputAdapter<CustomPayload> = {
      name: "custom-test-adapter",
      adapt(input) {
        return {
          success: true,
          data: {
            schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
            id: input.conversationKey,
            messages: [
              {
                id: "msg-0",
                sourceIndex: 0,
                role: "user",
                content: [{ type: "text", text: input.prompt }]
              }
            ]
          }
        };
      }
    };

    const result = ingestConversation(
      { conversationKey: "conv-custom", prompt: "  Hello\r\nWorld  " },
      customAdapter
    );

    expect(result.id).toBe("conv-custom");
    expect(result.messages[0]?.content[0]).toStrictEqual({
      type: "text",
      text: "Hello\nWorld"
    });
  });

  it("normalizes text line endings and outer whitespace while preserving paragraph structure", () => {
    expect(normalizeTextContent("  \r\nFirst paragraph.\r\n\r\nSecond   line.\rThird.  \n")).toBe(
      "First paragraph.\n\nSecond   line.\nThird."
    );
  });

  it("normalizes code line endings without trimming indentation or trailing code content", () => {
    const rawCode = "  function add(a: number, b: number) {\r\n    return a + b;\r  }\r\n  ";
    expect(normalizeCodeContent(rawCode)).toBe(
      "  function add(a: number, b: number) {\n    return a + b;\n  }\n  "
    );
  });

  it("preserves roles, non-contiguous sourceIndex, message ordering, and assigns contiguous normalizedIndex", () => {
    const raw: RawConversation = {
      schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
      id: "conv-order",
      messages: [
        {
          id: "m-sys",
          sourceIndex: 0,
          role: "system",
          content: [{ type: "text", text: "System prompt" }]
        },
        {
          id: "m-dev",
          sourceIndex: 2,
          role: "developer",
          content: [{ type: "text", text: "Developer rule" }]
        },
        {
          id: "m-usr",
          sourceIndex: 5,
          role: "user",
          content: [{ type: "text", text: "User question" }]
        },
        {
          id: "m-ast",
          sourceIndex: 9,
          role: "assistant",
          content: [
            {
              type: "code",
              language: "typescript",
              filename: "src/index.ts",
              code: "  export const x = 1;\r\n"
            }
          ]
        },
        {
          id: "m-tool",
          sourceIndex: 12,
          role: "tool",
          content: [{ type: "text", text: "Tool output" }]
        }
      ]
    };

    const normalized = normalizeConversation(raw);

    expect(normalized.messages.map((m) => m.id)).toStrictEqual([
      "m-sys",
      "m-dev",
      "m-usr",
      "m-ast",
      "m-tool"
    ]);
    expect(normalized.messages.map((m) => m.role)).toStrictEqual([
      "system",
      "developer",
      "user",
      "assistant",
      "tool"
    ]);
    expect(normalized.messages.map((m) => m.sourceIndex)).toStrictEqual([0, 2, 5, 9, 12]);
    expect(normalized.messages.map((m) => m.normalizedIndex)).toStrictEqual([0, 1, 2, 3, 4]);
    expect(normalized.messages[3]?.content[0]).toStrictEqual({
      type: "code",
      language: "typescript",
      filename: "src/index.ts",
      code: "  export const x = 1;\n"
    });
  });

  it("canonicalizes valid timestamps with offsets to UTC ISO 8601", () => {
    expect(normalizeTimestamp("2026-12-20T15:30:00+05:30")).toBe("2026-12-20T10:00:00.000Z");
    expect(normalizeTimestamp("2026-12-20T06:00:00-04:00")).toBe("2026-12-20T10:00:00.000Z");
    expect(normalizeTimestamp("2026-12-20T10:00:00Z")).toBe("2026-12-20T10:00:00.000Z");
  });

  it("handles missing optional fields and preserves multimodal reference blocks", () => {
    const raw: RawConversation = {
      schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
      id: "conv-optional",
      messages: [
        {
          id: "msg-1",
          sourceIndex: 0,
          role: "user",
          content: [
            { type: "code", code: "console.log(1);" },
            {
              type: "image_ref",
              uri: "file:///tmp/diagram.png",
              altText: "  Architecture\r\ndiagram  ",
              metadata: { nested: { width: 1280 } }
            },
            {
              type: "attachment_ref",
              uri: "file:///tmp/trace.log",
              filename: "trace.log",
              sizeBytes: 2048
            }
          ]
        }
      ]
    };

    const normalized = normalizeConversation(raw);

    expect("title" in normalized).toBe(false);
    expect("source" in normalized).toBe(false);
    const msg = normalized.messages[0];
    expect(msg).toBeDefined();
    if (msg) {
      expect("timestamp" in msg).toBe(false);
      expect("metadata" in msg).toBe(false);
      expect(msg.content[0]).toStrictEqual({ type: "code", code: "console.log(1);" });
      expect(msg.content[1]).toStrictEqual({
        type: "image_ref",
        uri: "file:///tmp/diagram.png",
        altText: "Architecture\ndiagram",
        metadata: { nested: { width: 1280 } }
      });
      expect(msg.content[2]).toStrictEqual({
        type: "attachment_ref",
        uri: "file:///tmp/trace.log",
        filename: "trace.log",
        sizeBytes: 2048
      });
    }
  });

  it("never mutates the original RawConversation or nested metadata objects and arrays", () => {
    const nestedMeta = {
      nested: { count: 1 },
      tags: ["a", "b"]
    };
    const raw: RawConversation = {
      schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
      id: "conv-immutable",
      source: {
        provider: "chatgpt",
        metadata: { sourceTags: ["raw"] }
      },
      messages: [
        {
          id: "msg-1",
          sourceIndex: 0,
          role: "user",
          content: [{ type: "text", text: "  Hello\r\n" }],
          metadata: nestedMeta
        }
      ]
    };

    const snapshot = structuredClone(raw);
    const normalized = normalizeConversation(raw);

    expect(raw).toStrictEqual(snapshot);

    // Mutate normalized metadata copies (via local mutable alias in test) to verify isolation
    const msgMeta = normalized.messages[0]?.metadata as {
      nested: { count: number };
      tags: string[];
    };
    msgMeta.nested.count = 999;
    msgMeta.tags.push("mutated");

    const sourceMeta = normalized.source?.metadata as { sourceTags: string[] };
    sourceMeta.sourceTags.push("mutated");

    expect(raw).toStrictEqual(snapshot);
  });

  it("is deterministically idempotent across repeated normalizations of the same raw input", () => {
    const raw: RawConversation = {
      schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
      id: "conv-idempotent",
      title: "  Idempotency Check  ",
      source: {
        provider: "gemini",
        capturedAt: "2026-12-20T12:00:00+02:00"
      },
      messages: [
        {
          id: "msg-1",
          sourceIndex: 1,
          role: "user",
          content: [
            { type: "text", text: "  Line 1\r\n\r\nLine 2  " },
            { type: "code", code: "  const a = 1;\r\n" }
          ],
          timestamp: "2026-12-20T12:00:05+02:00",
          metadata: { flags: [true, false] }
        }
      ]
    };

    const first = normalizeConversation(raw);
    const second = normalizeConversation(raw);
    const third = normalizeConversation(raw);

    expect(first).toStrictEqual(second);
    expect(second).toStrictEqual(third);
  });

  it("does not silently treat NormalizedConversation as RawConversation", () => {
    const normalized = ingestConversation({
      schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
      id: "conv-not-raw",
      messages: [
        {
          id: "msg-1",
          sourceIndex: 0,
          role: "user",
          content: [{ type: "text", text: "Hello" }]
        }
      ]
    });

    const parsedAsRaw = safeParseRawConversation(normalized);
    expect(parsedAsRaw.success).toBe(false);
  });
});
