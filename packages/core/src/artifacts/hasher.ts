import { createHash } from "node:crypto";

/**
 * Function signature for deterministic content hashing.
 * Isolated behind this interface so the underlying implementation can be swapped
 * if runtime portability requirements change (e.g., Web Crypto in browsers).
 */
export type ContentHasher = (content: string) => string;

/**
 * Computes a lowercase 64-character hexadecimal SHA-256 digest of code content
 * using Node's built-in `node:crypto` module.
 */
export function computeContentHash(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}
