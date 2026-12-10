import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    // O ponto é só decorativo (CSS): o nome do app, para leitores e verificações, é "cais".
    <span className={cn("font-heading text-2xl font-bold tracking-tight after:text-sunset after:content-['.']", className)}>cais</span>
  );
}
