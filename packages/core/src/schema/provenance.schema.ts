import { z } from "zod";
import { NonEmptyStringSchema, StableIdSchema } from "./common.schema.js";

/**
 * Source-anchored provenance pointer linking an extracted item back to a specific
 * conversation and message.
 */
export const ProvenanceReferenceSchema = z
  .object({
    conversationId: StableIdSchema,
    messageId: StableIdSchema,
    sourceIndex: z.number().int().nonnegative(),
    excerpt: NonEmptyStringSchema.optional()
  })
  .strict();
