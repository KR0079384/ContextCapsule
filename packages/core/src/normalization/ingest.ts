import { SchemaValidationError, type ValidationIssue } from "../schema/index.js";
import {
  AdapterParseError,
  rawConversationJsonAdapter,
  type ConversationInputAdapter,
  type IngestionStage
} from "./adapter.js";
import { normalizeConversation } from "./normalize.js";
import type { NormalizedConversation } from "./types.js";

/**
 * Structured result returned by safe conversation ingestion.
 */
export type IngestionResult =
  | { success: true; data: NormalizedConversation }
  | { success: false; stage: IngestionStage; errors: ValidationIssue[] };

/**
 * Safely adapts, validates, and deterministically normalizes an incoming conversation payload.
 * Distinguishes adapter parsing failures (`stage: "adapter"`) from schema validation failures (`stage: "schema"`).
 */
export function safeIngestConversation(input: unknown): IngestionResult;
export function safeIngestConversation<TInput>(
  input: TInput,
  adapter: ConversationInputAdapter<TInput>
): IngestionResult;
export function safeIngestConversation<TInput = unknown>(
  input: TInput,
  adapter?: ConversationInputAdapter<TInput>
): IngestionResult {
  const activeAdapter = adapter ?? (rawConversationJsonAdapter as ConversationInputAdapter<TInput>);
  const adapted = activeAdapter.adapt(input);

  if (!adapted.success) {
    return {
      success: false,
      stage: adapted.stage,
      errors: adapted.errors
    };
  }

  return {
    success: true,
    data: normalizeConversation(adapted.data)
  };
}

/**
 * Adapts, validates, and deterministically normalizes an incoming conversation payload.
 * Throws AdapterParseError on adapter parsing failures or SchemaValidationError on schema failures.
 */
export function ingestConversation(input: unknown): NormalizedConversation;
export function ingestConversation<TInput>(
  input: TInput,
  adapter: ConversationInputAdapter<TInput>
): NormalizedConversation;
export function ingestConversation<TInput = unknown>(
  input: TInput,
  adapter?: ConversationInputAdapter<TInput>
): NormalizedConversation {
  const activeAdapter = adapter ?? (rawConversationJsonAdapter as ConversationInputAdapter<TInput>);
  const adapted = activeAdapter.adapt(input);

  if (!adapted.success) {
    if (adapted.stage === "adapter") {
      throw new AdapterParseError(activeAdapter.name, adapted.errors);
    }
    throw new SchemaValidationError("RawConversation", adapted.errors);
  }

  return normalizeConversation(adapted.data);
}
