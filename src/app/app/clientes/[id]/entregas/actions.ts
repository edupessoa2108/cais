"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getAccessToken, GoogleAuthError } from "@/lib/google/auth";
import { trashIfUploaded } from "@/lib/google/media";
import { monthLabel } from "@/lib/google/folders";
import { assignStoryGroups, reanalyzePending } from "@/lib/google/analyze";
import { naturalCompare } from "@/lib/portal-labels";
import { createAdminClient } from "@/lib/supabase/admin";
import { revokeFileShare, syncProjectSharing } from "@/lib/google/share";

export type ProjectFormState = { error: string } | null;

const createSchema = z
  .object({
    kind: z.enum(["monthly", "project", "single"]),
    title: z.string().trim().max(120),
    month: z.string().regex(/^\d{4}-\d{2}$/).or(z.literal("")),
    delivery_date: z.string().transform((v) => v || null).pipe(z.iso.date().nullable()),
  })
  .refine((d) => (d.kind === "monthly" ? d.month !== "" : d.title !== ""), {
    message: "Informe o mês (entrega mensal) ou o título (projeto).",
  });

export async function createProject(clientId: string, _: ProjectFormState, formData: FormData): Promise<ProjectFormState> {
  const parsed = createSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { kind, month, delivery_date } = parsed.data;
  const period_month = kind === "monthly" ? `${month}-01` : null;
  const title = period_month ? monthLabel(period_month) : parsed.data.title;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .insert({ client_id: clientId, kind, title, period_month, delivery_date })
    .select("id")
    .single();
  if (error) {
    return { error: error.code === "23505" ? "Já existe uma entrega para este mês." : "Não foi possível criar a entrega." };
  }

  revalidatePath(`/app/clientes/${clientId}/entregas`);
  redirect(`/app/clientes/${clientId}/entregas/${data.id}`);
}

const updateSchema = z.object({
  title: z.string().trim().min(1, "Dê um título à entrega.").max(120),
  status: z.enum(["planning", "production", "review", "delivered", "approved"]),
  delivery_date: z.string().transform((v) => v || null).pipe(z.iso.date().nullable()),
  description: z.string().trim().max(5000).transform((v) => v || null),
  presentation: z.enum(["", "social", "album", "files"]).transform((v) => v || null),
});

export type ActionResult = { error?: string; ok?: string };

// A publicação tem ação própria (etapa "Publicar"): salvar os dados nunca tira a entrega do ar.
export async function updateProject(clientId: string, projectId: string, _: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = updateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.from("projects").update(parsed.data).eq("id", projectId);
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath(`/app/clientes/${clientId}/entregas`, "layout");
  return { ok: "Informações salvas." };
}

/** Ajusta os links do Google Drive da entrega ao estado atual; devolve um aviso se algo falhar. */
async function syncSharing(projectId: string): Promise<string | null> {
  try {
    const r = await syncProjectSharing(createAdminClient(), projectId);
    return r.failed ? `${r.failed} arquivo(s) não puderam ter o link do Google Drive ajustado. Verifique se eles são seus no Drive.` : null;
  } catch (e) {
    console.error("[sync sharing]", e instanceof Error ? e.message : e);
    return "Não foi possível ajustar os links no Google Drive. Verifique a conexão com o Google em Configurações.";
  }
}

export async function setPublished(clientId: string, projectId: string, published: boolean): Promise<ActionResult> {
  const supabase = await createClient();
  // RLS: só atualiza (e devolve a linha) se a entrega for do profissional logado.
  const { data, error } = await supabase.from("projects").update({ published }).eq("id", projectId).select("id").maybeSingle();
  if (error || !data) return { error: "Não foi possível alterar a publicação." };
  const warning = await syncSharing(projectId);
  revalidatePath(`/app/clientes/${clientId}`, "layout");
  if (warning) return { error: warning };
  return {
    ok: published
      ? "Entrega publicada: o cliente já assiste e baixa direto do Google Drive."
      : "Entrega retirada do portal e links do Google Drive desativados.",
  };
}

// ---------- Capítulos ----------

const chapterSchema = z.object({
  title: z.string().trim().min(1, "Dê um título ao capítulo.").max(120),
  description: z.string().trim().max(2000).transform((v) => v || null),
});

export async function createChapters(clientId: string, projectId: string, titles: string[]): Promise<ActionResult> {
  const list = z.array(z.string().trim().min(1).max(120)).min(1).max(20).safeParse(titles);
  if (!list.success) return { error: "Dê um título ao capítulo." };
  const supabase = await createClient();
  const { data: last } = await supabase.from("chapters").select("position").eq("project_id", projectId).order("position", { ascending: false }).limit(1).maybeSingle();
  const start = (last?.position ?? -1) + 1;
  const { error } = await supabase.from("chapters").insert(list.data.map((title, i) => ({ project_id: projectId, title, position: start + i })));
  if (error) return { error: "Não foi possível criar o capítulo." };
  revalidatePath(`/app/clientes/${clientId}/entregas`, "layout");
  return { ok: list.data.length > 1 ? "Capítulos criados." : "Capítulo criado." };
}

export async function updateChapter(clientId: string, chapterId: string, _: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = chapterSchema.safeParse({ title: formData.get("title") ?? "", description: formData.get("description") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.from("chapters").update(parsed.data).eq("id", chapterId);
  if (error) return { error: "Não foi possível salvar o capítulo." };
  revalidatePath(`/app/clientes/${clientId}/entregas`, "layout");
  return { ok: "Capítulo salvo." };
}

// Os materiais do capítulo voltam para "Sem capítulo" (nada é apagado).
export async function deleteChapter(clientId: string, chapterId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("chapters").delete().eq("id", chapterId);
  if (error) return { error: "Não foi possível excluir o capítulo." };
  revalidatePath(`/app/clientes/${clientId}/entregas`, "layout");
  return {};
}

export async function moveChapter(clientId: string, projectId: string, chapterId: string, dir: -1 | 1) {
  const supabase = await createClient();
  const { data: list } = await supabase.from("chapters").select("id").eq("project_id", projectId).order("position").order("created_at");
  const order = (list ?? []).map((c) => c.id);
  const idx = order.indexOf(chapterId);
  if (idx < 0 || !order[idx + dir]) return;
  [order[idx], order[idx + dir]] = [order[idx + dir], order[idx]];
  await Promise.all(order.map((id, position) => supabase.from("chapters").update({ position }).eq("id", id)));
  revalidatePath(`/app/clientes/${clientId}/entregas`, "layout");
}

/** Move um material para um capítulo (ou para "Sem capítulo"); ele entra no fim da lista. */
export async function setMediaChapter(clientId: string, fileId: string, chapterId: string | null): Promise<ActionResult> {
  if (chapterId !== null && !z.uuid().safeParse(chapterId).success) return { error: "Capítulo inválido." };
  const supabase = await createClient();
  const { data: file } = await supabase.from("media_files").select("project_id").eq("id", fileId).maybeSingle();
  if (!file) return { error: "Arquivo não encontrado." };
  if (chapterId) {
    const { data: ch } = await supabase.from("chapters").select("project_id").eq("id", chapterId).maybeSingle();
    if (ch?.project_id !== file.project_id) return { error: "Capítulo inválido." };
  }
  const { data: last } = await supabase.from("media_files").select("position").eq("project_id", file.project_id).order("position", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase
    .from("media_files")
    .update({ chapter_id: chapterId, position: (last?.position ?? 0) + 1 })
    .eq("id", fileId);
  if (error) return { error: "Não foi possível mover o material." };
  revalidatePath(`/app/clientes/${clientId}/entregas`, "layout");
  return {};
}

// Remove a entrega da plataforma. As pastas e arquivos no Drive são mantidos (com os links revogados).
export async function deleteProject(clientId: string, projectId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("projects").update({ published: false }).eq("id", projectId).select("id").maybeSingle();
  if (data) await syncSharing(projectId);
  await supabase.from("projects").delete().eq("id", projectId);
  revalidatePath(`/app/clientes/${clientId}/entregas`);
  redirect(`/app/clientes/${clientId}/entregas`);
}

const mediaSchema = z.object({
  category: z.enum(["video", "photo", "cover", "story", "other"]).optional(),
  visible: z.boolean().optional(),
});

export async function updateMedia(clientId: string, fileId: string, patch: z.infer<typeof mediaSchema>) {
  const parsed = mediaSchema.safeParse(patch);
  if (!parsed.success) return;
  const supabase = await createClient();
  const { data } = await supabase.from("media_files").update(parsed.data).eq("id", fileId).select("project_id").maybeSingle();
  // Ocultar do portal também desativa o link do Drive (e mostrar volta a ativar).
  if (data && parsed.data.visible !== undefined) await syncSharing(data.project_id);
  revalidatePath(`/app/clientes/${clientId}/entregas`, "layout");
}

async function ownerFile(fileId: string) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const { data: file } = await supabase
    .from("media_files")
    .select("id, client_id, project_id, version")
    .eq("id", fileId)
    .maybeSingle();
  return file && claims?.claims ? { supabase, file, ownerId: claims.claims.sub } : null;
}

// Resposta do profissional: entra no histórico do arquivo (visível no portal).
export async function replyFeedback(clientId: string, fileId: string, formData: FormData): Promise<{ error?: string }> {
  const message = z.string().trim().min(1).max(5000).safeParse(formData.get("message"));
  if (!message.success) return { error: "Escreva a resposta." };
  const ctx = await ownerFile(fileId);
  if (!ctx) return { error: "Arquivo não encontrado." };
  const { error } = await ctx.supabase.from("feedbacks").insert({
    owner_id: ctx.ownerId,
    client_id: ctx.file.client_id,
    project_id: ctx.file.project_id,
    file_id: fileId,
    kind: "comment",
    author_role: "owner",
    version: ctx.file.version,
    message: message.data,
    read_at: new Date().toISOString(),
  });
  if (error) return { error: "Não foi possível enviar a resposta." };
  await ctx.supabase.from("feedbacks").update({ read_at: new Date().toISOString() }).eq("file_id", fileId).is("read_at", null);
  revalidatePath(`/app/clientes/${clientId}`, "layout");
  return {};
}

export async function markInRevision(clientId: string, fileId: string) {
  const ctx = await ownerFile(fileId);
  if (!ctx) return;
  await ctx.supabase.from("media_files").update({ review_status: "in_revision" }).eq("id", fileId);
  await ctx.supabase.from("feedbacks").insert({
    owner_id: ctx.ownerId,
    client_id: ctx.file.client_id,
    project_id: ctx.file.project_id,
    file_id: fileId,
    kind: "in_revision",
    author_role: "owner",
    version: ctx.file.version,
    read_at: new Date().toISOString(),
  });
  await ctx.supabase.from("feedbacks").update({ read_at: new Date().toISOString() }).eq("file_id", fileId).is("read_at", null);
  revalidatePath(`/app/clientes/${clientId}`, "layout");
}

// ---------- Apresentação no portal (ajustes sobre a organização automática) ----------

const presentationSchema = z.object({
  manual_format: z.enum(["feed", "story", "reel", "highlight", "other"]).nullable().optional(),
  title: z.string().trim().max(200).nullable().optional(),
  caption: z.string().trim().max(2000).nullable().optional(),
  featured: z.boolean().optional(),
  story_group_id: z.uuid().nullable().optional(),
});

export async function updatePresentation(clientId: string, fileId: string, patch: z.infer<typeof presentationSchema>) {
  const parsed = presentationSchema.safeParse(patch);
  if (!parsed.success) return { error: "Dados inválidos." };
  const d = { ...parsed.data };
  if (d.title === "") d.title = null;
  if (d.caption === "") d.caption = null;
  const supabase = await createClient();
  const { data: file } = await supabase.from("media_files").select("project_id").eq("id", fileId).maybeSingle();
  if (!file) return { error: "Arquivo não encontrado." };
  if (d.story_group_id) {
    const { data: g } = await supabase.from("story_groups").select("project_id").eq("id", d.story_group_id).maybeSingle();
    if (g?.project_id !== file.project_id) return { error: "Grupo inválido." };
  }
  const { error } = await supabase.from("media_files").update(d).eq("id", fileId);
  if (error) return { error: "Não foi possível salvar." };
  // Virou story sem grupo? Entra no grupo automático da entrega.
  if (d.manual_format === "story") await assignStoryGroups(supabase, file.project_id);
  revalidatePath(`/app/clientes/${clientId}/entregas`, "layout");
  return {};
}

/** Troca a posição com o vizinho do mesmo capítulo (ordem de exibição no portal). */
export async function moveMedia(clientId: string, projectId: string, fileId: string, dir: -1 | 1) {
  const supabase = await createClient();
  const { data: files } = await supabase
    .from("media_files")
    .select("id, name, position, chapter_id")
    .eq("project_id", projectId)
    .order("position")
    .order("created_at");
  if (!files) return;
  files.sort((a, b) => a.position - b.position || naturalCompare(a.name, b.name)); // mesma ordem da tela
  const me = files.find((f) => f.id === fileId);
  if (!me) return;
  const siblings = files.filter((f) => f.chapter_id === me.chapter_id);
  const swap = siblings[siblings.indexOf(me) + dir];
  if (!swap) return;
  // Normaliza as posições (0..n) e troca as duas.
  const order = files.map((f) => f.id);
  const idx = order.indexOf(me.id);
  const other = order.indexOf(swap.id);
  [order[idx], order[other]] = [order[other], order[idx]];
  await Promise.all(order.map((id, position) => supabase.from("media_files").update({ position }).eq("id", id)));
  revalidatePath(`/app/clientes/${clientId}/entregas`, "layout");
}

export async function createStoryGroup(clientId: string, projectId: string, formData: FormData) {
  const title = z.string().trim().min(1).max(60).safeParse(formData.get("title"));
  if (!title.success) return;
  const supabase = await createClient();
  await supabase.from("story_groups").insert({ project_id: projectId, title: title.data, auto: false, position: Date.now() % 1_000_000 });
  revalidatePath(`/app/clientes/${clientId}/entregas`, "layout");
}

export async function renameStoryGroup(clientId: string, groupId: string, formData: FormData) {
  const title = z.string().trim().min(1).max(60).safeParse(formData.get("title"));
  if (!title.success) return;
  const supabase = await createClient();
  await supabase.from("story_groups").update({ title: title.data, auto: false }).eq("id", groupId);
  revalidatePath(`/app/clientes/${clientId}/entregas`, "layout");
}

export async function setGroupCover(clientId: string, groupId: string, fileId: string) {
  const supabase = await createClient();
  await supabase.from("story_groups").update({ cover_file_id: fileId }).eq("id", groupId);
  revalidatePath(`/app/clientes/${clientId}/entregas`, "layout");
}

export async function deleteStoryGroup(clientId: string, groupId: string) {
  const supabase = await createClient();
  await supabase.from("story_groups").delete().eq("id", groupId);
  revalidatePath(`/app/clientes/${clientId}/entregas`, "layout");
}

/** Relê no Drive os arquivos ainda sem dimensões/duração (vídeos que terminaram de processar). */
export async function reanalyzeProject(clientId: string, projectId: string) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return;
  try {
    const token = await getAccessToken(claims.claims.sub);
    await reanalyzePending(supabase, token, projectId, 50);
  } catch (e) {
    console.error("[reanalyze]", e);
  }
  revalidatePath(`/app/clientes/${clientId}/entregas`, "layout");
}

export async function deleteMedia(clientId: string, fileId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const { data: file } = await supabase
    .from("media_files")
    .select("id, drive_file_id, source, share_permission_id, cover_drive_id")
    .eq("id", fileId)
    .maybeSingle();
  if (!file || !claims?.claims) return { error: "Arquivo não encontrado." };

  try {
    // Arquivo escolhido do Drive continua com o profissional: o link público precisa sair antes.
    await revokeFileShare(createAdminClient(), claims.claims.sub, file);
    const token = await getAccessToken(claims.claims.sub);
    if (file.source === "upload") await trashIfUploaded(token, file);
    if (file.cover_drive_id) await trashIfUploaded(token, { drive_file_id: file.cover_drive_id, source: "upload" });
  } catch (e) {
    if (!(e instanceof GoogleAuthError)) console.error("[deleteMedia]", e);
    return { error: "Não foi possível mover o arquivo para a lixeira do Drive. Verifique a conexão com o Google." };
  }

  await supabase.from("media_files").delete().eq("id", fileId);
  revalidatePath(`/app/clientes/${clientId}/entregas`, "layout");
  return {};
}
