import { Figtree, Newsreader } from "next/font/google";

// Tipografia própria do portal do cliente (bem diferente do painel interno).
// Compartilhada com a prévia de aparência nas configurações do portal.
export const portalUi = Figtree({ subsets: ["latin"], variable: "--font-portal-ui" });
export const portalSerif = Newsreader({ subsets: ["latin"], variable: "--font-portal-serif", style: ["normal", "italic"] });
export const portalFontVars = `${portalUi.variable} ${portalSerif.variable}`;
