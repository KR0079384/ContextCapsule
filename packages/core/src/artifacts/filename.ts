const LANGUAGE_ALIASES: Readonly<Record<string, string>> = {
  ts: "typescript",
  typescript: "typescript",
  tsx: "tsx",
  js: "javascript",
  javascript: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  jsx: "jsx",
  py: "python",
  python: "python",
  rb: "ruby",
  ruby: "ruby",
  rs: "rust",
  rust: "rust",
  go: "go",
  java: "java",
  kt: "kotlin",
  kotlin: "kotlin",
  cs: "csharp",
  csharp: "csharp",
  cpp: "cpp",
  "c++": "cpp",
  c: "c",
  sh: "bash",
  bash: "bash",
  zsh: "bash",
  shell: "bash",
  ps1: "powershell",
  powershell: "powershell",
  sql: "sql",
  json: "json",
  jsonc: "jsonc",
  yml: "yaml",
  yaml: "yaml",
  xml: "xml",
  html: "html",
  css: "css",
  scss: "scss",
  md: "markdown",
  markdown: "markdown",
  toml: "toml",
  ini: "ini"
};

const EXTENSION_TO_LANGUAGE: Readonly<Record<string, string>> = {
  ".ts": "typescript",
  ".mts": "typescript",
  ".cts": "typescript",
  ".tsx": "tsx",
  ".js": "javascript",
  ".mjs": "javascript",
  ".cjs": "javascript",
  ".jsx": "jsx",
  ".py": "python",
  ".rb": "ruby",
  ".rs": "rust",
  ".go": "go",
  ".java": "java",
  ".kt": "kotlin",
  ".cs": "csharp",
  ".cpp": "cpp",
  ".cc": "cpp",
  ".cxx": "cpp",
  ".c": "c",
  ".h": "c",
  ".hpp": "cpp",
  ".sh": "bash",
  ".bash": "bash",
  ".zsh": "bash",
  ".ps1": "powershell",
  ".sql": "sql",
  ".json": "json",
  ".jsonc": "jsonc",
  ".yml": "yaml",
  ".yaml": "yaml",
  ".xml": "xml",
  ".html": "html",
  ".htm": "html",
  ".css": "css",
  ".scss": "scss",
  ".md": "markdown",
  ".toml": "toml",
  ".ini": "ini"
};

export interface InfoStringMetadata {
  readonly language?: string;
  readonly rawFilename?: string;
}

/**
 * Strips matching surrounding single or double quotes from a token.
 */
function stripMatchingQuotes(value: string): string {
  if (
    value.length >= 2 &&
    ((value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'")))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

/**
 * Checks whether a candidate string looks like a filename/path rather than prose or a bare language tag.
 */
function looksLikeFilename(candidate: string): boolean {
  if (!candidate || /\s/.test(candidate)) {
    return false;
  }
  if (candidate.includes("/") || candidate.includes("\\")) {
    return true;
  }
  return /^[A-Za-z0-9_.-]+\.[A-Za-z0-9]{1,10}$/.test(candidate);
}

/**
 * Normalizes a raw artifact file path to POSIX format while preserving casing.
 * Returns `undefined` if the path is empty, contains null bytes, or attempts parent directory traversal (`..`).
 */
export function normalizeArtifactPath(rawPath: string): string | undefined {
  const trimmed = stripMatchingQuotes(rawPath.trim());
  if (trimmed.length === 0 || trimmed.includes("\0")) {
    return undefined;
  }

  let normalized = trimmed.replace(/\\/g, "/").replace(/\/+/g, "/");
  while (normalized.startsWith("./")) {
    normalized = normalized.slice(2);
  }

  if (normalized.length === 0 || normalized === "." || normalized.endsWith("/")) {
    return undefined;
  }

  const segments = normalized.split("/");
  if (segments.some((segment) => segment === ".." || segment === ".")) {
    return undefined;
  }

  return normalized;
}

/**
 * Extracts the basename from a normalized POSIX path.
 */
export function getPathBasename(normalizedPath: string): string {
  const lastSlash = normalizedPath.lastIndexOf("/");
  return lastSlash === -1 ? normalizedPath : normalizedPath.slice(lastSlash + 1);
}

/**
 * Returns true if the normalized path includes at least one directory segment.
 */
export function hasDirectorySegment(normalizedPath: string): boolean {
  return normalizedPath.includes("/");
}

/**
 * Deterministically parses a fenced code block info string for language and filename hints.
 * Supports patterns such as:
 * - `typescript`
 * - `ts src/auth/cookies.ts`
 * - `typescript:src/auth/cookies.ts`
 * - `ts filename="src/auth/cookies.ts"` / `title=...` / `file=...` / `path=...`
 */
export function extractFilenameFromInfoString(infoString: string): InfoStringMetadata {
  const trimmed = infoString.trim();
  if (trimmed.length === 0) {
    return {};
  }

  let language: string | undefined;
  let rawFilename: string | undefined;

  // Check explicit key=value attributes first (filename="...", file=..., title=..., path=...)
  const attrRegex = /(?:^|\s)(?:filename|file|title|path)=("[^"]+"|'[^']+'|\S+)/i;
  const attrMatch = attrRegex.exec(trimmed);
  if (attrMatch?.[1]) {
    rawFilename = stripMatchingQuotes(attrMatch[1]);
  }

  const tokens = trimmed.split(/\s+/);
  const firstToken = tokens[0];

  if (firstToken) {
    // Handle `lang:path/to/file.ext`
    const colonIndex = firstToken.indexOf(":");
    if (colonIndex > 0) {
      const langPart = firstToken.slice(0, colonIndex).trim();
      const filePart = firstToken.slice(colonIndex + 1).trim();
      if (langPart.length > 0) {
        language = langPart;
      }
      if (!rawFilename && filePart.length > 0) {
        rawFilename = filePart;
      }
    } else if (looksLikeFilename(firstToken)) {
      if (!rawFilename) {
        rawFilename = firstToken;
      }
    } else {
      language = firstToken;
    }
  }

  if (!rawFilename && tokens.length > 1) {
    for (let i = 1; i < tokens.length; i++) {
      const token = tokens[i];
      if (!token || token.includes("=")) {
        continue;
      }
      const unquoted = stripMatchingQuotes(token);
      if (looksLikeFilename(unquoted)) {
        rawFilename = unquoted;
        break;
      }
    }
  }

  return {
    ...(language !== undefined ? { language } : {}),
    ...(rawFilename !== undefined ? { rawFilename } : {})
  };
}

/**
 * Extracts an explicit leading-comment filename hint from the first line of code,
 * e.g. `// src/auth/cookies.ts`, `# src/app.py`, `/* src/style.css *\/`, `<!-- index.html -->`.
 */
export function extractFilenameFromLeadingComment(code: string): string | undefined {
  const firstNewline = code.indexOf("\n");
  const firstLine = (firstNewline === -1 ? code : code.slice(0, firstNewline)).trim();
  if (firstLine.length === 0) {
    return undefined;
  }

  const patterns = [
    /^\/\/\s*(\S+)\s*$/,
    /^#\s*(\S+)\s*$/,
    /^--\s*(\S+)\s*$/,
    /^\/\*\s*(\S+)\s*\*\/$/,
    /^<!--\s*(\S+)\s*-->$/
  ];

  for (const pattern of patterns) {
    const match = pattern.exec(firstLine);
    const candidate = match?.[1];
    if (candidate && looksLikeFilename(candidate)) {
      return candidate;
    }
  }

  return undefined;
}

/**
 * Deterministically normalizes a language tag or infers it from a filename extension.
 */
export function detectLanguage(
  explicitLanguage?: string,
  normalizedFilename?: string
): string | undefined {
  if (explicitLanguage !== undefined) {
    const lower = explicitLanguage.trim().toLowerCase();
    if (lower.length > 0) {
      return LANGUAGE_ALIASES[lower] ?? lower;
    }
  }

  if (normalizedFilename !== undefined) {
    const lastDot = normalizedFilename.lastIndexOf(".");
    if (lastDot !== -1) {
      const ext = normalizedFilename.slice(lastDot).toLowerCase();
      return EXTENSION_TO_LANGUAGE[ext];
    }
  }

  return undefined;
}
