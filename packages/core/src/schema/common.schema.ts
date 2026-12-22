import { z } from "zod";

/**
 * Non-empty string that rejects empty or whitespace-only values without mutating input.
 */
export const NonEmptyStringSchema = z
  .string()
  .min(1, "Value must not be empty")
  .refine((val) => val.trim().length > 0, {
    message: "Value must not be empty or whitespace-only"
  });

/**
 * Stable identifier for conversations, messages, decisions, constraints, artifacts, and steps.
 */
export const StableIdSchema = NonEmptyStringSchema;

/**
 * ISO 8601 datetime string with UTC ("Z") or explicit timezone offset (e.g. "+05:30").
 */
export const IsoTimestampSchema = z.string().datetime({
  offset: true,
  message: "Timestamp must be a valid ISO 8601 datetime string with UTC 'Z' or timezone offset"
});

/**
 * Arbitrary external metadata record. Uses `unknown` to avoid `any` while preserving provider fields.
 */
export const MetadataSchema = z.record(z.string(), z.unknown());

/**
 * Lowercase or uppercase 64-character hexadecimal SHA-256 digest.
 */
export const Sha256HashSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{64}$/, "Content hash must be a 64-character hexadecimal SHA-256 digest");

/**
 * Verification status for extracted or user-authored state items.
 * Distinguishes deterministic/external verification, unverified items, and explicit user confirmation.
 */
export const VerificationStatusSchema = z.enum(["verified", "unverified", "user_confirmed"]);

/**
 * Structured validation issue produced when Zod validation fails.
 */
export interface ValidationIssue {
  path: string;
  message: string;
  code: string;
}

/**
 * Structured result returned by safe schema parsers.
 */
export type SchemaParseResult<T> =
  { success: true; data: T } | { success: false; errors: ValidationIssue[] };

/**
 * Error thrown by strict `parse*` helpers when input fails schema validation.
 */
export class SchemaValidationError extends Error {
  public readonly issues: ValidationIssue[];

  constructor(schemaName: string, issues: ValidationIssue[]) {
    const summary = issues
      .map((issue) => (issue.path ? `${issue.path}: ${issue.message}` : issue.message))
      .join("; ");
    super(`${schemaName} validation failed: ${summary}`);
    this.name = "SchemaValidationError";
    this.issues = issues;
  }
}

/**
 * Converts a ZodError into structured ValidationIssue entries.
 */
export function formatZodIssues(error: z.ZodError): ValidationIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
    code: issue.code
  }));
}
