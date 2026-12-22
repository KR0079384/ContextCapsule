import type { z } from "zod";
import type { VerificationStatusSchema } from "./common.schema.js";
import type { ProvenanceReferenceSchema } from "./provenance.schema.js";
import type {
  AttachmentReferenceBlockSchema,
  CodeContentBlockSchema,
  ContentBlockSchema,
  ConversationMessageSchema,
  ConversationSourceSchema,
  ImageReferenceBlockSchema,
  MessageRoleSchema,
  TextContentBlockSchema
} from "./conversation.schema.js";
import type {
  ArtifactReferenceSchema,
  ArtifactStatusSchema,
  BlockerItemSchema,
  BlockerStatusSchema,
  ConstraintItemSchema,
  ConstraintTypeSchema,
  DecisionItemSchema,
  DecisionStatusSchema,
  NextStepItemSchema,
  NextStepStatusSchema,
  ProjectInfoSchema,
  RejectedApproachItemSchema
} from "./capsule.schema.js";

export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;
export type ProvenanceReference = z.infer<typeof ProvenanceReferenceSchema>;

export type MessageRole = z.infer<typeof MessageRoleSchema>;
export type TextContentBlock = z.infer<typeof TextContentBlockSchema>;
export type CodeContentBlock = z.infer<typeof CodeContentBlockSchema>;
export type ImageReferenceBlock = z.infer<typeof ImageReferenceBlockSchema>;
export type AttachmentReferenceBlock = z.infer<typeof AttachmentReferenceBlockSchema>;
export type ContentBlock = z.infer<typeof ContentBlockSchema>;
export type ConversationSource = z.infer<typeof ConversationSourceSchema>;
export type ConversationMessage = z.infer<typeof ConversationMessageSchema>;

export type ProjectInfo = z.infer<typeof ProjectInfoSchema>;
export type ConstraintType = z.infer<typeof ConstraintTypeSchema>;
export type ConstraintItem = z.infer<typeof ConstraintItemSchema>;
export type DecisionStatus = z.infer<typeof DecisionStatusSchema>;
export type DecisionItem = z.infer<typeof DecisionItemSchema>;
export type RejectedApproachItem = z.infer<typeof RejectedApproachItemSchema>;
export type ArtifactStatus = z.infer<typeof ArtifactStatusSchema>;
export type ArtifactReference = z.infer<typeof ArtifactReferenceSchema>;
export type BlockerStatus = z.infer<typeof BlockerStatusSchema>;
export type BlockerItem = z.infer<typeof BlockerItemSchema>;
export type NextStepStatus = z.infer<typeof NextStepStatusSchema>;
export type NextStepItem = z.infer<typeof NextStepItemSchema>;
