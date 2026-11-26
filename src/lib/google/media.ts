import { DriveError, driveFetch } from "./drive";

// Arquivos enviados pela plataforma vão para a lixeira do Drive (recuperáveis por 30 dias).
// Arquivos escolhidos no Picker são do profissional: só saem da plataforma, nunca do Drive.
export async function trashIfUploaded(token: string, file: { drive_file_id: string; source: string }) {
  if (file.source !== "upload") return;
  try {
    await driveFetch(token, `/files/${encodeURIComponent(file.drive_file_id)}?fields=id`, {
      method: "PATCH",
      body: JSON.stringify({ trashed: true }),
    });
  } catch (e) {
    if (!(e instanceof DriveError && e.status === 404)) throw e;
  }
}
