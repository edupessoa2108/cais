"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Client } from "@/lib/types";
import type { FormState } from "./actions";
import { ImageField } from "./image-field";

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  client?: Client;
};

export function ClientForm({ action, client }: Props) {
  const [state, formAction, pending] = useActionState(action, null);

  return (
    <form action={formAction} className="space-y-6">
      <ImageField name="cover_path" label="Imagem de capa" defaultPath={client?.cover_path ?? null} className="h-40" />

      <div className="flex items-end gap-4">
        <ImageField name="logo_path" label="Logo" defaultPath={client?.logo_path ?? null} className="size-24" />
        <div className="space-y-1.5">
          <Label htmlFor="accent_color">Cor de destaque</Label>
          <input
            id="accent_color"
            name="accent_color"
            type="color"
            defaultValue={client?.accent_color ?? "#FF6B3D"}
            className="h-10 w-16 cursor-pointer rounded-lg border bg-white p-1"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="name">Nome *</Label>
          <Input id="name" name="name" required maxLength={120} defaultValue={client?.name} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">E-mail</Label>
          <Input id="email" name="email" type="email" defaultValue={client?.email ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">Telefone</Label>
          <Input id="phone" name="phone" type="tel" defaultValue={client?.phone ?? ""} />
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Modelo de entrega</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { value: "monthly", title: "Recorrente", desc: "Pastas por mês (ex: Novembro 2026)" },
            { value: "project", title: "Por projeto", desc: "Pastas por campanha (ex: Campanha de Natal)" },
          ].map((opt) => (
            <label
              key={opt.value}
              className="flex cursor-pointer gap-3 rounded-xl border bg-white p-4 has-checked:border-primary has-checked:ring-1 has-checked:ring-primary"
            >
              <input
                type="radio"
                name="delivery_mode"
                value={opt.value}
                defaultChecked={(client?.delivery_mode ?? "monthly") === opt.value}
                className="mt-1 accent-primary"
              />
              <span>
                <span className="block font-medium">{opt.title}</span>
                <span className="text-sm text-muted-foreground">{opt.desc}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}

      <Button type="submit" disabled={pending} className="h-11 bg-sunset px-6 text-white hover:bg-sunset/90">
        {pending ? "Salvando..." : "Salvar cliente"}
      </Button>
    </form>
  );
}
