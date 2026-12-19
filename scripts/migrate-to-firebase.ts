/**
 * Atlas Store — Idempotent Backup Migration Script to Firebase (`wamamaye-a864f`)
 *
 * Reads: /migration-backup/atlas-export.json (exported from data/atlas_store.db)
 * Writes: Cloud Firestore + Firebase Storage on `wamamaye-a864f`
 *
 * Usage:
 *   1. In Firebase Console for `wamamaye-a864f`:
 *      - Enable Cloud Firestore (Production or Native mode)
 *      - Enable Firebase Storage (`wamamaye-a864f.firebasestorage.app`)
 *      - Enable Authentication -> Email/Password & Google
 *      - Create or sign in with an admin account (e.g. atlasstoreltd@gmail.com)
 *   2. Deploy rules & indexes:
 *      npx firebase deploy --only firestore,storage
 *   3. Dry-run verification:
 *      npx tsx scripts/migrate-to-firebase.ts --dry-run
 *   4. Run live migration:
 *      MIGRATION_ADMIN_EMAIL=atlasstoreltd@gmail.com \
 *      MIGRATION_ADMIN_PASSWORD='YOUR_PASSWORD' \
 *      npx tsx scripts/migrate-to-firebase.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDocs, collection, setDoc, getFirestore } from 'firebase/firestore';
import { getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';

dotenv.config();

const DRY_RUN = process.argv.includes('--dry-run');
const EXPORT_PATH = path.resolve(process.cwd(), 'migration-backup/atlas-export.json');

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY || 'AIzaSyAXJWInVjffHTACdGVkKhA4SXQ6fWsg5ik',
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || 'wamamaye-a864f.firebaseapp.com',
  projectId: process.env.VITE_FIREBASE_PROJECT_ID || 'wamamaye-a864f',
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET || 'wamamaye-a864f.firebasestorage.app',
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '120832484293',
  appId: process.env.VITE_FIREBASE_APP_ID || '1:120832484293:web:e74a776da37c5ceb4e61ac'
};

interface ExportBundle {
  exportedAt: string;
  targetProjectId: string;
  merged: {
    categories?: any[];
    products?: any[];
    customers?: any[];
    suppliers?: any[];
    wholesale_stores?: any[];
    orders?: any[];
    order_items?: any[];
    inquiries?: any[];
    promotions?: any[];
    settings?: Record<string, any>;
    users?: any[];
    cart_notifications?: any[];
    order_notifications?: any[];
    audit_logs?: any[];
    inventory_movements?: any[];
    purchase_orders?: any[];
    purchase_order_items?: any[];
    page_views?: any[];
  };
}

function stripUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

function parseDataUrl(dataUrl: string): { mime: string; ext: string; bytes: Uint8Array } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const ext = mime.includes('png')
    ? 'png'
    : mime.includes('webp')
    ? 'webp'
    : mime.includes('gif')
    ? 'gif'
    : mime.includes('svg')
    ? 'svg'
    : 'jpg';
  const buf = Buffer.from(match[2], 'base64');
  return { mime, ext, bytes: new Uint8Array(buf) };
}

function sanitizeDocId(raw: unknown, fallbackPrefix: string, index: number): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-');
  return cleaned || `${fallbackPrefix}-${index + 1}`;
}

async function main() {
  if (!fs.existsSync(EXPORT_PATH)) {
    throw new Error(`Backup file not found at ${EXPORT_PATH}`);
  }

  const bundle = JSON.parse(fs.readFileSync(EXPORT_PATH, 'utf8')) as ExportBundle;
  const m = bundle.merged || {};

  console.log(`Loaded backup exported at ${bundle.exportedAt}`);
  console.log(`Target Firebase project: ${firebaseConfig.projectId}`);
  console.log(`Mode: ${DRY_RUN ? 'DRY RUN (no writes)' : 'LIVE MIGRATION'}`);

  let uploadedImages = 0;
  let skippedImages = 0;
  let failedImages = 0;

  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const storage = getStorage(app);

  if (!DRY_RUN) {
    const email = (process.env.MIGRATION_ADMIN_EMAIL || '').trim();
    const password = process.env.MIGRATION_ADMIN_PASSWORD || '';
    if (!email || !password) {
      throw new Error(
        'Set MIGRATION_ADMIN_EMAIL and MIGRATION_ADMIN_PASSWORD env vars to authenticate as an admin before running live migration.'
      );
    }
    const cred = await signInWithEmailAndPassword(auth, email, password);
    console.log(`Authenticated as ${cred.user.email} (${cred.user.uid})`);
  }

  async function maybeUploadDataUrl(value: unknown, storagePathNoExt: string): Promise<string> {
    if (typeof value !== 'string' || !value.trim()) return '';
    const trimmed = value.trim();
    if (!trimmed.startsWith('data:image/')) {
      skippedImages++;
      return trimmed;
    }
    const parsed = parseDataUrl(trimmed);
    if (!parsed) {
      failedImages++;
      return '';
    }
    const fullPath = `${storagePathNoExt}.${parsed.ext}`;
    if (DRY_RUN) {
      uploadedImages++;
      return `https://firebasestorage.googleapis.com/v0/b/${firebaseConfig.storageBucket}/o/${encodeURIComponent(
        fullPath
      )}?alt=media`;
    }
    try {
      const storageRef = ref(storage, fullPath);
      await uploadBytes(storageRef, parsed.bytes, {
        contentType: parsed.mime,
        cacheControl: 'public,max-age=31536000,immutable'
      });
      const url = await getDownloadURL(storageRef);
      uploadedImages++;
      return url;
    } catch (err: any) {
      failedImages++;
      console.error(`  [IMG ERROR] ${fullPath}:`, err?.message || err);
      return '';
    }
  }

  async function importArray(collectionName: string, rows: any[] | undefined, transform?: (r: any, idx: number) => Promise<any> | any) {
    const list = Array.isArray(rows) ? rows : [];
    console.log(`Migrating ${collectionName}: ${list.length} record(s)...`);
    let ok = 0;
    for (let i = 0; i < list.length; i++) {
      const raw = list[i];
      const docId = sanitizeDocId(raw?.id, collectionName, i);
      const data = transform ? await transform({ ...raw, id: docId }, i) : { ...raw, id: docId };
      if (!DRY_RUN) {
        await setDoc(doc(db, collectionName, docId), stripUndefined(data), { merge: true });
      }
      ok++;
    }
    console.log(`  -> ${collectionName}: ${ok}/${list.length} prepared/imported.`);
    return list.length;
  }

  // 1. Categories
  await importArray('categories', m.categories);

  // 2. Products (convert base64 image_url + gallery_images -> Firebase Storage download URLs)
  await importArray('products', m.products, async (p) => {
    const imageUrl = await maybeUploadDataUrl(p.image_url, `products/${p.id}`);
    let galleryList: string[] = [];
    if (Array.isArray(p.gallery_images)) {
      galleryList = p.gallery_images;
    } else if (typeof p.gallery_images === 'string' && p.gallery_images.trim().startsWith('[')) {
      try {
        const parsed = JSON.parse(p.gallery_images);
        if (Array.isArray(parsed)) galleryList = parsed;
      } catch {
        galleryList = [];
      }
    }
    const uploadedGallery: string[] = [];
    for (let gIdx = 0; gIdx < galleryList.length; gIdx++) {
      const gUrl = await maybeUploadDataUrl(galleryList[gIdx], `gallery/${p.id}-${gIdx}`);
      if (gUrl) uploadedGallery.push(gUrl);
    }
    return {
      ...p,
      image_url: imageUrl,
      thumbnail_url: p.thumbnail_url || imageUrl,
      gallery_images: uploadedGallery,
      is_active: p.is_active === undefined ? 1 : p.is_active
    };
  });

  // 3. Promotions (convert base64 banner_image -> Storage)
  await importArray('promotions', m.promotions, async (promo) => {
    const banner = await maybeUploadDataUrl(promo.banner_image, `banners/${promo.id}`);
    return { ...promo, banner_image: banner };
  });

  // 4. Settings -> settings/storefront
  if (m.settings && typeof m.settings === 'object') {
    const settingsCopy: Record<string, any> = {};
    for (const [k, v] of Object.entries(m.settings)) {
      if (typeof v === 'string' && v.startsWith('data:image/')) {
        settingsCopy[k] = await maybeUploadDataUrl(v, `logos/${sanitizeDocId(k, 'setting', 0)}`);
      } else {
        settingsCopy[k] = v;
      }
    }
    console.log(`Migrating settings/storefront: ${Object.keys(settingsCopy).length} keys...`);
    if (!DRY_RUN) {
      await setDoc(doc(db, 'settings', 'storefront'), stripUndefined(settingsCopy), { merge: true });
    }
  }

  // 5. Wholesale stores, customers, suppliers
  await importArray('wholesale_stores', m.wholesale_stores);
  await importArray('customers', m.customers);
  await importArray('suppliers', m.suppliers);

  // 6. Orders (embedding order_items by order_id)
  const orderItemsByOrder = new Map<string, any[]>();
  for (const oi of m.order_items || []) {
    const oid = String(oi.order_id || '');
    if (!oid) continue;
    const arr = orderItemsByOrder.get(oid) || [];
    arr.push(oi);
    orderItemsByOrder.set(oid, arr);
  }
  await importArray('orders', m.orders, (o) => ({
    ...o,
    items: Array.isArray(o.items) ? o.items : orderItemsByOrder.get(String(o.id)) || []
  }));

  // 7. Purchase orders (embedding purchase_order_items by purchase_order_id)
  const poItemsByPo = new Map<string, any[]>();
  for (const poi of m.purchase_order_items || []) {
    const pid = String(poi.purchase_order_id || '');
    if (!pid) continue;
    const arr = poItemsByPo.get(pid) || [];
    arr.push(poi);
    poItemsByPo.set(pid, arr);
  }
  await importArray('purchase_orders', m.purchase_orders, (po) => ({
    ...po,
    items: Array.isArray(po.items) ? po.items : poItemsByPo.get(String(po.id)) || []
  }));

  // 8. Remaining operational collections (users keep role metadata, zero password hashes)
  await importArray('users', m.users, (u) => {
    const { password_hash: _drop, ...safeUser } = u;
    return safeUser;
  });
  await importArray('inquiries', m.inquiries);
  await importArray('inventory_movements', m.inventory_movements);
  await importArray('cart_notifications', m.cart_notifications);
  await importArray('order_notifications', m.order_notifications);
  await importArray('audit_logs', m.audit_logs);
  await importArray('page_views', m.page_views);

  // 9. Rollup visitor_stats/global
  const totalViews = Array.isArray(m.page_views) ? m.page_views.length : 0;
  if (!DRY_RUN) {
    await setDoc(
      doc(db, 'visitor_stats', 'global'),
      { total_views: totalViews, updated_at: new Date().toISOString() },
      { merge: true }
    );
  }

  console.log('\n=== MIGRATION SUMMARY ===');
  console.log(`Images uploaded to Storage: ${uploadedImages}`);
  console.log(`Images already HTTP/empty:  ${skippedImages}`);
  console.log(`Images failed:              ${failedImages}`);

  if (!DRY_RUN) {
    console.log('\n=== LIVE FIRESTORE COUNT VERIFICATION ===');
    const collections = [
      'categories',
      'products',
      'customers',
      'suppliers',
      'wholesale_stores',
      'orders',
      'promotions',
      'users',
      'inquiries',
      'inventory_movements',
      'purchase_orders',
      'cart_notifications',
      'order_notifications',
      'audit_logs',
      'page_views'
    ];
    for (const colName of collections) {
      const snap = await getDocs(collection(db, colName));
      const expected = Array.isArray((m as any)[colName]) ? (m as any)[colName].length : 0;
      const status = snap.size >= expected ? 'OK' : 'MISMATCH';
      console.log(`  [${status}] ${colName}: firestore=${snap.size}, backup=${expected}`);
    }
  } else {
    console.log('\nDry run complete. No data was modified.');
  }
}

main().catch((err) => {
  console.error('Migration failed:', err?.message || err);
  process.exit(1);
});
