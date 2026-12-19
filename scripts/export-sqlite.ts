/**
 * Atlas Store — Read-Only SQLite Backup Exporter
 *
 * Reads:  data/atlas_store.db (read-only, NEVER modifies or deletes it)
 * Writes: migration-backup/atlas-export.json (gitignored)
 *
 * Usage:
 *   npx tsx scripts/export-sqlite.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DB_PATH = path.resolve(process.cwd(), 'data/atlas_store.db');
const OUT_DIR = path.resolve(process.cwd(), 'migration-backup');
const OUT_FILE = path.join(OUT_DIR, 'atlas-export.json');

function readTable(db: DatabaseSync, tableName: string): any[] {
  try {
    return db.prepare(`SELECT * FROM "${tableName}"`).all() as any[];
  } catch {
    return [];
  }
}

function main() {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite database not found at ${DB_PATH}`);
  }

  const db = new DatabaseSync(DB_PATH, { readOnly: true });

  const settingsRows = readTable(db, 'business_settings');
  const settingsMap: Record<string, any> = {};
  for (const row of settingsRows) {
    if (row && row.key !== undefined) {
      settingsMap[String(row.key)] = row.value ?? '';
    }
  }

  const rawUsers = readTable(db, 'users');
  const safeUsers = rawUsers.map((u) => {
    const { password_hash: _drop, ...rest } = u;
    return rest;
  });

  const merged = {
    categories: readTable(db, 'categories'),
    products: readTable(db, 'products'),
    customers: readTable(db, 'customers'),
    suppliers: readTable(db, 'suppliers'),
    wholesale_stores: readTable(db, 'wholesale_stores'),
    orders: readTable(db, 'orders'),
    order_items: readTable(db, 'order_items'),
    inquiries: readTable(db, 'inquiries'),
    promotions: readTable(db, 'promotions'),
    settings: settingsMap,
    users: safeUsers,
    cart_notifications: readTable(db, 'cart_notifications'),
    order_notifications: readTable(db, 'order_notifications'),
    audit_logs: readTable(db, 'audit_logs'),
    inventory_movements: readTable(db, 'inventory_movements'),
    purchase_orders: readTable(db, 'purchase_orders'),
    purchase_order_items: readTable(db, 'purchase_order_items'),
    page_views: readTable(db, 'page_views')
  };

  db.close();

  const sourceCounts: Record<string, number> = {};
  for (const [key, val] of Object.entries(merged)) {
    sourceCounts[key] = Array.isArray(val) ? val.length : Object.keys(val).length;
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(
    OUT_FILE,
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        source: 'data/atlas_store.db',
        targetProjectId: process.env.VITE_FIREBASE_PROJECT_ID || 'wamamaye-a864f',
        sourceCounts,
        merged
      },
      null,
      2
    ),
    'utf8'
  );

  console.log(`Exported read-only snapshot from data/atlas_store.db -> ${OUT_FILE}`);
  for (const [k, n] of Object.entries(sourceCounts)) {
    console.log(`  - ${k}: ${n}`);
  }
}

main();
