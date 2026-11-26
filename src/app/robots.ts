import type { MetadataRoute } from "next";

// Portais e painel nunca devem aparecer em buscadores.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: ["/app", "/cliente", "/api"] } };
}
