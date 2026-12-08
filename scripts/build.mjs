import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const MODULE_ORDER = [
  "src/constants.js",
  "src/utils.js",
  "src/climates/rain.js",
  "src/climates/snow.js",
  "src/climates/breeze.js",
  "src/climates/daily.js",
  "src/climates/sandstorm.js",
  "src/climates/ashfall.js",
  "src/climates/aurora.js",
  "src/climates/meteors.js",
  "src/climates/bubbles.js",
  "src/Climate.js",
];

function stripModuleSyntax(source) {
  return source
    .replace(/^import\s+[\s\S]*?from\s+["'][^"']+["'];?\r?\n?/gm, "")
    .replace(/^export\s+default\s+\w+;?\r?\n?/gm, "")
    .replace(/^export\s+(?=(const|let|var|function|class)\b)/gm, "")
    .trim();
}

function indentBlock(text, spaces = 2) {
  const pad = " ".repeat(spaces);
  return text
    .split(/\r?\n/)
    .map((line) => (line.length ? pad + line : ""))
    .join("\n");
}

function isIdentChar(ch) {
  return /[a-zA-Z0-9_$]/.test(ch);
}

// Tokeniza JS para remover comentários e espaços desnecessários sem quebrar strings, regex ou ASI.
function minifyJs(code) {
  const tokens = [];
  let i = 0;
  const n = code.length;

  const prevSigToken = () => {
    for (let k = tokens.length - 1; k >= 0; k--) {
      if (tokens[k].type !== "ws" && tokens[k].type !== "nl") return tokens[k];
    }
    return null;
  };

  const canStartRegex = () => {
    const prev = prevSigToken();
    if (!prev) return true;
    if (prev.type === "punct") {
      return !/^(?:\)|\]|\+\+|--)$/.test(prev.value);
    }
    if (prev.type === "word") {
      return /^(?:return|throw|case|in|instanceof|typeof|void|delete|new|else|do|yield|await|of)$/.test(
        prev.value,
      );
    }
    return false;
  };

  while (i < n) {
    const ch = code[i];

    // Quebra de linha
    if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && code[i + 1] === "\n") i++;
      i++;
      if (!tokens.length || tokens[tokens.length - 1].type !== "nl") {
        tokens.push({ type: "nl", value: "\n" });
      }
      continue;
    }

    // Espaço horizontal
    if (ch === " " || ch === "\t") {
      while (i < n && (code[i] === " " || code[i] === "\t")) i++;
      tokens.push({ type: "ws", value: " " });
      continue;
    }

    // Comentário de linha
    if (ch === "/" && code[i + 1] === "/") {
      i += 2;
      while (i < n && code[i] !== "\n" && code[i] !== "\r") i++;
      continue;
    }

    // Comentário de bloco
    if (ch === "/" && code[i + 1] === "*") {
      i += 2;
      while (i < n && !(code[i] === "*" && code[i + 1] === "/")) i++;
      i += 2;
      continue;
    }

    // String simples / dupla
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let str = ch;
      i++;
      while (i < n) {
        const c = code[i];
        str += c;
        i++;
        if (c === "\\" && i < n) {
          str += code[i];
          i++;
        } else if (c === quote) {
          break;
        }
      }
      tokens.push({ type: "str", value: str });
      continue;
    }

    // Template literal (preserva conteúdo e interpolações com balanceamento de chaves)
    if (ch === "`") {
      let tpl = "`";
      i++;
      let exprDepth = 0;
      while (i < n) {
        const c = code[i];
        tpl += c;
        i++;
        if (c === "\\" && i < n) {
          tpl += code[i];
          i++;
        } else if (exprDepth === 0 && c === "$" && code[i] === "{") {
          tpl += "{";
          i++;
          exprDepth = 1;
        } else if (exprDepth > 0) {
          if (c === "{") exprDepth++;
          else if (c === "}") exprDepth--;
          else if (c === '"' || c === "'") {
            const q = c;
            while (i < n) {
              const sc = code[i];
              tpl += sc;
              i++;
              if (sc === "\\" && i < n) {
                tpl += code[i];
                i++;
              } else if (sc === q) break;
            }
          }
        } else if (c === "`") {
          break;
        }
      }
      tokens.push({ type: "str", value: tpl });
      continue;
    }

    // Regex literal
    if (ch === "/" && canStartRegex()) {
      let re = "/";
      i++;
      let inClass = false;
      while (i < n) {
        const c = code[i];
        re += c;
        i++;
        if (c === "\\" && i < n) {
          re += code[i];
          i++;
        } else if (c === "[") {
          inClass = true;
        } else if (c === "]" && inClass) {
          inClass = false;
        } else if (c === "/" && !inClass) {
          break;
        }
      }
      while (i < n && /[gimsuvy]/.test(code[i])) {
        re += code[i];
        i++;
      }
      tokens.push({ type: "regex", value: re });
      continue;
    }

    // Palavras / números
    if (isIdentChar(ch)) {
      let word = "";
      while (i < n && (isIdentChar(code[i]) || (code[i] === "." && /[0-9]/.test(word)))) {
        word += code[i];
        i++;
      }
      tokens.push({ type: "word", value: word });
      continue;
    }

    // Operadores multi-caractere
    const three = code.slice(i, i + 3);
    const two = code.slice(i, i + 2);
    if (["===", "!==", ">>>", "**=", "<<=", ">>=", "..."].includes(three)) {
      tokens.push({ type: "punct", value: three });
      i += 3;
      continue;
    }
    if (
      [
        "==",
        "!=",
        "<=",
        ">=",
        "=>",
        "++",
        "--",
        "&&",
        "||",
        "??",
        "**",
        "<<",
        ">>",
        "+=",
        "-=",
        "*=",
        "/=",
        "%=",
        "&=",
        "|=",
        "^=",
        "?.",
      ].includes(two)
    ) {
      tokens.push({ type: "punct", value: two });
      i += 2;
      continue;
    }

    tokens.push({ type: "punct", value: ch });
    i++;
  }

  // Reconstroi mantendo apenas espaços/quebras necessárias
  const sig = tokens.filter((t) => t.type !== "ws");
  let out = "";
  let prev = null;

  for (let idx = 0; idx < sig.length; idx++) {
    const cur = sig[idx];
    if (cur.type === "nl") {
      const next = sig[idx + 1];
      if (!prev || !next || next.type === "nl") continue;
      // Mantém newline apenas se houver risco de ASI (ex: `}` / `)` / `]` / word / str / ++ / -- antes de algo que não seja `; , . : ) ] } ?`)
      const prevCouldEnd =
        prev.type === "word" ||
        prev.type === "str" ||
        prev.type === "regex" ||
        /^(?:\)|\]|\}|\+\+|--)$/.test(prev.value);
      const nextUnsafe =
        next.type !== "punct" ||
        !/^(?:;|\)|\]|\}|,|\.|\?|:|=|==|===|!=|!==|&&|\|\||\?\?|\+|-|\*|\/|%|\+=|-=|\*=|\/=|\?\.)/.test(
          next.value,
        );
      if (prevCouldEnd && nextUnsafe) {
        out += "\n";
        prev = { type: "nl", value: "\n" };
      }
      continue;
    }

    if (prev && prev.type !== "nl") {
      const lastChar = prev.value[prev.value.length - 1];
      const firstChar = cur.value[0];
      const needSpace =
        (isIdentChar(lastChar) && isIdentChar(firstChar)) ||
        (lastChar === "+" && firstChar === "+") ||
        (lastChar === "-" && firstChar === "-") ||
        (lastChar === "/" && firstChar === "/") ||
        (lastChar === "/" && firstChar === "*");
      if (needSpace) out += " ";
    }

    out += cur.value;
    prev = cur;
  }

  return out;
}

export function buildAll({ checkOnly = false } = {}) {
  const sections = MODULE_ORDER.map((relPath) => {
    const fullPath = path.join(ROOT, relPath);
    const raw = fs.readFileSync(fullPath, "utf8");
    return `// ── ${relPath} ──\n${stripModuleSyntax(raw)}`;
  });

  const combined = sections.join("\n\n");

  const banner =
    "/*! Climate Engine | MIT License | https://github.com/kaikdandrade/climate-engine */\n";

  const umdOutput = `${banner}(function (root, factory) {
  if (typeof define === "function" && define.amd) {
    define([], factory);
  } else if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.Climate = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

${indentBlock(combined, 2)}

  return Climate;
});
`;

  const esmOutput = `${banner}${combined}

export { Climate };
export default Climate;
`;

  const minBody = minifyJs(
    umdOutput.slice(banner.length),
  );
  const minOutput = `${banner}${minBody}\n`;

  // Valida sintaxe do UMD e minificado via vm.Script
  new vm.Script(umdOutput, { filename: "Climate.js" });
  new vm.Script(minOutput, { filename: "dist/climate-engine.min.js" });

  const targets = [
    { rel: "Climate.js", content: umdOutput },
    { rel: "dist/climate-engine.js", content: umdOutput },
    { rel: "dist/climate-engine.mjs", content: esmOutput },
    { rel: "dist/climate-engine.min.js", content: minOutput },
  ];

  if (checkOnly) {
    const outOfSync = [];
    for (const target of targets) {
      const fullPath = path.join(ROOT, target.rel);
      const current = fs.existsSync(fullPath)
        ? fs.readFileSync(fullPath, "utf8")
        : null;
      if (current !== target.content) {
        outOfSync.push(target.rel);
      }
    }
    if (outOfSync.length > 0) {
      throw new Error(
        `Build artifacts out of sync: ${outOfSync.join(", ")}. Run "npm run build".`,
      );
    }
    return targets;
  }

  fs.mkdirSync(path.join(ROOT, "dist"), { recursive: true });
  for (const target of targets) {
    fs.writeFileSync(path.join(ROOT, target.rel), target.content, "utf8");
  }
  return targets;
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const checkOnly = process.argv.includes("--check");
  const targets = buildAll({ checkOnly });
  if (checkOnly) {
    console.log("Build check passed: all bundles are up to date.");
  } else {
    for (const t of targets) {
      const kb = (Buffer.byteLength(t.content, "utf8") / 1024).toFixed(1);
      console.log(`Built ${t.rel} (${kb} KB)`);
    }
  }
}
