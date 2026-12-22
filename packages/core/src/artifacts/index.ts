/**
 * Deterministic code artifact extraction, SHA-256 hashing, deduplication, and revision tracking.
 */

import type { NormalizedConversation } from "../normalization/index.js";
import { deduplicateByContent } from "./deduplicator.js";
import { extractCodeOccurrences } from "./extractor.js";
import { computeContentHash } from "./hasher.js";
import { resolveArtifactIdentities } from "./identity.js";
import { buildArtifactRevisions } from "./revisions.js";
import type { ArtifactExtractionResult, ExtractArtifactsOptions } from "./types.js";

/**
 * Deterministically extracts code artifacts, computes content hashes, deduplicates
 * identical content, and links inferred revisions from a `NormalizedConversation`.
 *
 * Ordering note: Revision ordering is inferred from conversation occurrence order and
 * does not prove real-world chronology. The latest revision is always marked `"unverified"`
 * rather than `"active"`.
 */
export function extractArtifacts(
  conversation: NormalizedConversation,
  options: ExtractArtifactsOptions = {}
): ArtifactExtractionResult {
  const hashContent = options.hashContent ?? computeContentHash;
  const { occurrences, diagnostics } = extractCodeOccurrences(conversation, hashContent);
  const extractedBlocks = resolveArtifactIdentities(occurrences);
  const deduplicatedContents = deduplicateByContent(extractedBlocks);
  const { revisions, ambiguousIdentities } = buildArtifactRevisions(extractedBlocks);

  return {
    conversationId: conversation.id,
    extractedBlocks,
    deduplicatedContents,
    revisions,
    ambiguousIdentities,
    diagnostics
  };
}

export { deduplicateByContent } from "./deduplicator.js";
export {
  extractCodeOccurrences,
  parseFencedCodeBlocks,
  type ExtractedCodeOccurrenceDraft,
  type ExtractCodeOccurrencesResult,
  type FencedBlockParseDiagnostic,
  type ParseFencedCodeBlocksResult,
  type ParsedFencedBlock
} from "./extractor.js";
export {
  detectLanguage,
  extractFilenameFromInfoString,
  extractFilenameFromLeadingComment,
  getPathBasename,
  hasDirectorySegment,
  normalizeArtifactPath,
  type InfoStringMetadata
} from "./filename.js";
export { computeContentHash, type ContentHasher } from "./hasher.js";
export { resolveArtifactIdentities } from "./identity.js";
export {
  buildArtifactRevisions,
  toCapsuleArtifactReferences,
  type BuildArtifactRevisionsResult
} from "./revisions.js";
export type {
  AmbiguousIdentityGroup,
  ArtifactDiagnosticCode,
  ArtifactExtractionDiagnostic,
  ArtifactExtractionResult,
  ArtifactIdentity,
  ArtifactIdentityKind,
  ArtifactRevision,
  CodeOccurrenceSourceKind,
  DeduplicatedContentGroup,
  ExtractArtifactsOptions,
  ExtractedCodeBlock
} from "./types.js";
