import type { ArtifactReference, ArtifactStatus, ProvenanceReference } from "../schema/index.js";

/**
 * Source kind of an extracted code occurrence.
 */
export type CodeOccurrenceSourceKind = "fenced_text" | "code_block";

/**
 * Artifact identity classification.
 * - `resolved_path`: Unambiguous normalized file path.
 * - `ambiguous_basename`: Bare filename that collides with other paths or cannot be uniquely anchored.
 * - `unnamed`: Code block without an extractable filename.
 */
export type ArtifactIdentityKind = "resolved_path" | "ambiguous_basename" | "unnamed";

/**
 * Deterministic artifact identity independent of content hash.
 */
export interface ArtifactIdentity {
  readonly kind: ArtifactIdentityKind;
  readonly key: string;
  readonly normalizedFilename?: string;
  readonly ambiguityReason?: string;
}

/**
 * Structured diagnostic codes emitted for malformed, unclosed, or empty code fences
 * or invalid filename hints during extraction.
 */
export type ArtifactDiagnosticCode =
  "unclosed_fence" | "empty_code_block" | "invalid_filename_hint";

/**
 * Structured diagnostic emitted during artifact extraction.
 * Malformed inputs are never silently discarded.
 */
export interface ArtifactExtractionDiagnostic {
  readonly code: ArtifactDiagnosticCode;
  readonly message: string;
  readonly provenance: ProvenanceReference;
  readonly contentBlockIndex: number;
  readonly line?: number;
  readonly infoString?: string;
}

/**
 * Single code block occurrence extracted deterministically from a normalized conversation.
 */
export interface ExtractedCodeBlock {
  readonly occurrenceId: string;
  readonly conversationId: string;
  readonly messageId: string;
  readonly sourceIndex: number;
  readonly normalizedIndex: number;
  readonly contentBlockIndex: number;
  readonly fenceIndex: number;
  readonly sourceKind: CodeOccurrenceSourceKind;
  readonly code: string;
  readonly contentHash: string;
  readonly language?: string;
  readonly infoString?: string;
  readonly rawFilename?: string;
  readonly normalizedFilename?: string;
  readonly identity: ArtifactIdentity;
  readonly provenance: ProvenanceReference;
}

/**
 * Exact-content deduplication group keyed by SHA-256 content hash.
 * Independent of artifact identity: identical content across different files
 * is grouped here while preserving all source occurrences and provenance.
 */
export interface DeduplicatedContentGroup {
  readonly contentHash: string;
  readonly code: string;
  readonly occurrenceCount: number;
  readonly filenames: readonly string[];
  readonly languages: readonly string[];
  readonly occurrences: readonly ExtractedCodeBlock[];
  readonly provenance: readonly ProvenanceReference[];
}

/**
 * Revision node for a tracked artifact.
 *
 * Ordering note: Revision numbers and `supersedes`/`supersededBy` links are
 * deterministically inferred from conversation occurrence order, which is not
 * proof of real-world chronology. The latest revision is always marked
 * `"unverified"` (never blindly `"active"`).
 */
export interface ArtifactRevision {
  readonly id: string;
  readonly identity: ArtifactIdentity;
  readonly filename?: string;
  readonly language?: string;
  readonly contentHash: string;
  readonly code: string;
  readonly revision: number;
  readonly status: ArtifactStatus;
  readonly supersedes?: string;
  readonly supersededBy?: string;
  readonly orderingBasis: "conversation_occurrence_order";
  readonly provenance: readonly ProvenanceReference[];
  readonly occurrences: readonly ExtractedCodeBlock[];
}

/**
 * Explicitly surfaced group of artifacts whose identity could not be resolved unambiguously.
 */
export interface AmbiguousIdentityGroup {
  readonly identityKey: string;
  readonly kind: Exclude<ArtifactIdentityKind, "resolved_path">;
  readonly reason: string;
  readonly filename?: string;
  readonly occurrenceIds: readonly string[];
  readonly provenance: readonly ProvenanceReference[];
}

/**
 * Complete deterministic artifact extraction, deduplication, and revision-tracking result.
 */
export interface ArtifactExtractionResult {
  readonly conversationId: string;
  readonly extractedBlocks: readonly ExtractedCodeBlock[];
  readonly deduplicatedContents: readonly DeduplicatedContentGroup[];
  readonly revisions: readonly ArtifactRevision[];
  readonly ambiguousIdentities: readonly AmbiguousIdentityGroup[];
  readonly diagnostics: readonly ArtifactExtractionDiagnostic[];
}

/**
 * Optional configuration for artifact extraction.
 */
export interface ExtractArtifactsOptions {
  /**
   * Custom SHA-256 content hashing function for runtime portability.
   * Defaults to Node's built-in `node:crypto` SHA-256 implementation.
   */
  readonly hashContent?: (code: string) => string;
}

export type { ArtifactReference, ArtifactStatus, ProvenanceReference };
