const DRIVE = "https://www.googleapis.com/drive/v3";
export const FOLDER_MIME = "application/vnd.google-apps.folder";

export class DriveError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function driveFetch<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${DRIVE}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...init.headers },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new DriveError(body?.error?.message ?? `Google Drive respondeu ${res.status}.`, res.status);
  }
  return (res.status === 204 ? null : await res.json()) as T;
}

export async function createFolder(token: string, name: string, parentId?: string) {
  const { id } = await driveFetch<{ id: string }>(token, "/files?fields=id", {
    method: "POST",
    body: JSON.stringify({ name, mimeType: FOLDER_MIME, ...(parentId ? { parents: [parentId] } : {}) }),
  });
  return id;
}

// true se a pasta ainda existe e não está na lixeira.
export async function folderExists(token: string, id: string) {
  try {
    const f = await driveFetch<{ trashed: boolean }>(token, `/files/${encodeURIComponent(id)}?fields=trashed`);
    return !f.trashed;
  } catch (e) {
    if (e instanceof DriveError && e.status === 404) return false;
    throw e;
  }
}

export async function ensureFolder(token: string, currentId: string | null, name: string, parentId?: string) {
  if (currentId && (await folderExists(token, currentId))) return currentId;
  return createFolder(token, name, parentId);
}
