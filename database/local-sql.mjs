import { readFile } from "node:fs/promises";

export async function loadSql(name) {
  return readFile(new URL(name, import.meta.url), "utf8");
}

export function withoutTransaction(sql) {
  // Standalone SQL uses a wrapper after the optional leading comments.
  // Match only the wrapper boundaries, preserving text in the SQL body.
  return sql.replace(/^((?:[ \t]*--[^\r\n]*\r?\n|[ \t]*\r?\n)*)BEGIN;[ \t]*\r?\n/, "$1")
    .replace(/\r?\nCOMMIT;[ \t]*(?=\s*$)/, "");
}

export async function migrationSql(name) {
  const sql = await loadSql(name);
  if (name !== "001_init_schema.sql") return withoutTransaction(sql);

  // 001 is also shipped as three standalone service blocks.
  return sql
    .replace(/^(-- (?:CORE|PAYMENT|NOTIFICATION) BEGIN[^\r\n]*\r?\n)BEGIN;\r?\n/gm, "$1")
    .replace(/^COMMIT;\r?\n(?=-- (?:CORE|PAYMENT|NOTIFICATION) END\r?$)/gm, "");
}
