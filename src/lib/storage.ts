import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

const UPLOAD_DIR = path.join(process.cwd(), "uploads");
const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB
const SUPABASE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || "officeflow-files";

const BLOCKED_EXTENSIONS = new Set([
  ".exe",
  ".bat",
  ".cmd",
  ".sh",
  ".ps1",
  ".msi",
  ".dll",
  ".vbs",
  ".scr",
]);

function isSupabaseStorageConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export function validateUploadFile(filename: string, size: number) {
  if (size <= 0 || size > MAX_FILE_SIZE) {
    return {
      valid: false,
      error: `File size must be between 1 byte and ${MAX_FILE_SIZE / (1024 * 1024)} MB.`,
    };
  }
  const ext = path.extname(filename).toLowerCase();
  if (BLOCKED_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: `Executable file type (${ext}) is not permitted.`,
    };
  }
  return { valid: true, error: null };
}

export async function saveUploadedFile(
  companyId: string,
  originalName: string,
  buffer: Buffer,
  mimeType = "application/octet-stream"
): Promise<{ storageKey: string }> {
  const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const uniquePrefix = crypto.randomBytes(8).toString("hex");
  const cleanCompany = companyId.replace(/[^a-zA-Z0-9_-]/g, "");
  const storageKey = `${cleanCompany}/${uniquePrefix}-${safeName}`;

  if (isSupabaseStorageConfigured()) {
    const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/${SUPABASE_BUCKET}/${storageKey}`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
        "Content-Type": mimeType,
        "x-upsert": "true",
      },
      body: new Uint8Array(buffer),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Supabase Storage upload failed: ${errText}`);
    }
    return { storageKey: `supabase:${storageKey}` };
  }

  const companyDir = path.join(UPLOAD_DIR, cleanCompany);
  await fs.mkdir(companyDir, { recursive: true });
  const fullPath = path.join(UPLOAD_DIR, storageKey);
  await fs.writeFile(fullPath, buffer);
  return { storageKey };
}

export async function readUploadedFile(storageKey: string): Promise<Buffer | null> {
  if (storageKey.startsWith("supabase:") && isSupabaseStorageConfigured()) {
    const objectKey = storageKey.slice("supabase:".length);
    const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/${SUPABASE_BUCKET}/${objectKey}`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
      },
    });
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  }

  const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.join(UPLOAD_DIR, normalized);
  if (!fullPath.startsWith(UPLOAD_DIR)) {
    return null;
  }
  try {
    return await fs.readFile(fullPath);
  } catch {
    return null;
  }
}

export async function deleteUploadedFile(storageKey: string): Promise<void> {
  if (storageKey.startsWith("supabase:") && isSupabaseStorageConfigured()) {
    const objectKey = storageKey.slice("supabase:".length);
    const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/${SUPABASE_BUCKET}/${objectKey}`;
    await fetch(url, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
      },
    }).catch(() => {});
    return;
  }

  const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.join(UPLOAD_DIR, normalized);
  if (!fullPath.startsWith(UPLOAD_DIR)) return;
  try {
    await fs.unlink(fullPath);
  } catch {
    // ignore missing file
  }
}
