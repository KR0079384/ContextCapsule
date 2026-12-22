import { describe, expect, it } from "vitest";
import {
  CONTEXT_CAPSULE_V1_VERSION,
  SchemaValidationError,
  parseContextCapsuleV1,
  safeParseContextCapsuleV1
} from "../src/index.js";

const validRef = {
  conversationId: "conv-001",
  messageId: "msg-1",
  sourceIndex: 0
};

const validSha256 = "a".repeat(64);

describe("ContextCapsuleV1Schema", () => {
  it("accepts a valid minimal capsule", () => {
    const minimal = {
      version: CONTEXT_CAPSULE_V1_VERSION,
      project: {
        name: "Context Capsule",
        goal: "Preserve conversation state cleanly across AI models"
      },
      constraints: [],
      decisions: [],
      rejectedApproaches: [],
      artifacts: [],
      blockers: [],
      nextSteps: [],
      sourceReferences: []
    };

    const parsed = parseContextCapsuleV1(minimal);
    expect(parsed.version).toBe("1.0.0");
    expect(parsed.project.name).toBe("Context Capsule");
  });

  it("accepts a valid complete capsule with provenance, revisions, and verification statuses", () => {
    const complete = {
      version: CONTEXT_CAPSULE_V1_VERSION,
      project: {
        name: "Context Capsule",
        goal: "Compile conversation state into verifiable handoff packages",
        description: "Local-first TypeScript state compiler"
      },
      constraints: [
        {
          id: "con-1",
          description: "No mandatory cloud backend",
          type: "hard",
          verificationStatus: "user_confirmed",
          provenance: [validRef]
        },
        {
          id: "con-2",
          description: "Prefer minimal runtime dependencies",
          type: "soft",
          verificationStatus: "verified"
        }
      ],
      decisions: [
        {
          id: "dec-1",
          description: "Use Zod for runtime schema validation",
          status: "confirmed",
          rationale: "Provides both runtime checks and static type inference",
          verificationStatus: "user_confirmed",
          provenance: [validRef]
        },
        {
          id: "dec-2",
          description: "Consider SQLite for local persistence post-v0.1",
          status: "proposed",
          verificationStatus: "unverified",
          provenance: [{ conversationId: "conv-001", messageId: "msg-2", sourceIndex: 1 }]
        }
      ],
      rejectedApproaches: [
        {
          id: "rej-1",
          description: "Use regex-only parsing for semantic decisions",
          reason: "Natural-language intent cannot be reliably parsed deterministically",
          alternative: "Separate deterministic parsing from optional semantic extraction",
          provenance: [validRef]
        }
      ],
      artifacts: [
        {
          id: "art-1",
          filename: "src/schema.ts",
          language: "typescript",
          contentHash: validSha256,
          status: "superseded",
          revision: 1,
          supersededBy: "art-2",
          provenance: [validRef]
        },
        {
          id: "art-2",
          filename: "src/schema.ts",
          language: "typescript",
          contentHash: "b".repeat(64),
          revision: 2,
          supersedes: "art-1",
          provenance: [{ conversationId: "conv-001", messageId: "msg-2", sourceIndex: 1 }]
        }
      ],
      blockers: [
        {
          id: "blk-1",
          description: "Resolve unnamed code block grouping policy",
          status: "open",
          provenance: [validRef]
        }
      ],
      nextSteps: [
        {
          id: "step-1",
          description: "Implement RawConversation normalizer",
          status: "pending"
        }
      ],
      sourceReferences: [validRef]
    };

    const parsed = parseContextCapsuleV1(complete);
    expect(parsed.decisions).toHaveLength(2);
    // Latest artifact does not default to active when status is omitted
    expect(parsed.artifacts[1]?.status).toBe("unverified");
  });

  it("rejects missing required project goal", () => {
    const result = safeParseContextCapsuleV1({
      version: CONTEXT_CAPSULE_V1_VERSION,
      project: { name: "Context Capsule" },
      constraints: [],
      decisions: [],
      rejectedApproaches: [],
      artifacts: [],
      blockers: [],
      nextSteps: [],
      sourceReferences: []
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.some((e) => e.path === "project.goal")).toBe(true);
    }
  });

  it("rejects invalid constraint type", () => {
    const result = safeParseContextCapsuleV1({
      version: CONTEXT_CAPSULE_V1_VERSION,
      project: { name: "CC", goal: "Goal" },
      constraints: [
        {
          id: "con-1",
          description: "Constraint",
          type: "mandatory",
          verificationStatus: "verified"
        }
      ],
      decisions: [],
      rejectedApproaches: [],
      artifacts: [],
      blockers: [],
      nextSteps: [],
      sourceReferences: []
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.some((e) => e.path === "constraints.0.type")).toBe(true);
    }
  });

  it("rejects invalid decision status and confirmed+unverified contradiction", () => {
    const invalidStatus = safeParseContextCapsuleV1({
      version: CONTEXT_CAPSULE_V1_VERSION,
      project: { name: "CC", goal: "Goal" },
      constraints: [],
      decisions: [
        {
          id: "dec-1",
          description: "Decision",
          status: "approved",
          verificationStatus: "user_confirmed",
          provenance: [validRef]
        }
      ],
      rejectedApproaches: [],
      artifacts: [],
      blockers: [],
      nextSteps: [],
      sourceReferences: []
    });
    expect(invalidStatus.success).toBe(false);

    const contradictory = safeParseContextCapsuleV1({
      version: CONTEXT_CAPSULE_V1_VERSION,
      project: { name: "CC", goal: "Goal" },
      constraints: [],
      decisions: [
        {
          id: "dec-1",
          description: "Assistant proposal treated as confirmed",
          status: "confirmed",
          verificationStatus: "unverified",
          provenance: [validRef]
        }
      ],
      rejectedApproaches: [],
      artifacts: [],
      blockers: [],
      nextSteps: [],
      sourceReferences: []
    });
    expect(contradictory.success).toBe(false);
    if (!contradictory.success) {
      expect(contradictory.errors.some((e) => e.path === "decisions.0.verificationStatus")).toBe(
        true
      );
    }
  });

  it("rejects invalid verification status", () => {
    const result = safeParseContextCapsuleV1({
      version: CONTEXT_CAPSULE_V1_VERSION,
      project: { name: "CC", goal: "Goal" },
      constraints: [
        {
          id: "con-1",
          description: "Constraint",
          type: "hard",
          verificationStatus: "guessed"
        }
      ],
      decisions: [],
      rejectedApproaches: [],
      artifacts: [],
      blockers: [],
      nextSteps: [],
      sourceReferences: []
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.some((e) => e.path === "constraints.0.verificationStatus")).toBe(true);
    }
  });

  it("rejects missing rejection reason", () => {
    const result = safeParseContextCapsuleV1({
      version: CONTEXT_CAPSULE_V1_VERSION,
      project: { name: "CC", goal: "Goal" },
      constraints: [],
      decisions: [],
      rejectedApproaches: [
        {
          id: "rej-1",
          description: "Old approach",
          provenance: [validRef]
        }
      ],
      artifacts: [],
      blockers: [],
      nextSteps: [],
      sourceReferences: []
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.some((e) => e.path === "rejectedApproaches.0.reason")).toBe(true);
    }
  });

  it("rejects invalid artifact hash format", () => {
    const result = safeParseContextCapsuleV1({
      version: CONTEXT_CAPSULE_V1_VERSION,
      project: { name: "CC", goal: "Goal" },
      constraints: [],
      decisions: [],
      rejectedApproaches: [],
      artifacts: [
        {
          id: "art-1",
          filename: "index.ts",
          contentHash: "not-a-sha256",
          revision: 1,
          provenance: [validRef]
        }
      ],
      blockers: [],
      nextSteps: [],
      sourceReferences: []
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.some((e) => e.path === "artifacts.0.contentHash")).toBe(true);
    }
  });

  it("rejects unsupported capsule version", () => {
    expect(() =>
      parseContextCapsuleV1({
        version: "2.0.0",
        project: { name: "CC", goal: "Goal" },
        constraints: [],
        decisions: [],
        rejectedApproaches: [],
        artifacts: [],
        blockers: [],
        nextSteps: [],
        sourceReferences: []
      })
    ).toThrow(SchemaValidationError);
  });

  it("rejects invalid next-step status", () => {
    const result = safeParseContextCapsuleV1({
      version: CONTEXT_CAPSULE_V1_VERSION,
      project: { name: "CC", goal: "Goal" },
      constraints: [],
      decisions: [],
      rejectedApproaches: [],
      artifacts: [],
      blockers: [],
      nextSteps: [
        {
          id: "step-1",
          description: "Next",
          status: "archived"
        }
      ],
      sourceReferences: []
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.some((e) => e.path === "nextSteps.0.status")).toBe(true);
    }
  });
});
