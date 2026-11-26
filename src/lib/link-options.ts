import type { SupabaseClient } from "@supabase/supabase-js";
import type { Option } from "@/components/link-selects";

/** Opções de vínculo (clientes e projetos do profissional) para formulários. */
export async function linkOptions(supabase: SupabaseClient) {
  const [{ data: clients }, { data: projects }] = await Promise.all([
    supabase.from("clients").select("id, name").order("name"),
    supabase.from("projects").select("id, title, client_id, clients(name)").order("created_at", { ascending: false }).returns<
      { id: string; title: string; client_id: string; clients: { name: string } | null }[]
    >(),
  ]);
  return {
    clients: (clients ?? []).map((c) => ({ id: c.id, label: c.name })) as Option[],
    projects: (projects ?? []).map((p) => ({ id: p.id, label: `${p.title}${p.clients ? ` · ${p.clients.name}` : ""}`, client_id: p.client_id })) as Option[],
  };
}
