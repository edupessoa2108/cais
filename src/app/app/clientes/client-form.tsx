"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CONTRACT_LABEL, PAYMENT_LABEL, RELATIONSHIP_LABEL, type Client } from "@/lib/types";
import type { FormState } from "./actions";
import { ImageField } from "./image-field";

const selectClass = "h-10 w-full rounded-lg border bg-white px-3 text-sm";

function Select({ name, label, options, value }: {
  name: string;
  label: string;
  options: Record<string, string>;
  value: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <select id={name} name={name} defaultValue={value} className={selectClass}>
        {Object.entries(options).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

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
          <Label htmlFor="name">Nome ou empresa *</Label>
          <Input id="name" name="name" required maxLength={120} defaultValue={client?.name} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="contact_name">Responsável</Label>
          <Input id="contact_name" name="contact_name" maxLength={120} defaultValue={client?.contact_name ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">E-mail</Label>
          <Input id="email" name="email" type="email" defaultValue={client?.email ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">Telefone</Label>
          <Input id="phone" name="phone" type="tel" defaultValue={client?.phone ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="whatsapp">WhatsApp</Label>
          <Input id="whatsapp" name="whatsapp" type="tel" maxLength={30} defaultValue={client?.whatsapp ?? ""} />
        </div>
      </div>

      <fieldset className="grid gap-4 rounded-xl border bg-white p-4 sm:grid-cols-2">
        <legend className="px-1 text-sm font-medium">Contrato e pagamento (privado)</legend>
        <Select name="contract_type" label="Tipo de contrato" options={CONTRACT_LABEL} value={client?.contract_type ?? "recurring"} />
        <div className="space-y-1.5">
          <Label htmlFor="start_date">Data de início</Label>
          <Input id="start_date" name="start_date" type="date" defaultValue={client?.start_date ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="contract_value">Valor contratado (R$)</Label>
          <Input
            id="contract_value"
            name="contract_value"
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            defaultValue={client?.contract_value ?? ""}
          />
        </div>
        <Select name="payment_status" label="Situação do pagamento" options={PAYMENT_LABEL} value={client?.payment_status ?? "pending"} />
        <Select name="relationship_status" label="Status do relacionamento" options={RELATIONSHIP_LABEL} value={client?.relationship_status ?? "active"} />
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="general_notes">Observações gerais</Label>
          <Textarea id="general_notes" name="general_notes" maxLength={5000} rows={3} defaultValue={client?.general_notes ?? ""} />
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Modelo de entrega padrão</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { value: "monthly", title: "Entregas mensais", desc: "Uma pasta por mês (ex: Janeiro 2027)" },
            { value: "project", title: "Por projeto", desc: "Uma pasta por campanha (ex: Campanha de Natal)" },
            { value: "single", title: "Projeto único", desc: "Um trabalho pontual com um só link" },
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
