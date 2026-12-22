/**
 * Schema definitions and versioned runtime validators (Zod).
 */
export const SCHEMA_VERSION = "1.0.0" as const;

export {
  IsoTimestampSchema,
  MetadataSchema,
  NonEmptyStringSchema,
  SchemaValidationError,
  Sha256HashSchema,
  StableIdSchema,
  VerificationStatusSchema,
  formatZodIssues,
  type SchemaParseResult,
  type ValidationIssue
} from "./common.schema.js";

export { ProvenanceReferenceSchema } from "./provenance.schema.js";

export {
  AttachmentReferenceBlockSchema,
  CodeContentBlockSchema,
  ContentBlockSchema,
  ConversationMessageSchema,
  ConversationSourceSchema,
  ImageReferenceBlockSchema,
  MessageRoleSchema,
  RAW_CONVERSATION_SCHEMA_VERSION,
  RawConversationSchema,
  TextContentBlockSchema,
  parseRawConversation,
  safeParseRawConversation,
  type RawConversation
} from "./conversation.schema.js";

export {
  ArtifactReferenceSchema,
  ArtifactStatusSchema,
  BlockerItemSchema,
  BlockerStatusSchema,
  CONTEXT_CAPSULE_V1_VERSION,
  ConstraintItemSchema,
  ConstraintTypeSchema,
  ContextCapsuleV1Schema,
  DecisionItemSchema,
  DecisionStatusSchema,
  NextStepItemSchema,
  NextStepStatusSchema,
  ProjectInfoSchema,
  RejectedApproachItemSchema,
  SUPPORTED_CAPSULE_VERSIONS,
  parseContextCapsuleV1,
  safeParseContextCapsuleV1,
  type CapsuleMigrator,
  type ContextCapsuleV1
} from "./capsule.schema.js";

export type {
  ArtifactReference,
  ArtifactStatus,
  AttachmentReferenceBlock,
  BlockerItem,
  BlockerStatus,
  CodeContentBlock,
  ConstraintItem,
  ConstraintType,
  ContentBlock,
  ConversationMessage,
  ConversationSource,
  DecisionItem,
  DecisionStatus,
  ImageReferenceBlock,
  MessageRole,
  NextStepItem,
  NextStepStatus,
  ProjectInfo,
  ProvenanceReference,
  RejectedApproachItem,
  TextContentBlock,
  VerificationStatus
} from "./types.js";
