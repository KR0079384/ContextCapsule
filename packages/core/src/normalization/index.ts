/**
 * Deterministic message and conversation normalization utilities.
 */

export {
  AdapterParseError,
  rawConversationJsonAdapter,
  type AdapterAdaptResult,
  type ConversationInputAdapter,
  type IngestionStage
} from "./adapter.js";

export { ingestConversation, safeIngestConversation, type IngestionResult } from "./ingest.js";

export {
  cloneMetadata,
  normalizeCodeContent,
  normalizeConversation,
  normalizeLineEndings,
  normalizeMessage,
  normalizeTextContent,
  normalizeTimestamp
} from "./normalize.js";

export type {
  NormalizedAttachmentReferenceBlock,
  NormalizedCodeContentBlock,
  NormalizedContentBlock,
  NormalizedConversation,
  NormalizedConversationSource,
  NormalizedImageReferenceBlock,
  NormalizedMessage,
  NormalizedTextContentBlock
} from "./types.js";
