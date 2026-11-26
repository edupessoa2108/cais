"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function markAllRead() {
  const supabase = await createClient();
  const now = new Date().toISOString();
  await Promise.all([
    supabase.from("notifications").update({ read_at: now }).is("read_at", null),
    supabase.from("feedbacks").update({ read_at: now }).is("read_at", null),
  ]);
  revalidatePath("/app", "layout");
}
