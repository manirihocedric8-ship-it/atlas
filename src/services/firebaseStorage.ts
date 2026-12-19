import {
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from 'firebase/storage';
import { storage } from '../firebase.ts';

export type StorageFolder = 'products' | 'gallery' | 'logos' | 'banners' | 'stores' | 'uploads';

export interface UploadedImageResult {
  downloadUrl: string;
  thumbnailUrl: string;
  storagePath: string;
  thumbnailPath: string | null;
}

function sanitizeFilename(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'image';
}

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  const mimeMatch = parts[0]?.match(/:(.*?);/);
  const mime = mimeMatch?.[1] || 'image/jpeg';
  const binary = atob(parts[1] || '');
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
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

async function resizeImageToBlob(
  source: File | Blob | string,
  maxDim: number,
  quality: number
): Promise<Blob> {
  if (typeof document === 'undefined') {
    if (typeof source === 'string' && source.startsWith('data:')) {
      return dataUrlToBlob(source);
    }
    if (source instanceof Blob) return source;
    throw new Error('Image processing unavailable in this environment');
  }

  let objectUrl: string | null = null;
  try {
    let imgSrc: string;
    if (typeof source === 'string') {
      imgSrc = source;
    } else {
      objectUrl = URL.createObjectURL(source);
      imgSrc = objectUrl;
    }

    const img = await loadHtmlImage(imgSrc);
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round((img.width || 1) * scale));
    const height = Math.max(1, Math.round((img.height || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/webp', quality);
    });
    if (blob) return blob;

    const jpegBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality);
    });
    if (jpegBlob) return jpegBlob;

    if (source instanceof Blob) return source;
    return dataUrlToBlob(imgSrc);
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadImageToFirebaseStorage(
  source: File | Blob | string,
  folder: StorageFolder = 'products',
  customName?: string,
  options?: { generateThumbnail?: boolean; maxDim?: number; quality?: number }
): Promise<UploadedImageResult> {
  // If already a remote HTTP(S) URL (not data URI), return directly without re-uploading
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
  const generateThumb = options?.generateThumbnail ?? (folder === 'products' || folder === 'gallery');

  const rawName = customName || (source instanceof File ? source.name : `${folder}-${Date.now()}`);
  const baseName = sanitizeFilename(rawName.replace(/\.[a-z0-9]+$/i, ''));
  const stamp = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  let compressedBlob: Blob;
  try {
    compressedBlob = await resizeImageToBlob(source, maxDim, quality);
  } catch {
    compressedBlob =
      source instanceof Blob
        ? source
        : typeof source === 'string' && source.startsWith('data:')
        ? dataUrlToBlob(source)
        : new Blob([], { type: 'image/jpeg' });
  }

  const ext = compressedBlob.type === 'image/webp' ? 'webp' : compressedBlob.type === 'image/png' ? 'png' : 'jpg';
  const storagePath = `${folder}/${baseName}-${stamp}.${ext}`;
  const mainRef = ref(storage, storagePath);

  await uploadBytes(mainRef, compressedBlob, {
    contentType: compressedBlob.type || 'image/webp',
    cacheControl: 'public,max-age=31536000,immutable'
  });
  const downloadUrl = await getDownloadURL(mainRef);

  let thumbnailUrl = downloadUrl;
  let thumbnailPath: string | null = null;

  if (generateThumb && typeof document !== 'undefined') {
    try {
      const thumbBlob = await resizeImageToBlob(source, 360, 0.72);
      const thumbExt = thumbBlob.type === 'image/webp' ? 'webp' : 'jpg';
      thumbnailPath = `${folder}/thumbs/${baseName}-${stamp}.${thumbExt}`;
      const thumbRef = ref(storage, thumbnailPath);
      await uploadBytes(thumbRef, thumbBlob, {
        contentType: thumbBlob.type || 'image/webp',
        cacheControl: 'public,max-age=31536000,immutable'
      });
      thumbnailUrl = await getDownloadURL(thumbRef);
    } catch {
      thumbnailUrl = downloadUrl;
      thumbnailPath = null;
    }
  }

  return { downloadUrl, thumbnailUrl, storagePath, thumbnailPath };
}

export async function deleteStorageAsset(urlOrPath: string): Promise<void> {
  if (!urlOrPath) return;
  try {
    const targetRef = ref(storage, urlOrPath);
    await deleteObject(targetRef);
  } catch {
    // Ignore missing object or external URL errors
  }
}

export async function uploadDataUrlIfNeeded(
  urlOrData: string,
  folder: StorageFolder = 'products',
  fileName?: string
): Promise<string> {
  const clean = (urlOrData || '').trim();
  if (!clean) return '';
  if (!clean.startsWith('data:image/')) return clean;
  const result = await uploadImageToFirebaseStorage(clean, folder, fileName, {
    generateThumbnail: folder === 'products'
  });
  return result.downloadUrl;
}
