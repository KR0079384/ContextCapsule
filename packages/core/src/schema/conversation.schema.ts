import { z } from "zod";
import {
  formatZodIssues,
  IsoTimestampSchema,
  MetadataSchema,
  NonEmptyStringSchema,
  SchemaValidationError,
  StableIdSchema,
  type SchemaParseResult
} from "./common.schema.js";

/**
 * Current supported RawConversation schema version.
 */
export const RAW_CONVERSATION_SCHEMA_VERSION = "1.0.0" as const;

/**
 * Allowed message roles in normalized conversations.
 */
export const MessageRoleSchema = z.enum(["system", "developer", "user", "assistant", "tool"]);

/**
 * Plain text content block.
 */
export const TextContentBlockSchema = z
  .object({
    type: z.literal("text"),
    text: NonEmptyStringSchema
  })
  .strict();

/**
 * Code content block with optional language and filename hints.
 */
export const CodeContentBlockSchema = z
  .object({
    type: z.literal("code"),
    code: z.string().min(1, "Code block content must not be empty"),
    language: NonEmptyStringSchema.optional(),
    filename: NonEmptyStringSchema.optional()
  })
  .strict();

/**
 * External image reference block. Binary image payloads are intentionally excluded.
 */
export const ImageReferenceBlockSchema = z
  .object({
    type: z.literal("image_ref"),
    uri: NonEmptyStringSchema,
    mimeType: NonEmptyStringSchema.optional(),
    altText: NonEmptyStringSchema.optional(),
    metadata: MetadataSchema.optional()
  })
  .strict();

/**
 * External attachment reference block. Binary attachment payloads are intentionally excluded.
 */
export const AttachmentReferenceBlockSchema = z
  .object({
    type: z.literal("attachment_ref"),
    uri: NonEmptyStringSchema,
    filename: NonEmptyStringSchema.optional(),
    mimeType: NonEmptyStringSchema.optional(),
    sizeBytes: z.number().int().nonnegative().optional(),
    metadata: MetadataSchema.optional()
  })
  .strict();

/**
 * Discriminated union of structured message content blocks.
 */
export const ContentBlockSchema = z.discriminatedUnion("type", [
  TextContentBlockSchema,
  CodeContentBlockSchema,
  ImageReferenceBlockSchema,
  AttachmentReferenceBlockSchema
]);

/**
 * Optional origin metadata describing where the conversation was exported or captured.
 */
export const ConversationSourceSchema = z
  .object({
    provider: NonEmptyStringSchema.optional(),
    exportFormat: NonEmptyStringSchema.optional(),
    capturedAt: IsoTimestampSchema.optional(),
    metadata: MetadataSchema.optional()
  })
  .strict();

/**
 * Single ordered message inside a RawConversation.
 */
export const ConversationMessageSchema = z
  .object({
    id: StableIdSchema,
    sourceIndex: z.number().int().nonnegative(),
    role: MessageRoleSchema,
    content: z.array(ContentBlockSchema).min(1, "Message must contain at least one content block"),
    timestamp: IsoTimestampSchema.optional(),
    metadata: MetadataSchema.optional()
  })
  .strict();

/**
 * Normalized external conversation input contract (`RawConversation`).
 * Enforces non-empty conversations, unique message IDs, and strictly increasing source indices.
 */
export const RawConversationSchema = z
  .object({
    schemaVersion: z.string().refine((version) => version === RAW_CONVERSATION_SCHEMA_VERSION, {
      message: `Unsupported RawConversation schema version; expected "${RAW_CONVERSATION_SCHEMA_VERSION}"`
    }),
    id: StableIdSchema,
    title: NonEmptyStringSchema.optional(),
    source: ConversationSourceSchema.optional(),
    messages: z
      .array(ConversationMessageSchema)
      .min(1, "RawConversation must contain at least one message")
  })
  .strict()
  .superRefine((conversation, ctx) => {
    const seenIds = new Set<string>();
    const seenIndices = new Set<number>();
    let previousIndex = -1;

    for (let i = 0; i < conversation.messages.length; i++) {
      const msg = conversation.messages[i];
      if (!msg) {
        continue;
      }

      if (seenIds.has(msg.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["messages", i, "id"],
          message: `Duplicate message ID "${msg.id}"`
        });
      }
      seenIds.add(msg.id);

      if (seenIndices.has(msg.sourceIndex)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["messages", i, "sourceIndex"],
          message: `Duplicate sourceIndex ${msg.sourceIndex}`
        });
      }
      seenIndices.add(msg.sourceIndex);

      if (msg.sourceIndex <= previousIndex) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["messages", i, "sourceIndex"],
          message: `Message sourceIndex (${msg.sourceIndex}) must be strictly greater than previous sourceIndex (${previousIndex})`
        });
      }
      previousIndex = msg.sourceIndex;
    }
  });

export type RawConversation = z.infer<typeof RawConversationSchema>;

/**
 * Safely validates unknown input as a RawConversation without throwing.
 */
export function safeParseRawConversation(input: unknown): SchemaParseResult<RawConversation> {
  const result = RawConversationSchema.safeParse(input);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return { success: false, errors: formatZodIssues(result.error) };
}

/**
 * Validates unknown input as a RawConversation or throws SchemaValidationError.
 */
export function parseRawConversation(input: unknown): RawConversation {
  const result = safeParseRawConversation(input);
  if (!result.success) {
    throw new SchemaValidationError("RawConversation", result.errors);
  }
  return result.data;
}
