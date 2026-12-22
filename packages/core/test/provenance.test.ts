import { describe, expect, it } from "vitest";
import {
  CONTEXT_CAPSULE_V1_VERSION,
  RAW_CONVERSATION_SCHEMA_VERSION,
  parseContextCapsuleV1,
  parseRawConversation,
  validateCapsuleProvenance
} from "../src/index.js";

const sampleConversation = parseRawConversation({
  schemaVersion: RAW_CONVERSATION_SCHEMA_VERSION,
  id: "conv-prov-1",
  messages: [
    {
      id: "msg-0",
      sourceIndex: 0,
      role: "user",
      content: [{ type: "text", text: "Build a deterministic compiler." }]
    },
    {
      id: "msg-1",
      sourceIndex: 1,
      role: "assistant",
      content: [{ type: "text", text: "We should use Zod schemas." }]
    },
    {
      id: "msg-2",
      sourceIndex: 2,
      role: "user",
      content: [{ type: "text", text: "Confirmed. Do not use cloud APIs." }]
    }
  ]
});

function buildCapsule(overrides: Record<string, unknown> = {}) {
  return parseContextCapsuleV1({
    version: CONTEXT_CAPSULE_V1_VERSION,
    project: {
      name: "Context Capsule",
      goal: "Build deterministic compiler"
    },
    constraints: [],
    decisions: [],
    rejectedApproaches: [],
    artifacts: [],
    blockers: [],
    nextSteps: [],
    sourceReferences: [],
    ...overrides
  });
}

describe("validateCapsuleProvenance", () => {
  it("validates a capsule with valid message references across sections", () => {
    const capsule = buildCapsule({
      constraints: [
        {
          id: "con-1",
          description: "No cloud APIs",
          type: "hard",
          verificationStatus: "user_confirmed",
          provenance: [{ conversationId: "conv-prov-1", messageId: "msg-2", sourceIndex: 2 }]
        }
      ],
      decisions: [
        {
          id: "dec-1",
          description: "Use Zod schemas",
          status: "confirmed",
          verificationStatus: "user_confirmed",
          provenance: [
            { conversationId: "conv-prov-1", messageId: "msg-1", sourceIndex: 1 },
            { conversationId: "conv-prov-1", messageId: "msg-2", sourceIndex: 2 }
          ]
        }
      ],
      sourceReferences: [{ conversationId: "conv-prov-1", messageId: "msg-0", sourceIndex: 0 }]
    });

    const result = validateCapsuleProvenance(capsule, sampleConversation);
    expect(result.valid).toBe(true);
    expect(result.checkedCount).toBe(4);
    expect(result.issues).toHaveLength(0);
  });

  it("detects a missing message ID reference", () => {
    const capsule = buildCapsule({
      sourceReferences: [{ conversationId: "conv-prov-1", messageId: "msg-999", sourceIndex: 0 }]
    });

    const result = validateCapsuleProvenance(capsule, sampleConversation);
    expect(result.valid).toBe(false);
    expect(result.issues[0]?.code).toBe("missing_message_id");
    expect(result.issues[0]?.path).toBe("sourceReferences[0]");
  });

  it("detects an out-of-range source index", () => {
    const capsule = buildCapsule({
      blockers: [
        {
          id: "blk-1",
          description: "Out of range",
          status: "open",
          provenance: [{ conversationId: "conv-prov-1", messageId: "msg-99", sourceIndex: 42 }]
        }
      ]
    });

    const result = validateCapsuleProvenance(capsule, sampleConversation);
    expect(result.valid).toBe(false);
    expect(result.issues[0]?.code).toBe("invalid_source_index");
    expect(result.issues[0]?.path).toBe("blockers[0].provenance[0]");
  });

  it("detects a message ID / sourceIndex mismatch", () => {
    const capsule = buildCapsule({
      rejectedApproaches: [
        {
          id: "rej-1",
          description: "Mismatch test",
          reason: "Index points to different message",
          provenance: [{ conversationId: "conv-prov-1", messageId: "msg-0", sourceIndex: 2 }]
        }
      ]
    });

    const result = validateCapsuleProvenance(capsule, sampleConversation);
    expect(result.valid).toBe(false);
    expect(result.issues[0]?.code).toBe("message_index_mismatch");
  });

  it("detects a conversation ID mismatch", () => {
    const capsule = buildCapsule({
      sourceReferences: [{ conversationId: "other-conv", messageId: "msg-0", sourceIndex: 0 }]
    });

    const result = validateCapsuleProvenance(capsule, sampleConversation);
    expect(result.valid).toBe(false);
    expect(result.issues[0]?.code).toBe("conversation_mismatch");
  });
});
