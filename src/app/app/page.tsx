import type { Metadata } from "next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Início" };

const blocks = ["Tarefas de hoje", "Próximos compromissos", "Entregas pendentes", "Feedbacks novos"];

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="text-3xl font-semibold">Bom dia 👋</h1>
        <p className="text-muted-foreground">Aqui está o resumo do seu dia.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {blocks.map((title) => (
          <Card key={title}>
            <CardHeader>
              <CardTitle className="font-heading">{title}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">Nada por aqui ainda.</CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
