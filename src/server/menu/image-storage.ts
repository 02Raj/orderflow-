/**
 * Dish photo storage uses provider REST APIs without an SDK;
 * tests inject the in-memory store. Object paths are always generated server-side.
 */
export interface ImageStorage {
  put(path: string, bytes: Uint8Array, contentType: string): Promise<string>;
  remove(path: string, url?: string): Promise<void>;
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
    return this.publicUrl(path);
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

const IMAGEKIT_FOLDER = '/ordernflow-menu';
const imageKitPath = /^[\w-]+\/[\w-]+\/[\w-]+\.(?:webp|jpg)$/;

export class ImageKitImageStorage implements ImageStorage {
  private readonly authorization: string;

  constructor(privateKey: string) {
    this.authorization = `Basic ${Buffer.from(`${privateKey}:`).toString('base64')}`;
  }

  private async request(url: string, options: RequestInit = {}) {
    return fetch(url, {
      ...options,
      headers: { authorization: this.authorization },
      redirect: 'error',
      signal: AbortSignal.timeout(12_000),
      cache: 'no-store',
    });
  }

  pathFromUrl(url: string) {
    const prefix = /^https:\/\/ik\.imagekit\.io\/[\w-]+\/ordernflow-menu\//;
    const base = prefix.exec(url)?.[0];
    const path = base ? url.slice(base.length) : '';
    return imageKitPath.test(path) ? path : null;
  }

  async put(path: string, bytes: Uint8Array, contentType: string) {
    if (!imageKitPath.test(path)) throw new Error('Invalid dish photo path');
    const separator = path.lastIndexOf('/');
    const filename = path.slice(separator + 1);
    const body = new FormData();
    body.set('file', new Blob([Uint8Array.from(bytes)], { type: contentType }), filename);
    body.set('fileName', filename);
    body.set('folder', `${IMAGEKIT_FOLDER}/${path.slice(0, separator)}`);
    body.set('useUniqueFileName', 'false');
    body.set('overwriteFile', 'false');
    body.set('isPrivateFile', 'false');

    const res = await this.request('https://upload.imagekit.io/api/v1/files/upload', { method: 'POST', body });
    if (!res.ok) throw new Error(`ImageKit upload failed (${res.status})`);
    const uploaded: { fileId?: string; filePath?: string; url?: string } = await res.json();
    if (typeof uploaded.url !== 'string' || this.pathFromUrl(uploaded.url) !== path) {
      if (uploaded.filePath === `${IMAGEKIT_FOLDER}/${path}` && typeof uploaded.fileId === 'string' && uploaded.fileId) {
        await this.deleteFile(uploaded.fileId).catch(() => undefined);
      }
      throw new Error('ImageKit returned an unexpected dish photo URL');
    }
    return uploaded.url;
  }

  async remove(path: string) {
    if (!imageKitPath.test(path)) return;
    const fullPath = `${IMAGEKIT_FOLDER}/${path}`;
    const folder = fullPath.slice(0, fullPath.lastIndexOf('/') + 1);
    const limit = 100;
    for (let skip = 0; ; skip += limit) {
      const query = new URLSearchParams({ path: folder, type: 'file', limit: String(limit), skip: String(skip) });
      const res = await this.request(`https://api.imagekit.io/v1/files?${query}`);
      if (res.status === 404) return;
      if (!res.ok) throw new Error(`ImageKit photo lookup failed (${res.status})`);
      const assets: { filePath?: string; fileId?: string }[] = await res.json();
      const file = assets.find((asset) => asset.filePath === fullPath && typeof asset.fileId === 'string' && asset.fileId);
      if (file?.fileId) {
        await this.deleteFile(file.fileId);
        return;
      }
      if (assets.length < limit) return;
    }
  }

  private async deleteFile(fileId: string) {
    if (!/^[\w-]+$/.test(fileId)) throw new Error('ImageKit returned an invalid file ID');
    const res = await this.request(`https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`, { method: 'DELETE' });
    if (!res.ok && res.status !== 404) throw new Error(`ImageKit photo delete failed (${res.status})`);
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
    return this.publicUrl(path);
  }
  async remove(path: string) {
    this.objects.delete(path);
  }
}

export function imageStorageFromEnv(): ImageStorage | null {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabase = url && key ? new SupabaseImageStorage(url, key, process.env.SUPABASE_STORAGE_BUCKET || 'menu-images') : null;
  const imageKitKey = process.env.IMAGEKIT_PRIVATE_KEY?.trim();
  if (!imageKitKey) return supabase;

  const imageKit = new ImageKitImageStorage(imageKitKey);
  if (!supabase) return imageKit;
  return {
    put: (path, bytes, type) => imageKit.put(path, bytes, type),
    pathFromUrl: (url) => imageKit.pathFromUrl(url) ?? supabase.pathFromUrl(url),
    remove: (path, url) => url && supabase.pathFromUrl(url) === path ? supabase.remove(path) : imageKit.remove(path),
  };
}
