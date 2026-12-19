import { supabase, SUPABASE_STORAGE_BUCKET, SUPABASE_URL } from '../lib/supabase.ts';

export type StorageFolder = 'products' | 'gallery' | 'logos' | 'banners' | 'stores' | 'uploads';

export interface UploadedImageResult {
  downloadUrl: string;
  thumbnailUrl: string;
  storagePath: string;
  thumbnailPath: string | null;
  usedFallbackDataUrl?: boolean;
}

function sanitizeFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'image'
  );
}

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  const mimeMatch = parts[0]?.match(/:(.*?);/);
  const mime = mimeMatch?.[1] || 'image/jpeg';
  const binary = atob(parts[1] || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

async function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

async function compressImageToBlob(
  source: File | Blob | string,
  maxDim: number,
  quality: number
): Promise<Blob> {
  if (typeof document === 'undefined') {
    if (typeof source === 'string' && source.startsWith('data:')) return dataUrlToBlob(source);
    if (source instanceof Blob) return source;
    throw new Error('Image processing unavailable in this environment');
  }

  let objectUrl: string | null = null;
  try {
    const imgSrc =
      typeof source === 'string'
        ? source
        : ((objectUrl = URL.createObjectURL(source)), objectUrl);

    const img = await loadHtmlImage(imgSrc);
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round((img.width || 1) * scale));
    const height = Math.max(1, Math.round((img.height || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.drawImage(img, 0, 0, width, height);

    const webp = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/webp', quality)
    );
    if (webp) return webp;

    const jpeg = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality)
    );
    if (jpeg) return jpeg;

    return source instanceof Blob ? source : dataUrlToBlob(imgSrc);
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to read image blob'));
    reader.readAsDataURL(blob);
  });
}

export function isSupabaseStorageUrl(url: string): boolean {
  return Boolean(url && SUPABASE_URL && url.startsWith(`${SUPABASE_URL}/storage/v1/object/public/`));
}

export async function uploadImageToSupabaseStorage(
  source: File | Blob | string,
  folder: StorageFolder = 'products',
  customName?: string,
  options?: { maxDim?: number; quality?: number }
): Promise<UploadedImageResult> {
  // Pass through existing HTTP(S) URLs immediately (no unnecessary re-upload)
  if (typeof source === 'string' && /^https?:\/\//i.test(source.trim())) {
    const cleanUrl = source.trim();
    return {
      downloadUrl: cleanUrl,
      thumbnailUrl: cleanUrl,
      storagePath: '',
      thumbnailPath: null
    };
  }

  const maxDim = options?.maxDim ?? 1200;
  const quality = options?.quality ?? 0.82;
  const rawName = customName || (source instanceof File ? source.name : `${folder}-${Date.now()}`);
  const baseName = sanitizeFilename(rawName.replace(/\.[a-z0-9]+$/i, ''));
  const stamp = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  let compressedBlob: Blob;
  try {
    compressedBlob = await compressImageToBlob(source, maxDim, quality);
  } catch {
    compressedBlob =
      source instanceof Blob
        ? source
        : typeof source === 'string' && source.startsWith('data:')
        ? dataUrlToBlob(source)
        : new Blob([], { type: 'image/jpeg' });
  }

  const ext =
    compressedBlob.type === 'image/webp'
      ? 'webp'
      : compressedBlob.type === 'image/png'
      ? 'png'
      : 'jpg';
  const storagePath = `${folder}/${baseName}-${stamp}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(SUPABASE_STORAGE_BUCKET)
    .upload(storagePath, compressedBlob, {
      contentType: compressedBlob.type || 'image/webp',
      cacheControl: '31536000',
      upsert: true
    });

  if (uploadError) {
    // Graceful fallback while the product-images bucket is being created via SQL migration:
    // keep a strongly compressed WebP/JPEG data URL so admin uploads never silently fail.
    console.warn(`[Supabase Storage] Upload to ${SUPABASE_STORAGE_BUCKET}/${storagePath} failed (${uploadError.message}). Returning compressed image.`);
    const fallbackUrl = await blobToDataUrl(
      await compressImageToBlob(source, 800, 0.72).catch(() => compressedBlob)
    );
    return {
      downloadUrl: fallbackUrl,
      thumbnailUrl: fallbackUrl,
      storagePath: '',
      thumbnailPath: null,
      usedFallbackDataUrl: true
    };
  }

  const { data: pub } = supabase.storage.from(SUPABASE_STORAGE_BUCKET).getPublicUrl(storagePath);
  const publicUrl = pub.publicUrl;

  return {
    downloadUrl: publicUrl,
    thumbnailUrl: publicUrl,
    storagePath,
    thumbnailPath: null
  };
}

export async function uploadDataUrlIfNeeded(
  urlOrData: string,
  folder: StorageFolder = 'products',
  fileName?: string
): Promise<string> {
  const clean = (urlOrData || '').trim();
  if (!clean) return '';
  if (!clean.startsWith('data:image/')) return clean;
  const result = await uploadImageToSupabaseStorage(clean, folder, fileName);
  return result.downloadUrl;
}

export async function deleteStorageObject(urlOrPath: string): Promise<void> {
  if (!urlOrPath) return;
  try {
    let path = urlOrPath;
    const marker = `/storage/v1/object/public/${SUPABASE_STORAGE_BUCKET}/`;
    const idx = urlOrPath.indexOf(marker);
    if (idx !== -1) {
      path = decodeURIComponent(urlOrPath.slice(idx + marker.length));
    } else if (/^https?:\/\//i.test(urlOrPath)) {
      return;
    }
    await supabase.storage.from(SUPABASE_STORAGE_BUCKET).remove([path]);
  } catch {
    // Ignore missing object or permission errors
  }
}
