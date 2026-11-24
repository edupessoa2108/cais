import { Check, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** Caixa de seleção que funciona como formulário (sem JavaScript no cliente). */
export function CheckButton({ done, action }: { done: boolean; action: () => Promise<void> }) {
  return (
    <form action={action}>
      <button
        aria-label={done ? "Marcar como pendente" : "Marcar como feito"}
        className={cn(
          "flex size-5 items-center justify-center rounded-md border-2 transition-colors",
          done ? "border-success bg-success text-white" : "border-muted-foreground/40 hover:border-primary",
        )}
      >
        {done && <Check className="size-3.5" strokeWidth={3} />}
      </button>
    </form>
  );
}

export function DeleteButton({ action, label }: { action: () => Promise<void>; label: string }) {
  return (
    <form action={action}>
      <button
        aria-label={label}
        className="rounded-md p-1.5 text-muted-foreground opacity-60 hover:bg-destructive/10 hover:text-destructive hover:opacity-100"
      >
        <Trash2 className="size-4" />
      </button>
    </form>
  );
}
