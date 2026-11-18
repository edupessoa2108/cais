import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("font-heading text-2xl font-bold tracking-tight", className)}>
      cais<span className="text-sunset">.</span>
    </span>
  );
}
