import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

function hmacKey() {
  const raw = process.env.TOKEN_ENCRYPTION_KEY;
  if (!raw) throw new Error("TOKEN_ENCRYPTION_KEY não configurada.");
  // Chave derivada: separa os links assinados da criptografia dos tokens.
  return createHmac("sha256", Buffer.from(raw, "base64")).update("cais-portal-v1").digest();
}

function mac(data: string) {
  return createHmac("sha256", hmacKey()).update(data).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Assina um objeto com validade (segundos). */
export function sign(payload: Record<string, string | number>, ttlSeconds: number) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds })).toString("base64url");
  return `${body}.${mac(body)}`;
}

export function verify<T extends Record<string, unknown>>(token: string | null | undefined): T | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig || !safeEqual(sig, mac(body))) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString()) as T & { exp: number };
    return data.exp > Date.now() / 1000 ? data : null;
  } catch {
    return null;
  }
}

// --- Senha do portal (scrypt) ---
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 32);
  return `scrypt$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

export async function checkPassword(password: string, stored: string) {
  const [, salt, hash] = stored.split("$");
  if (!salt || !hash) return false;
  const test = await scryptAsync(password, Buffer.from(salt, "base64url"), 32);
  return safeEqual(test.toString("base64url"), hash);
}

// --- Link do portal ---
export function makeSlug(name: string) {
  const base = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "cliente";
  return `${base}-${randomBytes(6).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "x")}`;
}

// --- Sessão do visitante (após senha) ---
export const portalCookie = (clientId: string) => `portal_${clientId.slice(0, 8)}`;

/** Vincula a sessão ao slug e à senha atuais: trocar qualquer um dos dois derruba o acesso. */
export function sessionFingerprint(slug: string, passwordHash: string | null) {
  return mac(`${slug}|${passwordHash ?? ""}`).slice(0, 16);
}

// --- URLs de mídia (temporárias) ---
const MEDIA_TTL = 6 * 60 * 60;

// `preview`: link gerado só para o dono na prévia ("Ver como o cliente"); serve arquivos de entrega ainda não publicada.
export function mediaUrl(fileId: string, opts: { download?: boolean; versionId?: string; preview?: boolean } = {}) {
  const t = sign({ f: fileId, ...(opts.versionId ? { v: opts.versionId } : {}), ...(opts.preview ? { pv: 1 } : {}) }, MEDIA_TTL);
  return `/api/portal/media/${fileId}?t=${t}${opts.download ? "&download=1" : ""}`;
}

export function thumbUrl(fileId: string, preview = false) {
  return `/api/portal/thumb/${fileId}?t=${sign(preview ? { f: fileId, pv: 1 } : { f: fileId }, MEDIA_TTL)}`;
}

/** Token da prévia de uma entrega (válido por 2 h), criado no painel do dono. */
export const previewToken = (projectId: string) => sign({ pp: projectId }, 2 * 60 * 60);
export const isPreview = (token: string | null | undefined, projectId: string) => verify<{ pp: string }>(token)?.pp === projectId;

export function zipUrl(projectId: string) {
  return `/api/portal/zip/${projectId}?t=${sign({ p: projectId }, MEDIA_TTL)}`;
}
