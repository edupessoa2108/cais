"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { DRIVE_REF } from "@/lib/google/images";

export type FormState = { error: string } | null;

const optionalText = z
  .string()
  .trim()
  .max(200)
  .transform((v) => v || null);

const clientSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome do cliente.").max(120),
  contact_name: optionalText,
  email: optionalText.pipe(z.email("E-mail inválido.").nullable()),
  phone: optionalText,
  whatsapp: optionalText,
  accent_color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida."),
  delivery_mode: z.enum(["monthly", "project", "single"]),
  contract_type: z.enum(["recurring", "project", "single"]),
  start_date: z
    .string()
    .transform((v) => v || null)
    .pipe(z.iso.date("Data de início inválida.").nullable()),
  contract_value: z
    .string()
    .trim()
    .transform((v) => (v ? Number(v.replace(",", ".")) : null))
    .pipe(z.number("Valor inválido.").min(0, "Valor inválido.").max(9_999_999).nullable()),
  payment_status: z.enum(["paid", "pending", "overdue"]),
  relationship_status: z.enum(["lead", "active", "paused", "ended"]),
  general_notes: z
    .string()
    .trim()
    .max(5000)
    .transform((v) => v || null),
  logo_path: optionalText,
  cover_path: optionalText,
});

async function parse(formData: FormData) {
  const parsed = clientSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message } as const;

  // Imagem nova é uma referência do Drive ("drive:<id>"); caminhos antigos só da pasta do próprio usuário.
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return { ok: false, error: "Sessão expirada. Entre novamente." } as const;
  for (const key of ["logo_path", "cover_path"] as const) {
    const path = parsed.data[key];
    if (path && !DRIVE_REF.test(path) && !path.startsWith(`${uid}/`)) return { ok: false, error: "Imagem inválida." } as const;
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
  // P0001 = limite do plano (trigger clients_plan_limit): a mensagem do banco já explica.
  if (error) return { error: error.code === "P0001" ? error.message : "Não foi possível salvar o cliente." };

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
