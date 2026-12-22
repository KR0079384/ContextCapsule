import type {
  ContextCapsuleV1,
  ConversationMessage,
  ProvenanceReference,
  RawConversation
} from "../schema/index.js";

/**
 * Specific provenance integrity failure categories.
 */
export type ProvenanceIssueCode =
  | "conversation_mismatch"
  | "missing_message_id"
  | "invalid_source_index"
  | "message_index_mismatch";

/**
 * Diagnostic entry describing a single broken provenance reference.
 */
export interface ProvenanceValidationIssue {
  path: string;
  code: ProvenanceIssueCode;
  message: string;
  reference: ProvenanceReference;
}

/**
 * Result of cross-document provenance validation against a RawConversation.
 */
export interface ProvenanceValidationResult {
  valid: boolean;
  checkedCount: number;
  issues: ProvenanceValidationIssue[];
}

interface IndexedReference {
  path: string;
  reference: ProvenanceReference;
}

function collectReferences(capsule: ContextCapsuleV1): IndexedReference[] {
  const refs: IndexedReference[] = [];

  capsule.sourceReferences.forEach((reference, i) => {
    refs.push({ path: `sourceReferences[${i}]`, reference });
  });

  const collectOptional = (
    items: ReadonlyArray<{ provenance?: ProvenanceReference[] | undefined }>,
    prefix: string
  ) => {
    items.forEach((item, i) => {
      item.provenance?.forEach((reference, j) => {
        refs.push({ path: `${prefix}[${i}].provenance[${j}]`, reference });
      });
    });
  };

  collectOptional(capsule.constraints, "constraints");
  collectOptional(capsule.decisions, "decisions");
  collectOptional(capsule.rejectedApproaches, "rejectedApproaches");
  collectOptional(capsule.artifacts, "artifacts");
  collectOptional(capsule.blockers, "blockers");

  return refs;
}

/**
 * Validates every ProvenanceReference in a ContextCapsuleV1 against its source RawConversation.
 * Detects conversation ID mismatches, missing message IDs, out-of-range source indices, and ID/index mismatches.
 */
export function validateCapsuleProvenance(
  capsule: ContextCapsuleV1,
  conversation: RawConversation
): ProvenanceValidationResult {
  const byId = new Map<string, ConversationMessage>();
  const byIndex = new Map<number, ConversationMessage>();

  for (const msg of conversation.messages) {
    byId.set(msg.id, msg);
    byIndex.set(msg.sourceIndex, msg);
  }

  const minIndex = conversation.messages[0]?.sourceIndex ?? 0;
  const maxIndex = conversation.messages[conversation.messages.length - 1]?.sourceIndex ?? -1;

  const refs = collectReferences(capsule);
  const issues: ProvenanceValidationIssue[] = [];

  for (const { path, reference } of refs) {
    if (reference.conversationId !== conversation.id) {
      issues.push({
        path,
        code: "conversation_mismatch",
        message: `Provenance references conversation "${reference.conversationId}", expected "${conversation.id}"`,
        reference
      });
      continue;
    }

    const msgById = byId.get(reference.messageId);
    const msgByIndex = byIndex.get(reference.sourceIndex);

    if (!msgById && !msgByIndex) {
      if (reference.sourceIndex < minIndex || reference.sourceIndex > maxIndex) {
        issues.push({
          path,
          code: "invalid_source_index",
          message: `Source index ${reference.sourceIndex} is out of range for conversation "${conversation.id}"`,
          reference
        });
      } else {
        issues.push({
          path,
          code: "missing_message_id",
          message: `Message ID "${reference.messageId}" and sourceIndex ${reference.sourceIndex} do not exist in conversation "${conversation.id}"`,
          reference
        });
      }
      continue;
    }

    if (!msgById) {
      issues.push({
        path,
        code: "missing_message_id",
        message: `Message ID "${reference.messageId}" does not exist in conversation "${conversation.id}" (sourceIndex ${reference.sourceIndex} belongs to "${msgByIndex?.id}")`,
        reference
      });
      continue;
    }

    if (!msgByIndex) {
      issues.push({
        path,
        code: "invalid_source_index",
        message: `Source index ${reference.sourceIndex} does not exist in conversation "${conversation.id}" (message "${reference.messageId}" has sourceIndex ${msgById.sourceIndex})`,
        reference
      });
      continue;
    }

    if (msgById.id !== msgByIndex.id || msgById.sourceIndex !== reference.sourceIndex) {
      issues.push({
        path,
        code: "message_index_mismatch",
        message: `Message ID "${reference.messageId}" (sourceIndex ${msgById.sourceIndex}) does not match referenced sourceIndex ${reference.sourceIndex}`,
        reference
      });
    }
  }

  return {
    valid: issues.length === 0,
    checkedCount: refs.length,
    issues
  };
}
