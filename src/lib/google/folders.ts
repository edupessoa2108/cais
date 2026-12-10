import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { ensureFolder, folderExists } from "./drive";
import type { Project } from "@/lib/types";

export function monthLabel(periodMonth: string) {
  const s = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${periodMonth}T00:00:00Z`))
    .replace(" de ", " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Estrutura: CLIENTES / <Cliente> / (Entregas Mensais/<Mês Ano> | Projetos/<Título> | <Título>)
// Cada nível é criado só quando falta e o id fica salvo no banco.
/** Pasta raiz "CLIENTES" do profissional no Drive (criada quando falta). */
export async function ensureRootFolder(token: string, ownerId: string) {
  const admin = createAdminClient();
  const { data: conn } = await admin
    .from("google_connections")
    .select("root_folder_id")
    .eq("owner_id", ownerId)
    .single();
  const rootId = await ensureFolder(token, conn?.root_folder_id ?? null, "CLIENTES");
  if (rootId !== conn?.root_folder_id) {
    await admin.from("google_connections").update({ root_folder_id: rootId }).eq("owner_id", ownerId);
  }
  return rootId;
}

export async function ensureProjectFolder(
  supabase: SupabaseClient,
  token: string,
  ownerId: string,
  project: Pick<Project, "id" | "client_id" | "kind" | "title" | "period_month" | "drive_folder_id">,
) {
  const rootId = await ensureRootFolder(token, ownerId);

  const { data: client, error } = await supabase
    .from("clients")
    .select("name, drive_folder_id")
    .eq("id", project.client_id)
    .single();
  if (error || !client) throw new Error("Cliente não encontrado.");

  const clientFolder = await ensureFolder(token, client.drive_folder_id, client.name, rootId);
  if (clientFolder !== client.drive_folder_id) {
    await supabase.from("clients").update({ drive_folder_id: clientFolder }).eq("id", project.client_id);
  }

  // Pasta do projeto já existe? Reaproveita.
  if (project.drive_folder_id && (await folderExists(token, project.drive_folder_id))) {
    return project.drive_folder_id;
  }

  let parent = clientFolder;
  let name = project.title;
  if (project.kind === "monthly" && project.period_month) {
    parent = await findOrCreateChild(token, clientFolder, "Entregas Mensais");
    name = monthLabel(project.period_month);
  } else if (project.kind === "project") {
    parent = await findOrCreateChild(token, clientFolder, "Projetos");
  }

  const folderId = await findOrCreateChild(token, parent, name);
  await supabase.from("projects").update({ drive_folder_id: folderId }).eq("id", project.id);
  return folderId;
}

// Busca uma subpasta pelo nome (só enxerga as criadas pelo app) e cria se não houver.
export async function findOrCreateChild(token: string, parentId: string, name: string) {
  const q = `'${parentId}' in parents and name = '${name.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=1`,
    { headers: { authorization: `Bearer ${token}` }, cache: "no-store" },
  );
  if (res.ok) {
    const { files } = (await res.json()) as { files: { id: string }[] };
    if (files[0]) return files[0].id;
  }
  return ensureFolder(token, null, name, parentId);
}
