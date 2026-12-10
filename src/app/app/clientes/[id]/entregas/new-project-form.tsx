"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { DeliveryMode } from "@/lib/types";
import type { ProjectFormState } from "./actions";

const KINDS: { value: DeliveryMode; label: string }[] = [
  { value: "monthly", label: "Entrega mensal" },
  { value: "project", label: "Projeto / campanha" },
  { value: "single", label: "Projeto único" },
];

export function NewProjectForm({
  action,
  defaultKind,
}: {
  action: (state: ProjectFormState, formData: FormData) => Promise<ProjectFormState>;
  defaultKind: DeliveryMode;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [kind, setKind] = useState(defaultKind);

  return (
    <form action={formAction} className="space-y-4 rounded-xl border bg-white p-4">
      <div className="space-y-1">
        <p className="font-heading font-semibold">Nova entrega</p>
        <p className="text-sm text-muted-foreground">
          Dê um nome e crie. Na próxima tela você adiciona os materiais (do computador ou do Google Drive), organiza em capítulos,
          confere como o cliente vai ver e publica.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <label
            key={k.value}
            className="cursor-pointer rounded-lg border px-3 py-1.5 text-sm has-checked:border-sunset has-checked:bg-sunset/10"
          >
            <input
              type="radio"
              name="kind"
              value={k.value}
              checked={kind === k.value}
              onChange={() => setKind(k.value)}
              className="sr-only"
            />
            {k.label}
          </label>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {kind === "monthly" ? (
          <div className="space-y-1.5">
            <Label htmlFor="month">Mês</Label>
            <Input id="month" name="month" type="month" required />
            <input type="hidden" name="title" value="" />
          </div>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="title">Título</Label>
            <Input id="title" name="title" required maxLength={120} placeholder="Ex: Campanha de Natal" />
            <input type="hidden" name="month" value="" />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="delivery_date">Data de entrega</Label>
          <Input id="delivery_date" name="delivery_date" type="date" />
        </div>
      </div>
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={pending} className="bg-sunset text-white hover:bg-sunset/90">
        {pending ? "Criando..." : "Criar entrega"}
      </Button>
    </form>
  );
}
