import type {
  ConversationSource,
  MessageRole,
  RawConversation,
  RAW_CONVERSATION_SCHEMA_VERSION
} from "../schema/index.js";

/**
 * Normalized plain text content block.
 */
export interface NormalizedTextContentBlock {
  readonly type: "text";
  readonly text: string;
}

/**
 * Normalized code content block.
 * Preserves indentation and trailing code content; only line endings are normalized.
 */
export interface NormalizedCodeContentBlock {
  readonly type: "code";
  readonly code: string;
  readonly language?: string;
  readonly filename?: string;
}

/**
 * Normalized external image reference block.
 */
export interface NormalizedImageReferenceBlock {
  readonly type: "image_ref";
  readonly uri: string;
  readonly mimeType?: string;
  readonly altText?: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

/**
 * Normalized external attachment reference block.
 */
export interface NormalizedAttachmentReferenceBlock {
  readonly type: "attachment_ref";
  readonly uri: string;
  readonly filename?: string;
  readonly mimeType?: string;
  readonly sizeBytes?: number;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

/**
 * Discriminated union of normalized content blocks.
 */
export type NormalizedContentBlock =
  | NormalizedTextContentBlock
  | NormalizedCodeContentBlock
  | NormalizedImageReferenceBlock
  | NormalizedAttachmentReferenceBlock;

/**
 * Normalized conversation origin metadata.
 */
export interface NormalizedConversationSource {
  readonly provider?: string;
  readonly exportFormat?: string;
  readonly capturedAt?: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

/**
 * Single deterministically normalized message.
 * Preserves `id` and `sourceIndex` for provenance while assigning contiguous `normalizedIndex`.
 */
export interface NormalizedMessage {
  readonly id: string;
  readonly sourceIndex: number;
  readonly normalizedIndex: number;
  readonly role: MessageRole;
  readonly content: readonly NormalizedContentBlock[];
  readonly timestamp?: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

/**
 * Deterministically normalized conversation ready for artifact and semantic processing.
 */
export interface NormalizedConversation {
  readonly schemaVersion: typeof RAW_CONVERSATION_SCHEMA_VERSION;
  readonly id: string;
  readonly title?: string;
  readonly source?: NormalizedConversationSource;
  readonly messages: readonly NormalizedMessage[];
}

export type { ConversationSource, RawConversation };
