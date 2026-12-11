import type { CSSProperties } from "react";

// Aparência do portal do cliente (sem dependências de servidor: usada também na prévia do painel).

// Padrão escuro (Grafite): visual de galeria premium. "Névoa" continua disponível para fundo claro.
export const DEFAULT_BG = "#1e1e1e";

export const PORTAL_PRESETS = [
  { name: "Névoa", bg: "#eceef1" },
  { name: "Areia", bg: "#f2ede4" },
  { name: "Papel", bg: "#fbfaf7" },
  { name: "Grafite", bg: "#1e1e1e" },
  { name: "Noite", bg: "#0f1115" },
  { name: "Musgo", bg: "#1f241e" },
] as const;

export type PortalFont = "serif" | "sans";

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (rgb: number[]) => `#${rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: string, b: string, t: number) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * t));

/** Luminância relativa (WCAG): define se o texto deve ser claro ou escuro. */
function luminance(h: string) {
  const [r, g, b] = hex(h).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function isDark(bg: string) {
  return luminance(bg) < 0.25;
}

/** Variáveis CSS do tema: fundo, texto, texto secundário e cartões. */
export function portalTheme(bg: string | null, font: PortalFont = "serif"): CSSProperties {
  const base = bg && /^#[0-9a-f]{6}$/i.test(bg) ? bg : DEFAULT_BG;
  const dark = isDark(base);
  const vars: Record<string, string> = dark
    ? { "--p-bg": base, "--p-fg": "#f1efea", "--p-muted": "#a4a29c", "--p-card": mix(base, "#ffffff", 0.07) }
    : { "--p-bg": base, "--p-fg": "#22252a", "--p-muted": "#767c86", "--p-card": base === "#eceef1" ? "#ffffff" : mix(base, "#ffffff", 0.6) };
  if (font === "sans") vars["--font-portal-serif"] = "var(--font-portal-ui)";
  return { ...vars, colorScheme: dark ? "dark" : "light" } as CSSProperties;
}
