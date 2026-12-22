import type { ExtractedCodeOccurrenceDraft } from "./extractor.js";
import { getPathBasename, hasDirectorySegment } from "./filename.js";
import type { ArtifactIdentity, ExtractedCodeBlock } from "./types.js";

/**
 * Resolves deterministic artifact identities for extracted code occurrences.
 *
 * Design invariants:
 * - Artifact identity is independent of content hash (`contentHash`).
 * - Full normalized paths with different directories (e.g. `src/a.ts` vs `lib/a.ts`)
 *   always receive distinct `resolved_path` identities.
 * - Bare basenames that collide with directory-qualified paths in the same conversation
 *   are marked `ambiguous_basename` rather than guessing which path they belong to.
 * - Unnamed code blocks are marked `unnamed` with per-occurrence keys so they are never
 *   falsely linked as revisions of the same artifact.
 */
export function resolveArtifactIdentities(
  drafts: readonly ExtractedCodeOccurrenceDraft[]
): readonly ExtractedCodeBlock[] {
  const basenameToFullPaths = new Map<string, Set<string>>();

  for (const draft of drafts) {
    const filename = draft.normalizedFilename;
    if (filename !== undefined && hasDirectorySegment(filename)) {
      const basename = getPathBasename(filename);
      let paths = basenameToFullPaths.get(basename);
      if (!paths) {
        paths = new Set<string>();
        basenameToFullPaths.set(basename, paths);
      }
      paths.add(filename);
    }
  }

  return drafts.map((draft) => {
    const identity = resolveSingleIdentity(draft, basenameToFullPaths);
    return {
      ...draft,
      identity
    };
  });
}

function resolveSingleIdentity(
  draft: ExtractedCodeOccurrenceDraft,
  basenameToFullPaths: ReadonlyMap<string, ReadonlySet<string>>
): ArtifactIdentity {
  const filename = draft.normalizedFilename;

  if (filename === undefined) {
    return {
      kind: "unnamed",
      key: `unnamed:${draft.occurrenceId}`,
      ambiguityReason: "Code block has no extractable filename; kept as an ungrouped occurrence."
    };
  }

  if (hasDirectorySegment(filename)) {
    return {
      kind: "resolved_path",
      key: `path:${filename}`,
      normalizedFilename: filename
    };
  }

  const collidingPaths = basenameToFullPaths.get(filename);
  if (collidingPaths && collidingPaths.size > 0) {
    const sortedPaths = Array.from(collidingPaths).sort().join(", ");
    return {
      kind: "ambiguous_basename",
      key: `ambiguous:${filename}:${draft.occurrenceId}`,
      normalizedFilename: filename,
      ambiguityReason: `Bare filename "${filename}" is ambiguous because directory-qualified path(s) exist: ${sortedPaths}.`
    };
  }

  return {
    kind: "resolved_path",
    key: `path:${filename}`,
    normalizedFilename: filename
  };
}
