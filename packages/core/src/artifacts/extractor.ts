import type { NormalizedConversation } from "../normalization/index.js";
import type { ProvenanceReference } from "../schema/index.js";
import {
  detectLanguage,
  extractFilenameFromInfoString,
  extractFilenameFromLeadingComment,
  normalizeArtifactPath
} from "./filename.js";
import type { ContentHasher } from "./hasher.js";
import type { ArtifactExtractionDiagnostic, CodeOccurrenceSourceKind } from "./types.js";

/**
 * Intermediate extracted code occurrence prior to conversation-wide identity resolution.
 */
export interface ExtractedCodeOccurrenceDraft {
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
  readonly provenance: ProvenanceReference;
}

export interface ParsedFencedBlock {
  readonly code: string;
  readonly infoString?: string;
  readonly startLine: number;
}

export interface FencedBlockParseDiagnostic {
  readonly code: "unclosed_fence" | "empty_code_block";
  readonly message: string;
  readonly line: number;
  readonly infoString?: string;
}

export interface ParseFencedCodeBlocksResult {
  readonly blocks: readonly ParsedFencedBlock[];
  readonly diagnostics: readonly FencedBlockParseDiagnostic[];
}

const OPENING_FENCE_REGEX = /^ {0,3}(`{3,}|~{3,})(.*)$/;

/**
 * Deterministically parses Markdown fenced code blocks (` ``` ` and `~~~`) from text.
 * Emits structured diagnostics for unclosed fences and empty fenced blocks rather than
 * silently discarding them.
 */
export function parseFencedCodeBlocks(text: string): ParseFencedCodeBlocksResult {
  const normalized = text.replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  const blocks: ParsedFencedBlock[] = [];
  const diagnostics: FencedBlockParseDiagnostic[] = [];

  let activeFence:
    | {
        char: "`" | "~";
        length: number;
        infoString: string | undefined;
        startLine: number;
        contentLines: string[];
      }
    | undefined;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const lineNumber = i + 1;

    if (!activeFence) {
      const openMatch = OPENING_FENCE_REGEX.exec(line);
      if (!openMatch) {
        continue;
      }
      const fenceSeq = openMatch[1];
      const rawInfo = openMatch[2] ?? "";
      if (!fenceSeq) {
        continue;
      }
      const fenceChar = fenceSeq[0] as "`" | "~";

      // Per CommonMark, backtick fence info strings cannot contain backticks (inline code).
      if (fenceChar === "`" && rawInfo.includes("`")) {
        continue;
      }

      const trimmedInfo = rawInfo.trim();
      activeFence = {
        char: fenceChar,
        length: fenceSeq.length,
        infoString: trimmedInfo.length > 0 ? trimmedInfo : undefined,
        startLine: lineNumber,
        contentLines: []
      };
      continue;
    }

    const closingRegex = new RegExp(`^ {0,3}${activeFence.char}{${activeFence.length},}\\s*$`);
    if (closingRegex.test(line)) {
      const code = activeFence.contentLines.join("\n");
      if (code.trim().length === 0) {
        diagnostics.push({
          code: "empty_code_block",
          message: `Empty fenced code block at line ${activeFence.startLine}`,
          line: activeFence.startLine,
          ...(activeFence.infoString !== undefined ? { infoString: activeFence.infoString } : {})
        });
      } else {
        blocks.push({
          code,
          startLine: activeFence.startLine,
          ...(activeFence.infoString !== undefined ? { infoString: activeFence.infoString } : {})
        });
      }
      activeFence = undefined;
      continue;
    }

    activeFence.contentLines.push(line);
  }

  if (activeFence) {
    diagnostics.push({
      code: "unclosed_fence",
      message: `Unclosed fenced code block starting at line ${activeFence.startLine}`,
      line: activeFence.startLine,
      ...(activeFence.infoString !== undefined ? { infoString: activeFence.infoString } : {})
    });
  }

  return { blocks, diagnostics };
}

export interface ExtractCodeOccurrencesResult {
  readonly occurrences: readonly ExtractedCodeOccurrenceDraft[];
  readonly diagnostics: readonly ArtifactExtractionDiagnostic[];
}

/**
 * Extracts all code occurrences (from both fenced Markdown in `text` blocks and
 * explicit `code` blocks) in deterministic message, content-block, and fence order.
 */
export function extractCodeOccurrences(
  conversation: NormalizedConversation,
  hashContent: ContentHasher
): ExtractCodeOccurrencesResult {
  const occurrences: ExtractedCodeOccurrenceDraft[] = [];
  const diagnostics: ArtifactExtractionDiagnostic[] = [];

  for (const message of conversation.messages) {
    const provenance: ProvenanceReference = {
      conversationId: conversation.id,
      messageId: message.id,
      sourceIndex: message.sourceIndex
    };

    for (let blockIdx = 0; blockIdx < message.content.length; blockIdx++) {
      const block = message.content[blockIdx];
      if (!block) {
        continue;
      }

      if (block.type === "text") {
        const parsed = parseFencedCodeBlocks(block.text);

        for (const diag of parsed.diagnostics) {
          diagnostics.push({
            code: diag.code,
            message: diag.message,
            provenance,
            contentBlockIndex: blockIdx,
            line: diag.line,
            ...(diag.infoString !== undefined ? { infoString: diag.infoString } : {})
          });
        }

        for (let fenceIdx = 0; fenceIdx < parsed.blocks.length; fenceIdx++) {
          const fenced = parsed.blocks[fenceIdx];
          if (!fenced) {
            continue;
          }

          const infoMeta =
            fenced.infoString !== undefined ? extractFilenameFromInfoString(fenced.infoString) : {};
          const rawFilename =
            infoMeta.rawFilename ?? extractFilenameFromLeadingComment(fenced.code);
          let normalizedFilename: string | undefined;

          if (rawFilename !== undefined) {
            normalizedFilename = normalizeArtifactPath(rawFilename);
            if (normalizedFilename === undefined) {
              diagnostics.push({
                code: "invalid_filename_hint",
                message: `Unsafe or invalid filename hint "${rawFilename}" ignored`,
                provenance,
                contentBlockIndex: blockIdx,
                line: fenced.startLine,
                ...(fenced.infoString !== undefined ? { infoString: fenced.infoString } : {})
              });
            }
          }

          const language = detectLanguage(infoMeta.language, normalizedFilename);
          const contentHash = hashContent(fenced.code);

          occurrences.push({
            occurrenceId: `occ-${message.normalizedIndex}-${blockIdx}-${fenceIdx}`,
            conversationId: conversation.id,
            messageId: message.id,
            sourceIndex: message.sourceIndex,
            normalizedIndex: message.normalizedIndex,
            contentBlockIndex: blockIdx,
            fenceIndex: fenceIdx,
            sourceKind: "fenced_text",
            code: fenced.code,
            contentHash,
            ...(language !== undefined ? { language } : {}),
            ...(fenced.infoString !== undefined ? { infoString: fenced.infoString } : {}),
            ...(rawFilename !== undefined ? { rawFilename } : {}),
            ...(normalizedFilename !== undefined ? { normalizedFilename } : {}),
            provenance
          });
        }
      } else if (block.type === "code") {
        if (block.code.trim().length === 0) {
          diagnostics.push({
            code: "empty_code_block",
            message: `Empty code content block at content[${blockIdx}]`,
            provenance,
            contentBlockIndex: blockIdx
          });
          continue;
        }

        const rawFilename = block.filename ?? extractFilenameFromLeadingComment(block.code);
        let normalizedFilename: string | undefined;

        if (rawFilename !== undefined) {
          normalizedFilename = normalizeArtifactPath(rawFilename);
          if (normalizedFilename === undefined) {
            diagnostics.push({
              code: "invalid_filename_hint",
              message: `Unsafe or invalid filename hint "${rawFilename}" ignored`,
              provenance,
              contentBlockIndex: blockIdx
            });
          }
        }

        const language = detectLanguage(block.language, normalizedFilename);
        const contentHash = hashContent(block.code);

        occurrences.push({
          occurrenceId: `occ-${message.normalizedIndex}-${blockIdx}-0`,
          conversationId: conversation.id,
          messageId: message.id,
          sourceIndex: message.sourceIndex,
          normalizedIndex: message.normalizedIndex,
          contentBlockIndex: blockIdx,
          fenceIndex: 0,
          sourceKind: "code_block",
          code: block.code,
          contentHash,
          ...(language !== undefined ? { language } : {}),
          ...(rawFilename !== undefined ? { rawFilename } : {}),
          ...(normalizedFilename !== undefined ? { normalizedFilename } : {}),
          provenance
        });
      }
    }
  }

  return { occurrences, diagnostics };
}
