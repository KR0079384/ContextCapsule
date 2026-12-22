import {
  safeParseRawConversation,
  type RawConversation,
  type ValidationIssue
} from "../schema/index.js";

/**
 * Pipeline stage where an ingestion failure occurred.
 */
export type IngestionStage = "adapter" | "schema";

/**
 * Structured result returned by a ConversationInputAdapter.
 */
export type AdapterAdaptResult =
  | { success: true; data: RawConversation }
  | { success: false; stage: IngestionStage; errors: ValidationIssue[] };

/**
 * Provider-independent boundary for adapting external input payloads into RawConversation.
 */
export interface ConversationInputAdapter<TInput = unknown> {
  readonly name: string;
  adapt(input: TInput): AdapterAdaptResult;
}

/**
 * Error thrown when an input adapter fails to parse an external payload before schema validation.
 */
export class AdapterParseError extends Error {
  public readonly adapterName: string;
  public readonly issues: ValidationIssue[];

  constructor(adapterName: string, issues: ValidationIssue[]) {
    const summary = issues
      .map((issue) => (issue.path ? `${issue.path}: ${issue.message}` : issue.message))
      .join("; ");
    super(`${adapterName} failed to parse input: ${summary}`);
    this.name = "AdapterParseError";
    this.adapterName = adapterName;
    this.issues = issues;
  }
}

/**
 * Default v0.1 input adapter for pre-normalized RawConversation JSON (string or parsed object).
 */
export const rawConversationJsonAdapter: ConversationInputAdapter<unknown> = {
  name: "raw-conversation-json",
  adapt(input: unknown): AdapterAdaptResult {
    let candidate: unknown = input;

    if (typeof input === "string") {
      try {
        candidate = JSON.parse(input) as unknown;
      } catch (error) {
        const message =
          error instanceof Error ? `Invalid JSON input: ${error.message}` : "Invalid JSON input";
        return {
          success: false,
          stage: "adapter",
          errors: [
            {
              path: "",
              message,
              code: "invalid_json"
            }
          ]
        };
      }
    }

    const parsed = safeParseRawConversation(candidate);
    if (!parsed.success) {
      return {
        success: false,
        stage: "schema",
        errors: parsed.errors
      };
    }

    return {
      success: true,
      data: parsed.data
    };
  }
};
