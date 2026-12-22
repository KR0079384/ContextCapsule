import { z } from "zod";
import {
  formatZodIssues,
  NonEmptyStringSchema,
  SchemaValidationError,
  Sha256HashSchema,
  StableIdSchema,
  VerificationStatusSchema,
  type SchemaParseResult
} from "./common.schema.js";
import { ProvenanceReferenceSchema } from "./provenance.schema.js";

/**
 * Current ContextCapsuleV1 schema version.
 */
export const CONTEXT_CAPSULE_V1_VERSION = "1.0.0" as const;

/**
 * Supported ContextCapsule schema versions.
 */
export const SUPPORTED_CAPSULE_VERSIONS = [CONTEXT_CAPSULE_V1_VERSION] as const;

/**
 * Extension point for future capsule schema migrations (e.g. v1 -> v2).
 */
export interface CapsuleMigrator<TFrom = unknown, TTo = unknown> {
  readonly fromVersion: string;
  readonly toVersion: string;
  migrate(input: TFrom): TTo;
}

/**
 * Project goal and context metadata.
 */
export const ProjectInfoSchema = z
  .object({
    name: NonEmptyStringSchema,
    goal: NonEmptyStringSchema,
    description: NonEmptyStringSchema.optional()
  })
  .strict();

/**
 * Constraint severity classification.
 */
export const ConstraintTypeSchema = z.enum(["hard", "soft"]);

/**
 * Project constraint with verification status and optional provenance.
 */
export const ConstraintItemSchema = z
  .object({
    id: StableIdSchema,
    description: NonEmptyStringSchema,
    type: ConstraintTypeSchema,
    verificationStatus: VerificationStatusSchema,
    provenance: z.array(ProvenanceReferenceSchema).optional()
  })
  .strict();

/**
 * Decision lifecycle status.
 * Assistant proposals must remain `proposed` until confirmed or rejected.
 */
export const DecisionStatusSchema = z.enum(["proposed", "confirmed", "rejected"]);

/**
 * Architectural or implementation decision with verification status and provenance.
 * Confirmed decisions cannot be marked `unverified`.
 */
export const DecisionItemSchema = z
  .object({
    id: StableIdSchema,
    description: NonEmptyStringSchema,
    status: DecisionStatusSchema,
    rationale: NonEmptyStringSchema.optional(),
    verificationStatus: VerificationStatusSchema,
    provenance: z
      .array(ProvenanceReferenceSchema)
      .min(1, "Decision must include at least one provenance reference")
  })
  .strict()
  .superRefine((decision, ctx) => {
    if (decision.status === "confirmed" && decision.verificationStatus === "unverified") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["verificationStatus"],
        message: "A confirmed decision cannot have verificationStatus 'unverified'"
      });
    }
  });

/**
 * Rejected approach retaining rejection context and provenance.
 */
export const RejectedApproachItemSchema = z
  .object({
    id: StableIdSchema,
    description: NonEmptyStringSchema,
    reason: NonEmptyStringSchema,
    alternative: NonEmptyStringSchema.optional(),
    provenance: z
      .array(ProvenanceReferenceSchema)
      .min(1, "Rejected approach must include at least one provenance reference")
  })
  .strict();

/**
 * Artifact lifecycle status. Defaults to `unverified` so later blocks are not blindly treated as active.
 */
export const ArtifactStatusSchema = z.enum(["active", "superseded", "unverified"]);

/**
 * Code or file artifact reference with revision, superseded links, and provenance.
 */
export const ArtifactReferenceSchema = z
  .object({
    id: StableIdSchema,
    filename: NonEmptyStringSchema.optional(),
    language: NonEmptyStringSchema.optional(),
    contentHash: Sha256HashSchema.optional(),
    status: ArtifactStatusSchema.default("unverified"),
    revision: z.number().int().positive(),
    supersedes: StableIdSchema.optional(),
    supersededBy: StableIdSchema.optional(),
    provenance: z
      .array(ProvenanceReferenceSchema)
      .min(1, "Artifact reference must include at least one provenance reference")
  })
  .strict();

/**
 * Blocker resolution status.
 */
export const BlockerStatusSchema = z.enum(["open", "resolved", "mitigated"]);

/**
 * Open or tracked blocker with optional provenance.
 */
export const BlockerItemSchema = z
  .object({
    id: StableIdSchema,
    description: NonEmptyStringSchema,
    status: BlockerStatusSchema,
    provenance: z.array(ProvenanceReferenceSchema).optional()
  })
  .strict();

/**
 * Next step execution status.
 */
export const NextStepStatusSchema = z.enum(["pending", "in_progress", "blocked", "completed"]);

/**
 * Structured next step item.
 */
export const NextStepItemSchema = z
  .object({
    id: StableIdSchema,
    description: NonEmptyStringSchema,
    status: NextStepStatusSchema.optional()
  })
  .strict();

/**
 * ContextCapsuleV1 output contract.
 */
export const ContextCapsuleV1Schema = z
  .object({
    version: z.string().refine((version) => version === CONTEXT_CAPSULE_V1_VERSION, {
      message: `Unsupported ContextCapsule version; expected "${CONTEXT_CAPSULE_V1_VERSION}"`
    }),
    project: ProjectInfoSchema,
    constraints: z.array(ConstraintItemSchema),
    decisions: z.array(DecisionItemSchema),
    rejectedApproaches: z.array(RejectedApproachItemSchema),
    artifacts: z.array(ArtifactReferenceSchema),
    blockers: z.array(BlockerItemSchema),
    nextSteps: z.array(NextStepItemSchema),
    sourceReferences: z.array(ProvenanceReferenceSchema)
  })
  .strict();

export type ContextCapsuleV1 = z.infer<typeof ContextCapsuleV1Schema>;

/**
 * Safely validates unknown input as a ContextCapsuleV1 without throwing.
 */
export function safeParseContextCapsuleV1(input: unknown): SchemaParseResult<ContextCapsuleV1> {
  const result = ContextCapsuleV1Schema.safeParse(input);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return { success: false, errors: formatZodIssues(result.error) };
}

/**
 * Validates unknown input as a ContextCapsuleV1 or throws SchemaValidationError.
 */
export function parseContextCapsuleV1(input: unknown): ContextCapsuleV1 {
  const result = safeParseContextCapsuleV1(input);
  if (!result.success) {
    throw new SchemaValidationError("ContextCapsuleV1", result.errors);
  }
  return result.data;
}
