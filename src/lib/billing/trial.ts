import { createHash } from "node:crypto";

/** E-mail "canônico": sem maiúsculas, sem +apelido e, no Gmail, sem pontos (todos chegam na mesma caixa). */
export function normalizeEmail(email: string) {
  const [rawLocal, rawDomain = ""] = email.trim().toLowerCase().split("@");
  const domain = rawDomain === "googlemail.com" ? "gmail.com" : rawDomain;
  let local = rawLocal.split("+")[0];
  if (domain === "gmail.com") local = local.replaceAll(".", "");
  return `${local}@${domain}`;
}

/** Guarda só o hash do IP (nunca o IP em si). */
export const ipHash = (ip: string) => createHash("sha256").update(`cais-trial|${ip}`).digest("base64url");

export const TRIAL_ERRORS: Record<string, string> = {
  invalido: "Código inválido, já usado ou vencido. Confira as letras ou fale com a gente no direct.",
  ja_assinante: "Esta conta já tem uma assinatura, então não precisa de código de teste.",
  ja_usou: "Já existe um teste usado por você (mesmo e-mail ou mesma rede). Se achar que é engano, fale com a gente no direct do @cais.consultoria.app.",
};
