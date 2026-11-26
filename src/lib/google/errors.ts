import { jsonError } from "@/lib/auth";
import { GoogleAuthError } from "./auth";
import { DriveError } from "./drive";

// Traduz falhas do Google em respostas claras para a interface.
export function googleErrorResponse(e: unknown, context: string) {
  if (e instanceof GoogleAuthError) {
    return jsonError(
      e.code === "not_connected" ? "Conecte sua conta Google em Configurações." : e.message,
      e.code === "not_connected" ? 409 : 401,
    );
  }
  if (e instanceof DriveError) {
    if (e.status === 404) return jsonError("Arquivo ou pasta não encontrado no Drive (pode ter sido apagado).", 404);
    if (e.status === 403) return jsonError(`O Google Drive recusou a operação: ${e.message}`, 403);
    return jsonError(`Falha no Google Drive: ${e.message}`, 502);
  }
  console.error(`[${context}]`, e);
  return jsonError("Erro inesperado. Tente de novo.", 500);
}
