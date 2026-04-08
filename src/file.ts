const IGNORED_PATTERNS = new Set([
  ".git",
  "node_modules",
  ".DS_Store",
  ".env",
  ".env.local",
]);

export function isIgnored(filePath: string): boolean {
  const parts = filePath.split("/");
  return parts.some(
    (part) =>
      IGNORED_PATTERNS.has(part) || (part.startsWith(".") && part !== "."),
  );
}
