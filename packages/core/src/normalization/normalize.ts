import type {
  ContentBlock,
  ConversationMessage,
  ConversationSource,
  RawConversation
} from "../schema/index.js";
import type {
  NormalizedContentBlock,
  NormalizedConversation,
  NormalizedConversationSource,
  NormalizedMessage
} from "./types.js";

/**
 * Normalizes CRLF and standalone CR line endings to LF (`\n`).
 */
export function normalizeLineEndings(value: string): string {
  return value.replace(/\r\n?/g, "\n");
}

/**
 * Normalizes text block content by converting line endings to LF and trimming outer whitespace
 * while preserving internal line breaks and paragraph structure.
 */
export function normalizeTextContent(text: string): string {
  return normalizeLineEndings(text).trim();
}

/**
 * Normalizes code block content by converting line endings to LF without trimming
 * indentation or trailing code content.
 */
export function normalizeCodeContent(code: string): string {
  return normalizeLineEndings(code);
}

/**
 * Canonicalizes a valid ISO 8601 timestamp string to UTC ISO 8601 (`...Z`).
 */
export function normalizeTimestamp(timestamp: string): string {
  return new Date(timestamp).toISOString();
}

function cloneUnknownValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => cloneUnknownValue(item));
  }
  if (value !== null && typeof value === "object") {
    const cloned: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      cloned[key] = cloneUnknownValue(entry);
    }
    return cloned;
  }
  return value;
}

/**
 * Deep-clones a metadata record so normalized output cannot mutate the original input.
 */
export function cloneMetadata(
  metadata: Readonly<Record<string, unknown>>
): Readonly<Record<string, unknown>> {
  const cloned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(metadata)) {
    cloned[key] = cloneUnknownValue(value);
  }
  return cloned;
}

function normalizeContentBlock(block: ContentBlock): NormalizedContentBlock {
  switch (block.type) {
    case "text":
      return {
        type: "text",
        text: normalizeTextContent(block.text)
      };
    case "code":
      return {
        type: "code",
        code: normalizeCodeContent(block.code),
        ...(block.language !== undefined ? { language: block.language.trim() } : {}),
        ...(block.filename !== undefined ? { filename: block.filename.trim() } : {})
      };
    case "image_ref":
      return {
        type: "image_ref",
        uri: block.uri.trim(),
        ...(block.mimeType !== undefined ? { mimeType: block.mimeType.trim() } : {}),
        ...(block.altText !== undefined ? { altText: normalizeTextContent(block.altText) } : {}),
        ...(block.metadata !== undefined ? { metadata: cloneMetadata(block.metadata) } : {})
      };
    case "attachment_ref":
      return {
        type: "attachment_ref",
        uri: block.uri.trim(),
        ...(block.filename !== undefined ? { filename: block.filename.trim() } : {}),
        ...(block.mimeType !== undefined ? { mimeType: block.mimeType.trim() } : {}),
        ...(block.sizeBytes !== undefined ? { sizeBytes: block.sizeBytes } : {}),
        ...(block.metadata !== undefined ? { metadata: cloneMetadata(block.metadata) } : {})
      };
  }
}

function normalizeSource(source: ConversationSource): NormalizedConversationSource {
  return {
    ...(source.provider !== undefined ? { provider: source.provider.trim() } : {}),
    ...(source.exportFormat !== undefined ? { exportFormat: source.exportFormat.trim() } : {}),
    ...(source.capturedAt !== undefined
      ? { capturedAt: normalizeTimestamp(source.capturedAt) }
      : {}),
    ...(source.metadata !== undefined ? { metadata: cloneMetadata(source.metadata) } : {})
  };
}

/**
 * Deterministically normalizes a single validated ConversationMessage without mutating it.
 */
export function normalizeMessage(
  message: ConversationMessage,
  normalizedIndex: number
): NormalizedMessage {
  return {
    id: message.id,
    sourceIndex: message.sourceIndex,
    normalizedIndex,
    role: message.role,
    content: message.content.map((block) => normalizeContentBlock(block)),
    ...(message.timestamp !== undefined
      ? { timestamp: normalizeTimestamp(message.timestamp) }
      : {}),
    ...(message.metadata !== undefined ? { metadata: cloneMetadata(message.metadata) } : {})
  };
}

/**
 * Deterministically normalizes a validated RawConversation into a NormalizedConversation
 * without mutating the original input.
 */
export function normalizeConversation(raw: RawConversation): NormalizedConversation {
  return {
    schemaVersion: raw.schemaVersion,
    id: raw.id,
    ...(raw.title !== undefined ? { title: normalizeTextContent(raw.title) } : {}),
    ...(raw.source !== undefined ? { source: normalizeSource(raw.source) } : {}),
    messages: raw.messages.map((message, index) => normalizeMessage(message, index))
  };
}
