import type { ProvenanceReference } from "../schema/index.js";
import type { DeduplicatedContentGroup, ExtractedCodeBlock } from "./types.js";

/**
 * Deduplicates extracted code blocks by their SHA-256 `contentHash` while preserving
 * all source occurrences and provenance references.
 *
 * Content deduplication is strictly independent of artifact identity: identical content
 * appearing in different files shares a `DeduplicatedContentGroup` without merging their
 * artifact revision histories.
 */
export function deduplicateByContent(
  blocks: readonly ExtractedCodeBlock[]
): readonly DeduplicatedContentGroup[] {
  const groupsByHash = new Map<
    string,
    {
      code: string;
      filenames: Set<string>;
      languages: Set<string>;
      occurrences: ExtractedCodeBlock[];
      provenance: ProvenanceReference[];
    }
  >();

  for (const block of blocks) {
    let group = groupsByHash.get(block.contentHash);
    if (!group) {
      group = {
        code: block.code,
        filenames: new Set<string>(),
        languages: new Set<string>(),
        occurrences: [],
        provenance: []
      };
      groupsByHash.set(block.contentHash, group);
    }

    if (block.normalizedFilename !== undefined) {
      group.filenames.add(block.normalizedFilename);
    }
    if (block.language !== undefined) {
      group.languages.add(block.language);
    }

    group.occurrences.push(block);
    group.provenance.push(block.provenance);
  }

  const result: DeduplicatedContentGroup[] = [];
  for (const [contentHash, group] of groupsByHash) {
    result.push({
      contentHash,
      code: group.code,
      occurrenceCount: group.occurrences.length,
      filenames: Array.from(group.filenames),
      languages: Array.from(group.languages),
      occurrences: group.occurrences,
      provenance: group.provenance
    });
  }

  return result;
}
