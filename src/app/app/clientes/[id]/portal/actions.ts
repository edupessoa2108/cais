"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { hashPassword, makeSlug } from "@/lib/portal";

export type PortalFormState = { ok?: string; error?: string } | null;

async function update(clientId: string, patch: Record<string, unknown>) {
  const supabase = await createClient();
  const { error } = await supabase.from("clients").update(patch).eq("id", clientId);
  revalidatePath(`/app/clientes/${clientId}`, "layout");
  return error;
}

async function clientName(clientId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("name, portal_slug").eq("id", clientId).single();
  return data;
}

export async function togglePortal(clientId: string, enabled: boolean): Promise<PortalFormState> {
  const current = await clientName(clientId);
  if (!current) return { error: "Cliente não encontrado." };
  const error = await update(clientId, {
    portal_enabled: enabled,
    ...(enabled && !current.portal_slug ? { portal_slug: makeSlug(current.name) } : {}),
  });
  return error ? { error: "Não foi possível salvar." } : { ok: enabled ? "Portal ativado." : "Portal desativado." };
}

// Gera um link novo: o antigo deixa de funcionar imediatamente.
export async function regenerateLink(clientId: string): Promise<PortalFormState> {
  const current = await clientName(clientId);
  if (!current) return { error: "Cliente não encontrado." };
  const error = await update(clientId, { portal_slug: makeSlug(current.name) });
  return error ? { error: "Não foi possível gerar o link." } : { ok: "Novo link gerado. O link anterior foi revogado." };
}

const settingsSchema = z.object({
  welcome: z.string().trim().max(1000),
  password: z.string().max(100),
  remove_password: z.enum(["on"]).optional(),
  template: z.enum(["social", "album", "files"]),
  title: z.string().trim().max(80),
  show_feed: z.enum(["on"]).optional(),
  show_stories: z.enum(["on"]).optional(),
  show_reels: z.enum(["on"]).optional(),
  portal_bg: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor de fundo inválida."),
  portal_font: z.enum(["serif", "sans"]),
  accent_color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor de destaque inválida."),
});

export async function savePortalSettings(clientId: string, _: PortalFormState, formData: FormData): Promise<PortalFormState> {
  const parsed = settingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const { welcome, password, remove_password, template, title, show_feed, show_stories, show_reels, portal_bg, portal_font, accent_color } = parsed.data;
  if (password && password.length < 6) return { error: "A senha precisa ter pelo menos 6 caracteres." };

  const patch: Record<string, unknown> = {
    portal_welcome: welcome || null,
    portal_template: template,
    portal_title: title || null,
    portal_show_feed: show_feed === "on",
    portal_show_stories: show_stories === "on",
    portal_show_reels: show_reels === "on",
    portal_bg: portal_bg.toLowerCase(),
    portal_font,
    accent_color,
  };
  if (remove_password) patch.portal_password_hash = null;
  else if (password) patch.portal_password_hash = await hashPassword(password);

  const error = await update(clientId, patch);
  if (error) return { error: "Não foi possível salvar." };
  return { ok: remove_password ? "Senha removida." : password ? "Senha definida. Envie-a ao cliente." : "Salvo." };
}
