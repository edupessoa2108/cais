"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signInWithEmail } from "./actions";

export function EmailForm() {
  const [state, action, pending] = useActionState(signInWithEmail, null);

  return (
    <form action={action} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="email">E-mail</Label>
        <Input id="email" name="email" type="email" placeholder="voce@email.com" required />
      </div>
      <Button type="submit" variant="outline" className="h-11 w-full" disabled={pending}>
        {pending ? "Enviando..." : "Receber link de acesso"}
      </Button>
      {state && (
        <p className={`text-sm ${state.ok ? "text-success" : "text-destructive"}`} role="status">
          {state.message}
        </p>
      )}
    </form>
  );
}
