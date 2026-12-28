import fs from "node:fs";
import path from "node:path";

const ROOTS = ["app", "components", "lib", "src"];
const EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".json", ".css", ".html"]);
const BAD_PATTERNS = [
  { name: "mojibake Â·", regex: /\u00C2\u00B7/ },
  { name: "stray Â", regex: /\u00C2(?=[\s\u00B7]|$)/ },
  { name: "mojibake â€", regex: /\u00E2\u20AC/ },
  { name: "replacement ", regex: /\uFFFD/ },
];

const findings = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next" || entry.name === ".git") continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
      continue;
    }
    if (!EXTENSIONS.has(path.extname(entry.name))) continue;

    const buf = fs.readFileSync(fullPath);
    if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
      findings.push(`${fullPath}: UTF-8 BOM rilevato`);
    }

    const content = buf.toString("utf8");
    const lines = content.split(/\r?\n/);
    lines.forEach((line, idx) => {
      for (const pat of BAD_PATTERNS) {
        if (pat.regex.test(line)) {
          findings.push(`${fullPath}:${idx + 1} [${pat.name}] ${line.trim()}`);
        }
      }
    });
  }
}

for (const root of ROOTS) {
  walk(root);
}

if (findings.length > 0) {
  console.error("Controllo UTF-8 fallito:\n" + findings.join("\n"));
  process.exit(1);
}

console.log("Controllo UTF-8 OK: nessun carattere corrotto rilevato.");