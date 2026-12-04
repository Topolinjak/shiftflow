#!/usr/bin/env node
// PostToolUse hook (Claude Code): po Edit/Write zažene `eslint --fix` samo na
// spremenjeni datoteki v frontend/ ali backend/. Preostale napake izpiše na
// stderr in vrne izhodno kodo 2, da jih agent vidi in popravi.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const LINTED_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs"]);
const PACKAGES = ["frontend", "backend"];
const SKIPPED_SEGMENTS = ["node_modules", "dist", "coverage", "generated"];

function readHookInput() {
  try {
    return JSON.parse(readFileSync(0, "utf8"));
  } catch {
    return {};
  }
}

const projectDir =
  process.env.CLAUDE_PROJECT_DIR ??
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

const input = readHookInput();
const filePath = input?.tool_input?.file_path;

if (typeof filePath !== "string" || filePath.length === 0) {
  process.exit(0);
}

const absolutePath = path.resolve(input.cwd ?? projectDir, filePath);
const relativePath = path.relative(projectDir, absolutePath);
const segments = relativePath.split(path.sep);
const packageName = segments[0];

const isInPackage =
  !relativePath.startsWith("..") &&
  !path.isAbsolute(relativePath) &&
  PACKAGES.includes(packageName);

if (
  !isInPackage ||
  !LINTED_EXTENSIONS.has(path.extname(absolutePath)) ||
  segments.some((segment) => SKIPPED_SEGMENTS.includes(segment)) ||
  !existsSync(absolutePath)
) {
  process.exit(0);
}

const packageDir = path.join(projectDir, packageName);
const eslintBin = path.join(packageDir, "node_modules", "eslint", "bin", "eslint.js");

if (!existsSync(eslintBin)) {
  // Odvisnosti niso nameščene (npm ci) – hook ne sme blokirati dela.
  process.exit(0);
}

const result = spawnSync(
  process.execPath,
  [eslintBin, "--fix", "--no-warn-ignored", path.relative(packageDir, absolutePath)],
  { cwd: packageDir, encoding: "utf8" }
);

if (result.status === 0) {
  process.exit(0);
}

const output = [result.stdout, result.stderr].filter(Boolean).join("\n").trim();
process.stderr.write(
  `ESLint (${packageName}) je po samodejnem popravku še vedno našel težave v ` +
    `${relativePath.split(path.sep).join("/")}:\n${output}\n` +
    "Popravi jih, preden nadaljuješ.\n"
);
process.exit(2);
