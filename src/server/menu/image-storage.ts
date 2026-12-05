/**
 * Dish photo storage. Production uses Supabase Storage over its REST API (no SDK);
 * tests inject the in-memory store. Object paths are always generated server-side.
 */
export interface ImageStorage {
  put(path: string, bytes: Uint8Array, contentType: string): Promise<void>;
  remove(path: string): Promise<void>;
  publicUrl(path: string): string;
  /** Returns the object path for a URL this store issued, else null. */
  pathFromUrl(url: string): string | null;
}

export const MAX_IMAGE_BYTES = 300 * 1024;
export const IMAGE_TYPES = { 'image/webp': 'webp', 'image/jpeg': 'jpg' } as const;
export type ImageType = keyof typeof IMAGE_TYPES;

/** Checks the file signature so a renamed upload cannot pass as an image. */
export function sniffImage(bytes: Uint8Array): ImageType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  return null;
}

class UrlPrefixStorage {
  constructor(protected readonly base: string) {}
  publicUrl(path: string) {
    return `${this.base}/${path}`;
  }
  pathFromUrl(url: string) {
    if (!url.startsWith(`${this.base}/`)) return null;
    const path = url.slice(this.base.length + 1);
    return /^[\w-]+\/[\w-]+\/[\w-]+\.(webp|jpg)$/.test(path) ? path : null;
  }
}

export class SupabaseImageStorage extends UrlPrefixStorage implements ImageStorage {
  constructor(private readonly url: string, private readonly key: string, private readonly bucket: string) {
    super(`${url}/storage/v1/object/public/${bucket}`);
  }

  private headers(extra: Record<string, string>) {
    // Legacy service_role keys are JWTs and go in Authorization; new sb_secret_ keys go in apikey only.
    return { apikey: this.key, ...(this.key.startsWith('eyJ') ? { authorization: `Bearer ${this.key}` } : {}), ...extra };
  }

  async put(path: string, bytes: Uint8Array, contentType: string) {
    const res = await fetch(`${this.url}/storage/v1/object/${this.bucket}/${path}`, {
      method: 'POST',
      headers: this.headers({ 'content-type': contentType, 'cache-control': 'max-age=31536000', 'x-upsert': 'false' }),
      body: bytes as BodyInit,
    });
    if (!res.ok) throw new Error(`Storage upload failed (${res.status}): ${await res.text().catch(() => '')}`);
  }

  async remove(path: string) {
    const res = await fetch(`${this.url}/storage/v1/object/${this.bucket}`, {
      method: 'DELETE',
      headers: this.headers({ 'content-type': 'application/json' }),
      body: JSON.stringify({ prefixes: [path] }),
    });
    if (!res.ok) throw new Error(`Storage delete failed (${res.status})`);
  }
}

export class MemoryImageStorage extends UrlPrefixStorage implements ImageStorage {
  readonly objects = new Map<string, { bytes: Uint8Array; contentType: string }>();
  failNextPut = false;
  constructor() {
    super('https://storage.test/menu-images');
  }
  async put(path: string, bytes: Uint8Array, contentType: string) {
    if (this.failNextPut) {
      this.failNextPut = false;
      throw new Error('upload failed');
    }
    this.objects.set(path, { bytes, contentType });
  }
  async remove(path: string) {
    this.objects.delete(path);
  }
}

export function imageStorageFromEnv(): ImageStorage | null {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return new SupabaseImageStorage(url, key, process.env.SUPABASE_STORAGE_BUCKET || 'menu-images');
}
