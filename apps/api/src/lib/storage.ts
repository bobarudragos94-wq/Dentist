import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

// Storage abstraction - supports S3-compatible or local filesystem (dev)

interface StorageResult {
  key: string;
  url: string;
}

function getStorageType(): 'supabase' | 's3' | 'local' {
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY) return 'supabase';
  if (process.env.S3_BUCKET) return 's3';
  return 'local';
}

export async function uploadFile(
  buffer: Buffer,
  fileName: string,
  contentType: string,
  dentistId: string
): Promise<StorageResult> {
  const storageType = getStorageType();
  const key = `${dentistId}/${randomUUID()}-${fileName}`;

  switch (storageType) {
    case 'supabase': {
      const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'attachments';
      const res = await fetch(
        `${process.env.SUPABASE_URL}/storage/v1/object/${bucket}/${key}`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${process.env.SUPABASE_SERVICE_KEY}`,
            'Content-Type': contentType,
          },
          body: buffer,
        }
      );
      if (!res.ok) throw new Error(`Supabase upload error: ${res.status}`);
      return {
        key,
        url: `${process.env.SUPABASE_URL}/storage/v1/object/public/${bucket}/${key}`,
      };
    }
    case 'local':
    default: {
      const dir = path.join(process.cwd(), '.storage', dentistId);
      fs.mkdirSync(dir, { recursive: true });
      const filePath = path.join(dir, `${randomUUID()}-${fileName}`);
      fs.writeFileSync(filePath, buffer);
      return { key: filePath, url: `/storage/${path.basename(filePath)}` };
    }
  }
}

export async function deleteFile(key: string): Promise<void> {
  const storageType = getStorageType();

  switch (storageType) {
    case 'supabase': {
      const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'attachments';
      await fetch(
        `${process.env.SUPABASE_URL}/storage/v1/object/${bucket}/${key}`,
        {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${process.env.SUPABASE_SERVICE_KEY}` },
        }
      );
      break;
    }
    case 'local':
    default:
      if (fs.existsSync(key)) fs.unlinkSync(key);
  }
}
