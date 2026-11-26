import { Figtree, Newsreader } from "next/font/google";

// Tipografia própria do portal: bem diferente do painel interno.
const ui = Figtree({ subsets: ["latin"], variable: "--font-portal-ui" });
const serif = Newsreader({ subsets: ["latin"], variable: "--font-portal-serif", style: ["normal", "italic"] });

export default function PortalLayout({ children }: LayoutProps<"/cliente">) {
  return <div className={`${ui.variable} ${serif.variable} portal min-h-screen`}>{children}</div>;
}
