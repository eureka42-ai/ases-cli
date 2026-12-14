// Hook BeforeMerge do catálogo Eureka42 (aer-hooks/1): veta o merge se o que vai entrar contém segredo aparente.
// Sem rede e sem dependências; lê só o diff (git) entre AER_BASE e cada branch de AER_BRANCHES. Nunca imprime o valor.
import { execFileSync } from "node:child_process";

const FILES = [
  /(^|\/)\.env(\.|$)/i,
  /\.(pem|key|p12|pfx)$/i,
  /(^|\/)id_(rsa|ed25519|ecdsa)$/,
  /(^|\/)credentials\.json$/i,
  /(^|\/)\.npmrc$/,
];
const CONTENT = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "chave privada"],
  [/\bAKIA[0-9A-Z]{16}\b/, "chave de acesso AWS"],
  [/\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}\b/, "chave de API (sk-…)"],
  [/\bgh[pousr]_[A-Za-z0-9]{36,}\b/, "token do GitHub"],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}\b/, "token do Slack"],
  [/\bAIza[0-9A-Za-z_-]{35}\b/, "chave de API do Google"],
];

const base = process.env.AER_BASE;
const branches = (process.env.AER_BRANCHES ?? "").split(",").filter(Boolean);
if (!base || !branches.length) {
  console.error("bloquear-segredos: AER_BASE/AER_BRANCHES ausentes; vetando por precaução");
  process.exit(1);
}
const git = (...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const found = [];
for (const b of branches) {
  for (const f of git("diff", "--name-only", "--diff-filter=AM", `${base}...${b}`)
    .split("\n")
    .filter(Boolean)) {
    if (FILES.some((re) => re.test(f))) found.push(`${b}: arquivo sensível ${f}`);
  }
  let file = "";
  for (const line of git("diff", "--unified=0", "--no-color", `${base}...${b}`).split("\n")) {
    if (line.startsWith("+++ b/")) file = line.slice(6);
    else if (line.startsWith("+") && !line.startsWith("+++")) {
      for (const [re, what] of CONTENT) if (re.test(line)) found.push(`${b}: ${what} em ${file}`);
    }
  }
}
if (found.length) {
  console.error(`bloquear-segredos: ${found.length} achado(s):\n${[...new Set(found)].join("\n")}`);
  process.exit(1);
}
console.log(`bloquear-segredos: nada encontrado em ${branches.length} branch(es)`);
