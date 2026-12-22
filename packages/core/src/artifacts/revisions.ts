import type { ArtifactReference, ProvenanceReference } from "../schema/index.js";
import type { AmbiguousIdentityGroup, ArtifactRevision, ExtractedCodeBlock } from "./types.js";

export interface BuildArtifactRevisionsResult {
  readonly revisions: readonly ArtifactRevision[];
  readonly ambiguousIdentities: readonly AmbiguousIdentityGroup[];
}

/**
 * Builds deterministic revision chains grouped by artifact identity.
 *
 * Ordering policy:
 * - Revision order is deterministically inferred from conversation occurrence order;
 *   this is an inferred ordering and not proof of real-world chronology.
 * - Consecutive identical content within the same `resolved_path` artifact is collapsed
 *   into a single revision while preserving all provenance references.
 * - Earlier revisions in a `resolved_path` chain are marked `"superseded"`.
 * - The latest revision is ALWAYS marked `"unverified"` (never blindly `"active"`).
 * - `ambiguous_basename` and `unnamed` occurrences are never linked into multi-revision chains.
 */
export function buildArtifactRevisions(
  blocks: readonly ExtractedCodeBlock[]
): BuildArtifactRevisionsResult {
  const groupsByIdentity = new Map<string, ExtractedCodeBlock[]>();

  for (const block of blocks) {
    let group = groupsByIdentity.get(block.identity.key);
    if (!group) {
      group = [];
      groupsByIdentity.set(block.identity.key, group);
    }
    group.push(block);
  }

  const revisions: ArtifactRevision[] = [];
  const ambiguousIdentities: AmbiguousIdentityGroup[] = [];
  let groupCounter = 0;

  for (const [identityKey, groupBlocks] of groupsByIdentity) {
    groupCounter += 1;
    const first = groupBlocks[0];
    if (!first) {
      continue;
    }

    if (first.identity.kind !== "resolved_path") {
      const id = `art-${groupCounter}-rev-1`;
      const provenance = groupBlocks.map((item) => item.provenance);

      revisions.push({
        id,
        identity: first.identity,
        ...(first.normalizedFilename !== undefined ? { filename: first.normalizedFilename } : {}),
        ...(first.language !== undefined ? { language: first.language } : {}),
        contentHash: first.contentHash,
        code: first.code,
        revision: 1,
        status: "unverified",
        orderingBasis: "conversation_occurrence_order",
        provenance,
        occurrences: groupBlocks
      });

      ambiguousIdentities.push({
        identityKey,
        kind: first.identity.kind,
        reason: first.identity.ambiguityReason ?? "Ambiguous artifact identity.",
        ...(first.normalizedFilename !== undefined ? { filename: first.normalizedFilename } : {}),
        occurrenceIds: groupBlocks.map((item) => item.occurrenceId),
        provenance
      });
      continue;
    }

    // Collapse consecutive identical content hashes within the same resolved_path artifact
    // while preserving all provenance references.
    const collapsedRuns: Array<{
      contentHash: string;
      code: string;
      language?: string;
      filename?: string;
      occurrences: ExtractedCodeBlock[];
      provenance: ProvenanceReference[];
    }> = [];

    for (const block of groupBlocks) {
      const prevRun = collapsedRuns[collapsedRuns.length - 1];
      if (prevRun && prevRun.contentHash === block.contentHash) {
        prevRun.occurrences.push(block);
        prevRun.provenance.push(block.provenance);
        if (prevRun.language === undefined && block.language !== undefined) {
          prevRun.language = block.language;
        }
      } else {
        collapsedRuns.push({
          contentHash: block.contentHash,
          code: block.code,
          ...(block.language !== undefined ? { language: block.language } : {}),
          ...(block.normalizedFilename !== undefined ? { filename: block.normalizedFilename } : {}),
          occurrences: [block],
          provenance: [block.provenance]
        });
      }
    }

    const totalRevisions = collapsedRuns.length;
    for (let i = 0; i < totalRevisions; i++) {
      const run = collapsedRuns[i];
      if (!run) {
        continue;
      }

      const revisionNumber = i + 1;
      const id = `art-${groupCounter}-rev-${revisionNumber}`;
      const supersedes = i > 0 ? `art-${groupCounter}-rev-${i}` : undefined;
      const supersededBy = i < totalRevisions - 1 ? `art-${groupCounter}-rev-${i + 2}` : undefined;
      const status = i < totalRevisions - 1 ? "superseded" : "unverified";

      revisions.push({
        id,
        identity: first.identity,
        ...(run.filename !== undefined ? { filename: run.filename } : {}),
        ...(run.language !== undefined ? { language: run.language } : {}),
        contentHash: run.contentHash,
        code: run.code,
        revision: revisionNumber,
        status,
        ...(supersedes !== undefined ? { supersedes } : {}),
        ...(supersededBy !== undefined ? { supersededBy } : {}),
        orderingBasis: "conversation_occurrence_order",
        provenance: run.provenance,
        occurrences: run.occurrences
      });
    }
  }

  return { revisions, ambiguousIdentities };
}

/**
 * Converts `ArtifactRevision` records into `ContextCapsuleV1`-compatible `ArtifactReference` objects.
 */
export function toCapsuleArtifactReferences(
  revisions: readonly ArtifactRevision[]
): ArtifactReference[] {
  return revisions.map((rev) => ({
    id: rev.id,
    ...(rev.filename !== undefined ? { filename: rev.filename } : {}),
    ...(rev.language !== undefined ? { language: rev.language } : {}),
    contentHash: rev.contentHash,
    status: rev.status,
    revision: rev.revision,
    ...(rev.supersedes !== undefined ? { supersedes: rev.supersedes } : {}),
    ...(rev.supersededBy !== undefined ? { supersededBy: rev.supersededBy } : {}),
    provenance: [...rev.provenance]
  }));
}
