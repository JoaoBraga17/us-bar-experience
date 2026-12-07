import { readFileSync } from "node:fs";

const html = readFileSync("gestao/index.html", "utf8");
const js = readFileSync("gestao/js/app.js", "utf8");

const htmlIds = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
const idSet = new Set(htmlIds);
const duplicates = [...new Set(htmlIds.filter((id, index) => htmlIds.indexOf(id) !== index))];
const references = [...js.matchAll(/(?:el|getElementById)\("([^"]+)"\)/g)].map((match) => match[1]);
const missing = [...new Set(references.filter((id) => !idSet.has(id)))];

// Evita a introdução acidental de pontos comuns de injeção de HTML/JavaScript.
const unsafePatterns = [
  { label: "atribuição a innerHTML", pattern: /\.innerHTML\s*=/ },
  { label: "insertAdjacentHTML", pattern: /\.insertAdjacentHTML\s*\(/ },
  { label: "document.write", pattern: /\bdocument\.write\s*\(/ },
  { label: "eval", pattern: /\beval\s*\(/ },
  { label: "new Function", pattern: /\bnew\s+Function\s*\(/ },
];
const unsafe = unsafePatterns.filter(({ pattern }) => pattern.test(js)).map(({ label }) => label);

if (duplicates.length || missing.length || unsafe.length) {
  if (duplicates.length) console.error("IDs duplicados no HTML:", duplicates.join(", "));
  if (missing.length) console.error("IDs usados no JavaScript e ausentes no HTML:", missing.join(", "));
  if (unsafe.length) console.error("Padrões inseguros encontrados no JavaScript:", unsafe.join(", "));
  process.exit(1);
}

console.log(
  "Validação concluída: " +
    idSet.size +
    " IDs únicos no HTML; " +
    new Set(references).size +
    " referências estáticas conferidas; nenhum sink de HTML/JavaScript bloqueado encontrado."
);
