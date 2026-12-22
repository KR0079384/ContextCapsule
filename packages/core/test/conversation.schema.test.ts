import { describe, expect, it } from "vitest";
import {
  RAW_CONVERSATION_SCHEMA_VERSION,
  SchemaValidationError,
  parseRawConversation,
  safeParseRawConversation
} from "../src/index.js";

describe("RawConversationSchema", () => {
  it("accepts a valid text-only conversation", () => {
    const input = {
      schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
      id: "conv-001",
      title: "Text-only planning session",
      messages: [
        {
          id: "msg-1",
          sourceIndex: 0,
          role: "user",
          content: [{ type: "text", text: "We need a local-first state compiler." }],
          timestamp: "2026-12-20T10:00:00Z"
        },
        {
          id: "msg-2",
          sourceIndex: 1,
          role: "assistant",
          content: [{ type: "text", text: "Let us start with Zod schemas." }],
          timestamp: "2026-12-20T10:01:00+05:30"
        }
      ]
    };

    const parsed = parseRawConversation(input);
    expect(parsed.id).toBe("conv-001");
    expect(parsed.messages).toHaveLength(2);
    expect(parsed.messages[0]?.role).toBe("user");
  });

  it("accepts a valid conversation with structured text and code blocks", () => {
    const input = {
      schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
      id: "conv-002",
      source: {
        provider: "claude",
        exportFormat: "json",
        capturedAt: "2026-12-20T12:00:00Z"
      },
      messages: [
        {
          id: "msg-1",
          sourceIndex: 0,
          role: "developer",
          content: [{ type: "text", text: "Use TypeScript strict mode." }]
        },
        {
          id: "msg-2",
          sourceIndex: 1,
          role: "assistant",
          content: [
            { type: "text", text: "Here is the initial config:" },
            {
              type: "code",
              language: "json",
              filename: "tsconfig.json",
              code: '{ "compilerOptions": { "strict": true } }'
            }
          ]
        }
      ]
    };

    const result = safeParseRawConversation(input);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.messages[1]?.content[1]?.type).toBe("code");
    }
  });

  it("accepts valid multimodal reference blocks without binary payloads", () => {
    const input = {
      schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
      id: "conv-003",
      messages: [
        {
          id: "msg-1",
          sourceIndex: 0,
          role: "user",
          content: [
            { type: "text", text: "Review this architecture diagram and log file." },
            {
              type: "image_ref",
              uri: "file:///tmp/diagram.png",
              mimeType: "image/png",
              altText: "System diagram",
              metadata: { width: 1280, height: 720 }
            },
            {
              type: "attachment_ref",
              uri: "file:///tmp/build.log",
              filename: "build.log",
              mimeType: "text/plain",
              sizeBytes: 4096
            }
          ]
        }
      ]
    };

    const result = safeParseRawConversation(input);
    expect(result.success).toBe(true);
  });

  it("rejects an invalid message role", () => {
    const input = {
      schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
      id: "conv-bad-role",
      messages: [
        {
          id: "msg-1",
          sourceIndex: 0,
          role: "moderator",
          content: [{ type: "text", text: "Hello" }]
        }
      ]
    };

    const result = safeParseRawConversation(input);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.some((e) => e.path === "messages.0.role")).toBe(true);
    }
  });

  it("rejects missing required message ID", () => {
    const input = {
      schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
      id: "conv-no-msg-id",
      messages: [
        {
          sourceIndex: 0,
          role: "user",
          content: [{ type: "text", text: "Missing ID" }]
        }
      ]
    };

    const result = safeParseRawConversation(input);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.some((e) => e.path === "messages.0.id")).toBe(true);
    }
  });

  it("rejects invalid, duplicate, or out-of-order message indices", () => {
    const negativeIndex = safeParseRawConversation({
      schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
      id: "conv-neg-idx",
      messages: [
        {
          id: "msg-1",
          sourceIndex: -1,
          role: "user",
          content: [{ type: "text", text: "Negative" }]
        }
      ]
    });
    expect(negativeIndex.success).toBe(false);

    const outOfOrder = safeParseRawConversation({
      schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
      id: "conv-order",
      messages: [
        {
          id: "msg-1",
          sourceIndex: 2,
          role: "user",
          content: [{ type: "text", text: "Second" }]
        },
        {
          id: "msg-2",
          sourceIndex: 1,
          role: "assistant",
          content: [{ type: "text", text: "First" }]
        }
      ]
    });
    expect(outOfOrder.success).toBe(false);
    if (!outOfOrder.success) {
      expect(outOfOrder.errors.some((e) => e.path === "messages.1.sourceIndex")).toBe(true);
    }
  });

  it("rejects an invalid timestamp", () => {
    const result = safeParseRawConversation({
      schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
      id: "conv-bad-ts",
      messages: [
        {
          id: "msg-1",
          sourceIndex: 0,
          role: "user",
          content: [{ type: "text", text: "Bad timestamp" }],
          timestamp: "2026-13-45 not-a-date"
        }
      ]
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.some((e) => e.path === "messages.0.timestamp")).toBe(true);
    }
  });

  it("rejects missing or empty message content", () => {
    const emptyContent = safeParseRawConversation({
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

    const missingContent = safeParseRawConversation({
      schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
      id: "conv-missing-content",
      messages: [
        {
          id: "msg-1",
          sourceIndex: 0,
          role: "user"
        }
      ]
    });
    expect(missingContent.success).toBe(false);
  });

  it("rejects unsupported schema versions", () => {
    expect(() =>
      parseRawConversation({
        schemaVersion: "2.0.0",
        id: "conv-bad-ver",
        messages: [
          {
            id: "msg-1",
            sourceIndex: 0,
            role: "user",
            content: [{ type: "text", text: "Hello" }]
          }
        ]
      })
    ).toThrow(SchemaValidationError);
  });

  it("rejects empty conversations according to policy", () => {
    const result = safeParseRawConversation({
      schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
      id: "conv-empty",
      messages: []
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.some((e) => e.path === "messages")).toBe(true);
    }
  });

  it("rejects unknown top-level fields instead of silently dropping them", () => {
    const result = safeParseRawConversation({
      schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
      id: "conv-extra",
      unexpectedField: true,
      messages: [
        {
          id: "msg-1",
          sourceIndex: 0,
          role: "user",
          content: [{ type: "text", text: "Hello" }]
        }
      ]
    });

    expect(result.success).toBe(false);
  });
});
