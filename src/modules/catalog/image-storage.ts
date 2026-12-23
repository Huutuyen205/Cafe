import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { AppError } from '@/server/errors';

const bucket = 'menu-images';
const limit = 4 * 1024 * 1024;
const formats = new Map([['image/jpeg', 'jpeg'], ['image/png', 'png'], ['image/webp', 'webp']]);
const invalid = () => new AppError(400, 'INVALID_IMAGE', 'Chọn ảnh JPEG, PNG hoặc WebP tĩnh, tối đa 20 triệu điểm ảnh.');
const tooLarge = () => new AppError(413, 'IMAGE_TOO_LARGE', 'Ảnh không được vượt quá 4 MB.');
const unavailable = () => new AppError(503, 'IMAGE_STORAGE_UNAVAILABLE', 'Chưa kết nối được kho ảnh. Vui lòng thử lại sau.');

function origin() {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, '');
  if (url && /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)) return url;
  // Only the isolated development server can use the loopback Storage fixture.
  if (process.env.NODE_ENV === 'development' && process.env.DATABASE_URL?.startsWith('postgresql://')
      && new URL(process.env.DATABASE_URL).hostname === '127.0.0.1'
      && url && /^http:\/\/127\.0\.0\.1:\d+$/.test(url)) return url;
}

const validKey = (key: string) => /^[a-f0-9]{32}\.webp$/.test(key);
export function imageUrl(key: string | null) {
  const base = origin();
  if (key && validKey(key) && base) return `${base}/storage/v1/object/public/${bucket}/${key}`;
}

export function requireStorage() {
  if (!origin() || !process.env.SUPABASE_SECRET_KEY?.trim()) throw unavailable();
}

export async function compressImage(request: Request) {
  const format = formats.get(request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() ?? '');
  if (!format || !request.body) throw invalid();
  if (Number(request.headers.get('content-length')) > limit) throw tooLarge();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    length += part.value.length;
    if (length > limit) {
      await reader.cancel().catch(() => {});
      throw tooLarge();
    }
    chunks.push(part.value);
  }
  try {
    const source = sharp(Buffer.concat(chunks, length), { limitInputPixels: 20_000_000, failOn: 'warning' });
    const meta = await source.metadata();
    if (meta.format !== format || (meta.pages ?? 1) !== 1) throw invalid();
    return await source.rotate().resize(960, 960, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 }).toBuffer();
  } catch { throw invalid(); }
}

async function storage(key: string, bytes?: Buffer) {
  requireStorage();
  const token = process.env.SUPABASE_SECRET_KEY!.trim();
  if (!validKey(key)) throw unavailable();
  const headers = new Headers({ apikey: token });
  if (token.startsWith('eyJ')) headers.set('Authorization', 'Bearer ' + token);
  headers.set('Content-Type', bytes ? 'image/webp' : 'application/json');
  if (bytes) headers.set('Cache-Control', 'max-age=86400');
  const path = `${origin()}/storage/v1/object/${bucket}`;
  try {
    const result = await fetch(bytes ? path + '/' + key : path, {
      method: bytes ? 'POST' : 'DELETE', headers, redirect: 'error',
      body: bytes ? new Uint8Array(bytes) : JSON.stringify({ prefixes: [key] }),
      signal: AbortSignal.timeout(10_000), cache: 'no-store',
    });
    if (!result.ok) throw unavailable();
  } catch { throw unavailable(); }
}

export async function uploadImage(bytes: Buffer) {
  const key = randomBytes(16).toString('hex') + '.webp';
  await storage(key, bytes);
  return key;
}

export async function removeImage(key: string): Promise<boolean> {
  try { await storage(key); return true; }
  catch { console.warn('[catalog] Image cleanup pending', key); return false; }
}
