"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error: string } | null;

const optionalText = z
  .string()
  .trim()
  .max(200)
  .transform((v) => v || null);

const clientSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome do cliente.").max(120),
  email: optionalText.pipe(z.email("E-mail inválido.").nullable()),
  phone: optionalText,
  accent_color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida."),
  delivery_mode: z.enum(["monthly", "project"]),
  logo_path: optionalText,
  cover_path: optionalText,
});

async function parse(formData: FormData) {
  const parsed = clientSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message } as const;

  // Garante que os caminhos de imagem são da pasta do próprio usuário.
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return { ok: false, error: "Sessão expirada. Entre novamente." } as const;
  for (const key of ["logo_path", "cover_path"] as const) {
    const path = parsed.data[key];
    if (path && !path.startsWith(`${uid}/`)) return { ok: false, error: "Imagem inválida." } as const;
  }
  return { ok: true, data: parsed.data, supabase } as const;
}

export async function createClientAction(_: FormState, formData: FormData): Promise<FormState> {
  const result = await parse(formData);
  if (!result.ok) return { error: result.error };

  const { data, error } = await result.supabase
    .from("clients")
    .insert(result.data)
    .select("id")
    .single();
  if (error) return { error: "Não foi possível salvar o cliente." };

  revalidatePath("/app/clientes");
  redirect(`/app/clientes/${data.id}`);
}

export async function updateClientAction(
  id: string,
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const result = await parse(formData);
  if (!result.ok) return { error: result.error };

  const { error } = await result.supabase.from("clients").update(result.data).eq("id", id);
  if (error) return { error: "Não foi possível salvar as alterações." };

  revalidatePath(`/app/clientes/${id}`, "layout");
  redirect(`/app/clientes/${id}`);
}

export async function deleteClientAction(id: string) {
  const supabase = await createClient();
  await supabase.from("clients").delete().eq("id", id);
  revalidatePath("/app/clientes");
  redirect("/app/clientes");
}
