import { portalFontVars } from "../portal-fonts";

export default function PortalLayout({ children }: LayoutProps<"/cliente">) {
  return <div className={`${portalFontVars} portal min-h-screen`}>{children}</div>;
}
