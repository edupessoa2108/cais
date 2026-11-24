import { cache } from "react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { Client } from "@/lib/types";

// `cache` evita buscar o mesmo cliente duas vezes (layout + página) na mesma requisição.
export const getClient = cache(async (id: string) => {
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("*").eq("id", id).maybeSingle<Client>();
  if (!data) notFound();
  return { client: data, supabase };
});
