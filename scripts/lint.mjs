import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function walkJs(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkJs(full));
    } else if (entry.name.endsWith(".js") || entry.name.endsWith(".mjs")) {
      results.push(full);
    }
  }
  return results;
}

const jsFiles = walkJs(ROOT);
for (const file of jsFiles) {
  execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
}

// Verifica se não restaram referências antigas ao nome/URL anterior do projeto
const filesToScan = [
  "README.md",
  "package.json",
  "docs/index.html",
  "docs/i18n.js",
  "docs/main.js",
  "Climate.js",
];

const forbidden = [/Web-Climate-Engine/i, /Web Climate Engine/i, /Atmosphere Engine/i, /Motor Atmosf[eé]rico/i];
const violations = [];
for (const rel of filesToScan) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) continue;
  const content = fs.readFileSync(full, "utf8");
  for (const rx of forbidden) {
    if (rx.test(content)) {
      violations.push(`${rel} matched forbidden pattern ${rx}`);
    }
  }
}

if (violations.length > 0) {
  throw new Error(`Lint violations:\n${violations.join("\n")}`);
}

// Verifica consistência das chaves i18n em docs/i18n.js (en, pt, es devem ter exatamente as mesmas chaves)
const i18nSource = fs.readFileSync(path.join(ROOT, "docs/i18n.js"), "utf8");
const sandbox = { window: {} };
vm.runInNewContext(i18nSource, sandbox);
const langs = sandbox.window.CLIMATE_DICTIONARY?.languages;
if (!langs || !langs.en || !langs.pt || !langs.es) {
  throw new Error("docs/i18n.js is missing en/pt/es dictionaries.");
}

function flattenKeys(obj, prefix = "") {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    if (k === "lang") continue;
    const next = prefix ? `${prefix}/${k}` : k;
    if (v && typeof v === "object") keys.push(...flattenKeys(v, next));
    else keys.push(next);
  }
  return keys.sort();
}

const enKeys = flattenKeys(langs.en);
for (const code of ["pt", "es"]) {
  const otherKeys = flattenKeys(langs[code]);
  if (JSON.stringify(enKeys) !== JSON.stringify(otherKeys)) {
    throw new Error(`docs/i18n.js keys mismatch between "en" and "${code}".`);
  }
}

console.log(`Lint passed (${jsFiles.length} JS/MJS files checked, i18n synced across en/pt/es).`);
