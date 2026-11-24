import { Badge } from "@/components/ui/badge";
import { CheckButton, DeleteButton } from "@/components/check-button";
import { formatDate, isOverdue } from "@/lib/format";
import { PRIORITY_LABEL, type Task } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  tasks: Task[];
  onToggle?: (task: Task) => () => Promise<void>;
  onDelete?: (task: Task) => () => Promise<void>;
};

const PRIORITY_STYLE = {
  low: "bg-muted text-muted-foreground",
  medium: "bg-accent text-accent-foreground",
  high: "bg-sunset/15 text-sunset",
};

export function TaskList({ tasks, onToggle, onDelete }: Props) {
  if (!tasks.length) return <p className="py-4 text-sm text-muted-foreground">Nada pendente.</p>;
  return (
    <ul className="divide-y">
      {tasks.map((t) => {
        const overdue = isOverdue(t.due_at, t.done);
        return (
          <li key={t.id} className="flex items-center gap-3 py-2.5">
            {onToggle && <CheckButton done={t.done} action={onToggle(t)} />}
            <div className="min-w-0 flex-1">
              <p className={cn("truncate", t.done && "text-muted-foreground line-through")}>{t.title}</p>
              {t.due_at && (
                <p className={cn("text-xs", overdue ? "font-medium text-destructive" : "text-muted-foreground")}>
                  {overdue ? "Atrasado · " : ""}
                  {formatDate(t.due_at, true)}
                </p>
              )}
            </div>
            <Badge className={PRIORITY_STYLE[t.priority]}>{PRIORITY_LABEL[t.priority]}</Badge>
            {onDelete && <DeleteButton label="Apagar tarefa" action={onDelete(t)} />}
          </li>
        );
      })}
    </ul>
  );
}
