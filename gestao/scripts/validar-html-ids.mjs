import { readFileSync } from "node:fs";

const html = readFileSync("gestao/index.html", "utf8");
const js = readFileSync("gestao/js/app.js", "utf8");
const css = readFileSync("gestao/css/style.css", "utf8");
const manifestPath = "gestao/manifest.webmanifest";
const iconPath = "gestao/icons/usbar-app.svg";
const manifestIssues = [];
try {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  if (manifest.display !== "standalone") manifestIssues.push("manifest: display deve ser standalone");
  if (manifest.start_url !== "./" || manifest.scope !== "./") manifestIssues.push("manifest: start_url e scope devem permanecer na raiz da Gestão");
  if (!Array.isArray(manifest.icons) || !manifest.icons.some((icon) => icon.src === "./icons/usbar-app.svg")) {
    manifestIssues.push("manifest: ícone da Gestão não declarado");
  }
  const icon = readFileSync(iconPath, "utf8");
  if (!/<svg\b/.test(icon) || !/viewBox=/.test(icon)) manifestIssues.push("ícone: SVG inválido ou sem viewBox");
} catch (error) {
  manifestIssues.push("manifesto/ícone: " + error.message);
}
if (!/<meta\s+name="viewport"\s+content="width=device-width,\s*initial-scale=1\.0"/i.test(html)) {
  manifestIssues.push("HTML: viewport móvel ausente ou inválido");
}
if (/\\\\n\\s*</.test(html)) {
  manifestIssues.push("HTML: sequência literal \\n encontrada; usar quebra de linha real");
}
if (!html.includes('<link rel="manifest" href="./manifest.webmanifest">')) {
  manifestIssues.push("HTML: manifesto PWA não vinculado");
}
if (!css.includes("@media (max-width: 640px)")) {
  manifestIssues.push("CSS: regra principal para telas móveis ausente");
}



const buttonsWithoutType = [...html.matchAll(/<button\b(?![^>]*\btype\s*=)[^>]*>/gi)].length;
if (buttonsWithoutType) manifestIssues.push("HTML: " + buttonsWithoutType + " botão(ões) sem type explícito");

const unsupportedTablists = [...html.matchAll(/role="tablist"/g)].length;
if (unsupportedTablists) manifestIssues.push("HTML: tablist sem implementação completa de teclado/seleção");

const formIds = [...html.matchAll(/<form\b[^>]*\bid="([^"]+)"/g)].map((match) => match[1]);
const submitHandlerIds = [...js.matchAll(/el\("([^"]+)"\)\.addEventListener\("submit"/g)].map((match) => match[1]);
if (/loginForm\.addEventListener\("submit"/.test(js) && formIds.includes("login-form")) submitHandlerIds.push("login-form");
const formsWithoutHandlers = formIds.filter((id) => !submitHandlerIds.includes(id));
const handlersWithoutForms = submitHandlerIds.filter((id) => !formIds.includes(id));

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
const supabaseConfigs = [
  { path: "gestao/js/supabase.js", variable: "USBAR_SUPABASE_KEY" },
  { path: "js/supabase-public.js", variable: "SUPABASE_PUBLISHABLE_KEY" },
];
const credentialIssues = [];
for (const config of supabaseConfigs) {
  const source = readFileSync(config.path, "utf8");
  const assignment = source.match(new RegExp("^[\\t ]*(?:(?:const|let|var)\\s+|window\\.)?" + config.variable + "\\s*=\\s*(['\"])(.*?)\\1", "m"));
  const key = assignment?.[2]?.trim() || "";
  if (!key || key.includes("COLE_AQUI")) {
    credentialIssues.push(config.path + ": chave pública não configurada");
    continue;
  }
  if (key.startsWith("sb_secret_")) {
    credentialIssues.push(config.path + ": chave secreta detectada no frontend");
    continue;
  }
  if (key.startsWith("sb_publishable_")) continue;
  const parts = key.split(".");
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
      if (payload.role === "service_role") credentialIssues.push(config.path + ": JWT service_role detectado no frontend");
      else if (payload.role !== "anon") credentialIssues.push(config.path + ": papel JWT inesperado no frontend");
    } catch {
      credentialIssues.push(config.path + ": formato JWT inválido");
    }
  } else {
    credentialIssues.push(config.path + ": formato de chave não reconhecido; revisar manualmente");
  }
}

if (duplicates.length || missing.length || unsafe.length || credentialIssues.length || manifestIssues.length || formsWithoutHandlers.length || handlersWithoutForms.length) {
  if (duplicates.length) console.error("IDs duplicados no HTML:", duplicates.join(", "));
  if (missing.length) console.error("IDs usados no JavaScript e ausentes no HTML:", missing.join(", "));
  if (unsafe.length) console.error("Padrões inseguros encontrados no JavaScript:", unsafe.join(", "));
  if (credentialIssues.length) console.error("Problemas nas chaves frontend do Supabase:", credentialIssues.join("; "));
  if (manifestIssues.length) console.error("Problemas de acesso móvel/PWA:", manifestIssues.join("; "));
  if (formsWithoutHandlers.length) console.error("Formulários sem handler submit:", formsWithoutHandlers.join(", "));
  if (handlersWithoutForms.length) console.error("Handlers submit sem formulário:", handlersWithoutForms.join(", "));
  process.exit(1);
}

console.log(
  "Validação concluída: " +
    idSet.size +
    " IDs únicos no HTML; " +
    formIds.length + " formulários e " + submitHandlerIds.length + " handlers submit conferidos; " +
    new Set(references).size +
    " referências estáticas conferidas; manifesto, ícone e responsividade móvel verificados; nenhum sink de HTML/JavaScript bloqueado encontrado; chaves frontend sem credencial service_role."
);
