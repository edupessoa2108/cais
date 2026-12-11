export type DeliveryMode = "monthly" | "project" | "single";
export type Priority = "low" | "medium" | "high";
export type ContractType = "recurring" | "project" | "single";
export type PaymentStatus = "paid" | "pending" | "overdue";
export type RelationshipStatus = "lead" | "active" | "paused" | "ended";

export type Client = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  accent_color: string;
  logo_path: string | null;
  cover_path: string | null;
  delivery_mode: DeliveryMode;
  contact_name: string | null;
  whatsapp: string | null;
  contract_type: ContractType;
  start_date: string | null;
  contract_value: number | null;
  payment_status: PaymentStatus;
  general_notes: string | null;
  relationship_status: RelationshipStatus;
  drive_folder_id: string | null;
  portal_slug: string | null;
  portal_enabled: boolean;
  portal_welcome: string | null;
  created_at: string;
};

export type ProjectKind = "monthly" | "project" | "single";
export type ProjectStatus = "planning" | "production" | "review" | "delivered" | "approved";

export type Project = {
  id: string;
  client_id: string;
  kind: ProjectKind;
  title: string;
  description: string | null;
  period_month: string | null;
  delivery_date: string | null;
  status: ProjectStatus;
  published: boolean;
  presentation: "social" | "album" | "files" | null;
  /** Capa da entrega no portal ("drive:<id>"). */
  cover_path: string | null;
  drive_folder_id: string | null;
  position: number;
  created_at: string;
};

export type MediaCategory = "video" | "photo" | "cover" | "story" | "other";

export type MediaFile = {
  id: string;
  client_id: string;
  project_id: string;
  drive_file_id: string;
  name: string;
  mime_type: string;
  size_bytes: number | null;
  category: MediaCategory;
  source: "upload" | "picker";
  status: "active" | "missing";
  visible: boolean;
  review_status: ReviewStatus;
  version: number;
  created_at: string;
  width: number | null;
  height: number | null;
  duration_ms: number | null;
  video_codec: string | null;
  auto_format: PresentationFormat;
  auto_confident: boolean;
  manual_format: PresentationFormat | null;
  title: string | null;
  caption: string | null;
  cover_path: string | null;
  cover_drive_id: string | null;
  share_permission_id: string | null;
  featured: boolean;
  story_group_id: string | null;
  chapter_id: string | null;
  position: number;
};

export type Chapter = { id: string; title: string; description: string | null; position: number };

export type PresentationFormat = "feed" | "story" | "reel" | "highlight" | "other";
export type StoryGroup = { id: string; title: string; cover_file_id: string | null; auto: boolean; position: number };

export type ReviewStatus = "pending" | "approved" | "changes_requested" | "in_revision" | "revision_done";
export type FeedbackKind = "comment" | "approved" | "changes_requested" | "in_revision" | "new_version";

export type Feedback = {
  id: string;
  file_id: string | null;
  project_id: string;
  kind: FeedbackKind;
  message: string | null;
  author_name: string | null;
  author_role: "client" | "owner";
  version: number;
  created_at: string;
  read_at: string | null;
};

export type MediaVersion = {
  id: string;
  file_id: string;
  version: number;
  name: string;
  mime_type: string;
  size_bytes: number | null;
  created_at: string;
};

export const REVIEW_LABEL: Record<ReviewStatus, string> = {
  pending: "Aguardando avaliação",
  approved: "Aprovado",
  changes_requested: "Ajustes solicitados",
  in_revision: "Em revisão",
  revision_done: "Revisão concluída",
};

export const REVIEW_STYLE: Record<ReviewStatus, string> = {
  pending: "bg-neutral-100 text-neutral-700",
  approved: "bg-emerald-50 text-emerald-700",
  changes_requested: "bg-amber-50 text-amber-800",
  in_revision: "bg-sky-50 text-sky-700",
  revision_done: "bg-violet-50 text-violet-700",
};

export const FEEDBACK_LABEL: Record<FeedbackKind, string> = {
  comment: "Comentário",
  approved: "Aprovou",
  changes_requested: "Pediu ajustes",
  in_revision: "Em revisão",
  new_version: "Nova versão enviada",
};

export type ChecklistItem = { id: string; label: string; done: boolean; position: number };
export type ChecklistTemplate = { id: string; name: string; items: string[] };
export type Note = { id: string; content: string; created_at: string };
export type TaskStatus = "todo" | "doing" | "done";
export type ChecklistEntry = { label: string; done: boolean };

export type Task = {
  id: string;
  client_id: string | null;
  title: string;
  due_at: string | null;
  priority: Priority;
  done: boolean;
  status?: TaskStatus;
};

export type TaskFull = Task & {
  description: string | null;
  status: TaskStatus;
  project_id: string | null;
  event_id: string | null;
  checklist: ChecklistEntry[];
  created_at: string;
  completed_at: string | null;
};

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "A fazer",
  doing: "Em andamento",
  done: "Concluída",
};

export type EventKind = "shoot" | "meeting" | "delivery" | "personal" | "other";

export type CalendarEvent = {
  id: string;
  google_event_id: string | null;
  kind: EventKind;
  title: string;
  description: string | null;
  location: string | null;
  starts_at: string;
  ends_at: string;
  all_day: boolean;
  origin: "platform" | "google";
  status: string;
  can_edit: boolean;
  html_link: string | null;
  client_id: string | null;
  project_id: string | null;
};

export const EVENT_KIND_LABEL: Record<EventKind, string> = {
  shoot: "Captação",
  meeting: "Reunião",
  delivery: "Entrega",
  personal: "Pessoal",
  other: "Outro",
};

export const EVENT_KIND_STYLE: Record<EventKind, string> = {
  shoot: "bg-sunset/15 text-sunset border-sunset/40",
  meeting: "bg-sky-50 text-sky-800 border-sky-200",
  delivery: "bg-emerald-50 text-emerald-800 border-emerald-200",
  personal: "bg-violet-50 text-violet-800 border-violet-200",
  other: "bg-neutral-100 text-neutral-700 border-neutral-200",
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: "Baixa",
  medium: "Média",
  high: "Alta",
};

export const DELIVERY_MODE_LABEL: Record<DeliveryMode, string> = {
  monthly: "Entregas mensais",
  project: "Por projeto",
  single: "Projeto único",
};

export const CONTRACT_LABEL: Record<ContractType, string> = {
  recurring: "Recorrente",
  project: "Por projeto",
  single: "Avulso",
};

export const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  paid: "Em dia",
  pending: "Pendente",
  overdue: "Atrasado",
};

export const RELATIONSHIP_LABEL: Record<RelationshipStatus, string> = {
  lead: "Negociação",
  active: "Ativo",
  paused: "Pausado",
  ended: "Encerrado",
};

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  planning: "Planejamento",
  production: "Em produção",
  review: "Em revisão",
  delivered: "Entregue",
  approved: "Aprovado",
};

export const CATEGORY_LABEL: Record<MediaCategory, string> = {
  video: "Vídeo",
  photo: "Foto",
  cover: "Capa",
  story: "Story",
  other: "Outro",
};
