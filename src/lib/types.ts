export type DeliveryMode = "monthly" | "project";
export type Priority = "low" | "medium" | "high";

export type Client = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  accent_color: string;
  logo_path: string | null;
  cover_path: string | null;
  delivery_mode: DeliveryMode;
  created_at: string;
};

export type ChecklistItem = { id: string; label: string; done: boolean; position: number };
export type ChecklistTemplate = { id: string; name: string; items: string[] };
export type Note = { id: string; content: string; created_at: string };
export type Task = {
  id: string;
  client_id: string | null;
  title: string;
  due_at: string | null;
  priority: Priority;
  done: boolean;
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: "Baixa",
  medium: "Média",
  high: "Alta",
};
