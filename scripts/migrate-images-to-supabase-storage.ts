/**
 * Atlas Store - CLI Migration Script: Base64 Images -> Supabase Storage URLs
 *
 * SAFETY GUARANTEES:
 * - CLI / server-side only. Reads SUPABASE_SERVICE_ROLE_KEY from environment (never in frontend).
 * - Never deletes, duplicates, inserts, or resets products or categories.
 * - Updates ONLY `image_url` and `gallery_images` matching existing product `id`.
 * - Preserves all 78 product IDs, 20 category IDs, SKUs, prices, names, and relationships.
 * - Supports `--dry-run` to preview exact byte savings without writing anything.
 *
 * Usage:
 *   npx tsx scripts/migrate-images-to-supabase-storage.ts --dry-run
 *   SUPABASE_SERVICE_ROLE_KEY="<your-key>" npx tsx scripts/migrate-images-to-supabase-storage.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const isDryRun = process.argv.includes('--dry-run');

let defaults: { url?: string; anonKey?: string; publishableKey?: string; storageBucket?: string } = {};
const cfgPath = path.resolve(process.cwd(), 'supabase-config.json');
if (fs.existsSync(cfgPath)) {
  defaults = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
}

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || defaults.url || '').trim();
const BUCKET = (process.env.SUPABASE_STORAGE_BUCKET || process.env.VITE_SUPABASE_STORAGE_BUCKET || defaults.storageBucket || 'product-images').trim();
const SERVICE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const READ_KEY = (SERVICE_KEY || process.env.VITE_SUPABASE_ANON_KEY || defaults.publishableKey || defaults.anonKey || '').trim();

if (!SUPABASE_URL || !READ_KEY) {
  console.error('Missing SUPABASE_URL or key.');
  process.exit(1);
}

if (!isDryRun && !SERVICE_KEY) {
  console.error('Live migration requires SUPABASE_SERVICE_ROLE_KEY in environment (server/CLI only). Run with --dry-run to audit safely.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, READ_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});

interface ParsedDataUrl {
  mime: string;
  ext: string;
  buffer: Buffer;
}

function parseDataUrl(dataUrl: string): ParsedDataUrl | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/s);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const buffer = Buffer.from(match[2], 'base64');
  let ext = 'jpg';
  if (mime.includes('png')) ext = 'png';
  else if (mime.includes('webp')) ext = 'webp';
  else if (mime.includes('gif')) ext = 'gif';
  return { mime, ext, buffer };
}

function formatMB(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function main() {
  console.log(`Atlas Store Image Migration (${isDryRun ? 'DRY RUN - read-only' : 'LIVE UPDATE'})`);
  console.log(`Project URL: ${SUPABASE_URL}`);
  console.log(`Target Bucket: ${BUCKET}`);

  const [{ data: categories, error: catErr }, { data: products, error: prodErr }] = await Promise.all([
    supabase.from('categories').select('id,name'),
    supabase.from('products').select('id,sku,category_id,category_name,image_url,gallery_images')
  ]);

  if (catErr) throw new Error(`Failed reading categories: ${catErr.message}`);
  if (prodErr) throw new Error(`Failed reading products: ${prodErr.message}`);

  const cats = categories || [];
  const prods = products || [];
  const catMap = new Map(cats.map((c) => [c.id, c.name]));

  console.log(`Found ${prods.length} products and ${cats.length} categories.`);

  let mainBase64Count = 0;
  let mainBytes = 0;
  let galleryBase64Count = 0;
  let galleryBytes = 0;
  let migratedProducts = 0;
  let mismatchedCategories = 0;
  let orphanProducts = 0;

  for (const p of prods) {
    if (!catMap.has(p.category_id)) {
      orphanProducts++;
      console.warn(`  [ORPHAN] Product ${p.id} references missing category_id: ${p.category_id}`);
    } else if (catMap.get(p.category_id) !== p.category_name) {
      mismatchedCategories++;
      console.log(`  [CATEGORY NAME DRIFT] ${p.id}: "${p.category_name}" -> "${catMap.get(p.category_id)}"`);
    }

    let nextImageUrl = p.image_url || '';
    let changed = false;

    if (typeof p.image_url === 'string' && p.image_url.startsWith('data:image/')) {
      const parsed = parseDataUrl(p.image_url);
      if (parsed) {
        mainBase64Count++;
        mainBytes += p.image_url.length;
        const objectPath = `products/${p.id}.${parsed.ext}`;

        if (!isDryRun) {
          const { error: upErr } = await supabase.storage
            .from(BUCKET)
            .upload(objectPath, parsed.buffer, {
              contentType: parsed.mime,
              cacheControl: '31536000',
              upsert: true
            });
          if (upErr) throw new Error(`Upload failed for ${objectPath}: ${upErr.message}`);
          const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(objectPath);
          nextImageUrl = pub.publicUrl;
          changed = true;
        }
      }
    }

    const rawGallery: string[] = Array.isArray(p.gallery_images) ? p.gallery_images : [];
    const nextGallery: string[] = [];

    for (let i = 0; i < rawGallery.length; i++) {
      const entry = rawGallery[i];
      if (typeof entry === 'string' && entry.startsWith('data:image/')) {
        const parsed = parseDataUrl(entry);
        if (parsed) {
          galleryBase64Count++;
          galleryBytes += entry.length;
          const objectPath = `gallery/${p.id}-${i + 1}.${parsed.ext}`;

          if (!isDryRun) {
            const { error: upErr } = await supabase.storage
              .from(BUCKET)
              .upload(objectPath, parsed.buffer, {
                contentType: parsed.mime,
                cacheControl: '31536000',
                upsert: true
              });
            if (upErr) throw new Error(`Upload failed for ${objectPath}: ${upErr.message}`);
            const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(objectPath);
            nextGallery.push(pub.publicUrl);
            changed = true;
            continue;
          }
        }
      }
      nextGallery.push(entry);
    }

    if (changed && !isDryRun) {
      const { error: updErr } = await supabase
        .from('products')
        .update({
          image_url: nextImageUrl,
          gallery_images: nextGallery,
          updated_at: new Date().toISOString()
        })
        .eq('id', p.id);
      if (updErr) throw new Error(`DB update failed for product ${p.id}: ${updErr.message}`);
      migratedProducts++;
      console.log(`  [MIGRATED] ${p.id} (${p.sku})`);
    }
  }

  console.log('\n--- SUMMARY ---');
  console.log(`Products checked:        ${prods.length}`);
  console.log(`Categories checked:      ${cats.length}`);
  console.log(`Orphan products:         ${orphanProducts}`);
  console.log(`Category name drifts:    ${mismatchedCategories}`);
  console.log(`Main Base64 images:      ${mainBase64Count} (${formatMB(mainBytes)})`);
  console.log(`Gallery Base64 images:   ${galleryBase64Count} (${formatMB(galleryBytes)})`);
  console.log(`Total Base64 payload:    ${formatMB(mainBytes + galleryBytes)}`);
  if (isDryRun) {
    console.log('\nDry run complete. No data was modified.');
  } else {
    console.log(`Products updated:        ${migratedProducts}`);
    const { count: finalProdCount } = await supabase.from('products').select('id', { count: 'exact', head: true });
    const { count: finalCatCount } = await supabase.from('categories').select('id', { count: 'exact', head: true });
    console.log(`Post-check counts:       ${finalProdCount} products, ${finalCatCount} categories.`);
  }
}

main().catch((err) => {
  console.error('Migration error:', err);
  process.exit(1);
});
