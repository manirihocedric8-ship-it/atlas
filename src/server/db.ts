import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

// Ensure data directory exists
const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'atlas_store.db');

function openDatabase(): DatabaseSync {
  const tryInit = () => {
    const instance = new DatabaseSync(DB_PATH);
    instance.exec('PRAGMA journal_mode = WAL;');
    instance.exec('PRAGMA foreign_keys = ON;');
    return instance;
  };

  try {
    return tryInit();
  } catch (err) {
    console.warn('SQLite database malformed, recreating clean store DB:', err);
    for (const suffix of ['', '-wal', '-shm']) {
      const target = `${DB_PATH}${suffix}`;
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
      }
    }
    return tryInit();
  }
}

export const db = openDatabase();

export function initDatabase() {
  db.exec(`
    -- Staff and Users table
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'manager', 'salesperson', 'stockkeeper')),
      phone TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      last_login TEXT
    );

    -- Categories table
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      description TEXT,
      created_at TEXT NOT NULL
    );

    -- Products table
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      sku TEXT UNIQUE NOT NULL,
      barcode TEXT,
      category_id TEXT NOT NULL,
      brand TEXT NOT NULL,
      description TEXT NOT NULL,
      purchase_cost INTEGER NOT NULL, -- in RWF
      selling_price INTEGER NOT NULL, -- in RWF
      stock_quantity INTEGER NOT NULL DEFAULT 0,
      min_stock_level INTEGER NOT NULL DEFAULT 5,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      image_url TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (category_id) REFERENCES categories(id)
    );

    -- Inventory Movements (audit record for every stock change)
    CREATE TABLE IF NOT EXISTS inventory_movements (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      movement_type TEXT NOT NULL CHECK(movement_type IN ('purchase_received', 'sale_deduction', 'return_restock', 'manual_adjustment', 'damage_writeoff', 'expired_writeoff')),
      quantity_delta INTEGER NOT NULL,
      previous_quantity INTEGER NOT NULL,
      new_quantity INTEGER NOT NULL,
      unit_cost INTEGER,
      reference_id TEXT, -- e.g. order_id or po_id
      reason TEXT,
      notes TEXT,
      user_id TEXT,
      user_name TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    -- Suppliers table
    CREATE TABLE IF NOT EXISTS suppliers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      contact_person TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      address TEXT NOT NULL,
      balance_owed INTEGER NOT NULL DEFAULT 0, -- in RWF
      notes TEXT,
      created_at TEXT NOT NULL
    );

    -- Purchase Orders table
    CREATE TABLE IF NOT EXISTS purchase_orders (
      id TEXT PRIMARY KEY,
      po_number TEXT UNIQUE NOT NULL,
      supplier_id TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('draft', 'ordered', 'received', 'cancelled')),
      total_amount INTEGER NOT NULL DEFAULT 0,
      amount_paid INTEGER NOT NULL DEFAULT 0,
      payment_status TEXT NOT NULL CHECK(payment_status IN ('unpaid', 'partial', 'paid')),
      notes TEXT,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      received_at TEXT,
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
    );

    -- Purchase Order Items table
    CREATE TABLE IF NOT EXISTS purchase_order_items (
      id TEXT PRIMARY KEY,
      purchase_order_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_cost INTEGER NOT NULL,
      total_cost INTEGER NOT NULL,
      quantity_received INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    -- Customers table
    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT UNIQUE NOT NULL,
      email TEXT,
      address TEXT,
      district TEXT,
      total_spent INTEGER NOT NULL DEFAULT 0,
      order_count INTEGER NOT NULL DEFAULT 0,
      loyalty_points INTEGER NOT NULL DEFAULT 0,
      notes TEXT,
      created_at TEXT NOT NULL
    );

    -- Orders table (POS & Online Checkout)
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_number TEXT UNIQUE NOT NULL,
      customer_id TEXT,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT,
      delivery_address TEXT,
      district TEXT,
      order_type TEXT NOT NULL CHECK(order_type IN ('in_store', 'online_delivery')),
      payment_method TEXT NOT NULL CHECK(payment_method IN ('cash', 'momo', 'airtel', 'bank_transfer', 'card')),
      payment_status TEXT NOT NULL CHECK(payment_status IN ('pending', 'partial', 'paid', 'refunded')),
      order_status TEXT NOT NULL CHECK(order_status IN ('pending', 'processing', 'completed', 'cancelled', 'returned')),
      subtotal INTEGER NOT NULL,
      discount_amount INTEGER NOT NULL DEFAULT 0,
      delivery_fee INTEGER NOT NULL DEFAULT 0,
      tax_amount INTEGER NOT NULL DEFAULT 0,
      total_amount INTEGER NOT NULL,
      amount_paid INTEGER NOT NULL,
      notes TEXT,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (customer_id) REFERENCES customers(id)
    );

    -- Order Items table
    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      product_sku TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price INTEGER NOT NULL,
      unit_cost INTEGER NOT NULL,
      total_price INTEGER NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    -- Customer Inquiries / Leads table
    CREATE TABLE IF NOT EXISTS inquiries (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new', 'in_progress', 'resolved')),
      notes TEXT,
      created_at TEXT NOT NULL
    );

    -- Marketing Promotions & Banners
    CREATE TABLE IF NOT EXISTS promotions (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      subtitle TEXT,
      promo_code TEXT,
      discount_percent INTEGER NOT NULL DEFAULT 0,
      badge_text TEXT,
      banner_image TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      start_date TEXT,
      end_date TEXT,
      created_at TEXT NOT NULL
    );

    -- Business Settings (Key-Value)
    CREATE TABLE IF NOT EXISTS business_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    -- Audit Logs
    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      user_name TEXT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details TEXT,
      created_at TEXT NOT NULL
    );

    -- Wholesale Stores table (Wholesalers & Distributors in Rwanda)
    CREATE TABLE IF NOT EXISTS wholesale_stores (
      id TEXT PRIMARY KEY,
      store_name TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      tin_number TEXT,
      district TEXT NOT NULL,
      address TEXT NOT NULL,
      store_type TEXT NOT NULL CHECK(store_type IN ('importer', 'distributor', 'factory_rep', 'retail_chain')),
      description TEXT,
      is_verified INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    -- Admin Cart Notifications table (real-time notification when anyone adds product to cart)
    CREATE TABLE IF NOT EXISTS cart_notifications (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      product_sku TEXT NOT NULL,
      product_price INTEGER NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      customer_session TEXT NOT NULL,
      created_at TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    -- Admin Order Notifications table (real-time notification when customer completes an order)
    CREATE TABLE IF NOT EXISTS order_notifications (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      order_number TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT,
      delivery_address TEXT,
      district TEXT,
      product_summary TEXT NOT NULL,
      total_amount INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL,
      order_status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0
    );

    -- Website Page Views & Visitor Tracking table
    CREATE TABLE IF NOT EXISTS page_views (
      id TEXT PRIMARY KEY,
      visitor_id TEXT NOT NULL,
      session_id TEXT NOT NULL,
      page_url TEXT NOT NULL,
      page_title TEXT,
      device_type TEXT NOT NULL DEFAULT 'desktop',
      referrer TEXT,
      ip_address TEXT,
      date_str TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_page_views_date ON page_views(date_str);
    CREATE INDEX IF NOT EXISTS idx_page_views_visitor ON page_views(visitor_id);
  `);

  // Ensure store_id and gallery_images columns in products
  for (const colDef of ['store_id TEXT REFERENCES wholesale_stores(id)', 'gallery_images TEXT']) {
    try {
      db.exec(`ALTER TABLE products ADD COLUMN ${colDef};`);
    } catch (_e) {
      // Column already exists
    }
  }

  // Ensure store_id in users
  try {
    db.exec('ALTER TABLE users ADD COLUMN store_id TEXT;');
  } catch (_e) {
    // Column already exists
  }

  // Ensure tracking & Rwanda delivery location columns in orders
  for (const colDef of [
    "tracking_stage TEXT DEFAULT 'order_placed'",
    'tracking_notes TEXT',
    'tracking_updated_at TEXT',
    'sector TEXT',
    'cell TEXT',
    'village TEXT',
    'delivery_lat REAL',
    'delivery_lng REAL',
    'distance_km REAL'
  ]) {
    try {
      db.exec(`ALTER TABLE orders ADD COLUMN ${colDef};`);
    } catch (_e) {
      // Column already exists
    }
  }

  seedInitialData();
  ensureAdminAccount();
  seedVisitorData();
  syncApplianceCatalog();
  ensureWebsiteLogoApplied();
}

function ensureWebsiteLogoApplied() {
  const getStmt = db.prepare('SELECT value FROM business_settings WHERE key = ?');
  const setStmt = db.prepare('INSERT OR REPLACE INTO business_settings (key, value) VALUES (?, ?)');
  const done = getStmt.get('atlas_logo_applied_v1') as { value?: string } | undefined;
  if (done?.value === '1') return;

  const existingLogo = getStmt.get('logo_url') as { value?: string } | undefined;
  if (!existingLogo?.value || !existingLogo.value.trim()) {
    setStmt.run('logo_url', '/assets/aistudio/image_6d7a2e61.jpg');
  }
  setStmt.run('atlas_logo_applied_v1', '1');
}

function ensureAdminAccount() {
  const now = new Date().toISOString();
  const initialScryptHash =
    'scrypt:8e5782964ae6d3f9a5b4f95c7d08a24d:e83f4ec7910d7121ea6e65ba42b80cc695d8a7e4e4b443a328dedd02d9e1ea6f5e35557a04e8ec40843e064ad0dcc40d7a6b855fb36e75d75572060cc87de2a4';

  const existingByUsername = db
    .prepare('SELECT id, password_hash FROM users WHERE LOWER(username) = ?')
    .get('wamamaye') as { id: string; password_hash: string } | undefined;

  if (existingByUsername) {
    if (!String(existingByUsername.password_hash || '').startsWith('scrypt:')) {
      db.prepare('UPDATE users SET password_hash = ?, role = ?, is_active = 1 WHERE id = ?').run(
        initialScryptHash,
        'admin',
        existingByUsername.id
      );
    }
    return;
  }

  const emailInUse = db
    .prepare('SELECT id FROM users WHERE LOWER(email) = ?')
    .get('atlasstoreltd@gmail.com') as { id: string } | undefined;

  const adminEmail = emailInUse ? 'wamamaye@atlasstore.rw' : 'atlasstoreltd@gmail.com';
  db.prepare(`
    INSERT INTO users (id, username, email, password_hash, full_name, role, phone, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, 'admin', '+250 784 712 373', 1, ?)
  `).run('usr-wamamaye', 'wamamaye', adminEmail, initialScryptHash, 'Mwizerwa Lambert (Admin)', now);
}

function seedVisitorData() {
  const count = db.prepare('SELECT COUNT(*) as count FROM page_views').get() as { count: number };
  if (count.count > 0) return;

  const insertView = db.prepare(`
    INSERT INTO page_views (id, visitor_id, session_id, page_url, page_title, device_type, referrer, ip_address, date_str, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const now = new Date();
  const samplePages = [
    { url: '/', title: 'Atlas Store Kigali — Home' },
    { url: '/catalog', title: 'Commercial Catering & Appliances' },
    { url: '/product/prod-gas-stove-4b', title: 'Aura Milano 4-Burner Gas Stove' },
    { url: '/product/prod-espresso-barista', title: 'Barista Espresso Machine' },
    { url: '/product/prod-deep-fryer-commercial', title: 'Dual Commercial Deep Fryer' },
    { url: '/cart', title: 'Shopping Cart' }
  ];

  const devices: ('mobile' | 'desktop')[] = ['mobile', 'mobile', 'desktop', 'mobile', 'desktop'];
  const referrers = ['direct', 'google.rw', 'whatsapp', 'facebook', 'direct'];

  // Seed 45 realistic page views over the last 24 hours
  for (let i = 45; i >= 1; i--) {
    const timestamp = new Date(now.getTime() - i * 28 * 60 * 1000); // spread over hours
    const dateStr = timestamp.toISOString().split('T')[0];
    const page = samplePages[i % samplePages.length];
    const visitorNum = (i % 18) + 1; // 18 unique visitors
    const visitorId = `visitor_kgl_${visitorNum.toString().padStart(3, '0')}`;
    const sessionId = `sess_${visitorNum}_${Math.floor(i / 3)}`;
    const dev = devices[i % devices.length];
    const ref = referrers[i % referrers.length];

    insertView.run(
      `view-${timestamp.getTime()}-${Math.random().toString(36).substring(2, 6)}`,
      visitorId,
      sessionId,
      page.url,
      page.title,
      dev,
      ref,
      '197.243.100.' + (10 + (i % 80)),
      dateStr,
      timestamp.toISOString()
    );
  }
}

function seedInitialData() {
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (userCount.count > 0) {
    return; // Already seeded basic staff
  }

  const now = new Date().toISOString();
  const defaultHash = 'sha256_mock_secure_atlas_staff_hash';
  const insertUser = db.prepare(`
    INSERT INTO users (id, username, email, password_hash, full_name, role, phone, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertUser.run('usr-admin', 'admin', 'admin@atlasstore.rw', defaultHash, 'Jean-Claude Mugabo (Director)', 'admin', '+250 788 100 001', 1, now);
  insertUser.run('usr-manager', 'manager', 'manager@atlasstore.rw', defaultHash, 'Aline Uwase (Store Manager)', 'manager', '+250 788 100 002', 1, now);
  insertUser.run('usr-sales', 'sales', 'sales@atlasstore.rw', defaultHash, 'David Kwizera (Senior Cashier)', 'salesperson', '+250 788 100 003', 1, now);
  insertUser.run('usr-stock', 'stock', 'stock@atlasstore.rw', defaultHash, 'Emmanuel Habimana (Logistics)', 'stockkeeper', '+250 788 100 004', 1, now);

  // Seed Initial Suppliers
  const insertSupp = db.prepare(`
    INSERT INTO suppliers (id, name, contact_person, phone, email, address, balance_owed, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertSupp.run(
    'sup-kigali-tech',
    'Kigali Hardware & Appliances Imports Ltd',
    'Patrick Ntwari',
    '+250 788 345 678',
    'sales@kigalitechdistro.rw',
    'KN 3 Rd, Commercial Zone, Nyarugenge, Kigali',
    1850000,
    'Official distributor for commercial scales, cooking gas systems, and major home appliances.',
    now
  );

  insertSupp.run(
    'sup-great-lakes',
    'Great Lakes Home & Kitchen Distribution',
    'Clarisse Mukamana',
    '+250 788 567 890',
    'orders@greatlakesimports.rw',
    'Gikondo Industrial Zone, Sector Gikondo, Kigali',
    420000,
    'Supplies blenders, electric cookers, irons, furniture, and kitchenware.',
    now
  );

  // Seed Customers
  const insertCust = db.prepare(`
    INSERT INTO customers (id, name, phone, email, address, district, total_spent, order_count, loyalty_points, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertCust.run('cust-1', 'Dr. Kevin Gasana', '+250 788 412 890', 'kevin.gasana@gmail.com', 'KG 9 Ave, Nyarutarama', 'Gasabo', 740000, 2, 74, 'Purchased refrigerator and espresso machine.', now);
  insertCust.run('cust-2', 'Diane Mukarwego', '+250 788 920 114', 'diane.mukarwego@yahoo.fr', 'KK 15 Rd, Niboye', 'Kicukiro', 173000, 1, 17, 'Purchased gas cylinder set and electric cooker.', now);
  insertCust.run('cust-3', 'Innocent Bizimana', '+250 783 776 543', 'innocent.biz@rwanda-enterprise.com', 'KN 4 Ave, Centenary House', 'Nyarugenge', 190000, 1, 19, 'Purchased commercial digital balance scale and extension cables.', now);

  // Initial Promotion
  const insertPromo = db.prepare(`
    INSERT INTO promotions (id, title, subtitle, promo_code, discount_percent, badge_text, banner_image, is_active, start_date, end_date, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertPromo.run(
    'promo-appliances',
    'Kigali Home & Kitchen Season — Up to 15% Off Cookers, Blenders & Appliances',
    'Equip your home, restaurant, and workshop with guaranteed warranty and express delivery across Rwanda.',
    'KIGALI2026',
    10,
    'Official Promotion',
    '/src/assets/images/hero_storefront_1792661874567.jpg',
    1,
    '2026-10-01',
    '2026-11-30',
    now
  );

  // Business Settings
  const insertSetting = db.prepare('INSERT OR REPLACE INTO business_settings (key, value) VALUES (?, ?)');
  const defaultSettings: Record<string, string> = {
    business_name: 'Atlas Store Ltd',
    owner_name: 'Mwizerwa Lambert (Chez Lambert Wamamaye ku Kiranguzo)',
    tagline: 'Appliances, Cooking Gas, Kitchenware & Equipment Hub',
    phone: '0784712373',
    secondary_phone: '0787392648',
    whatsapp: '0784712373',
    callhelp: '0784712373',
    email: 'atlasstoreltd@gmail.com',
    secondary_email: 'lambertmwizerwa95@gmail.com',
    instagram: 'atlas store ltd',
    x_handle: 'altlas store ltd',
    address: 'Kigali - Nyarugenge / Cartier Mateus, Honest Alcade Legacy Mateus Building, F1 Room 04',
    opening_hours: 'Monday – Saturday: 08:00 – 20:30 | Sunday: 10:00 – 17:00',
    currency: 'RWF',
    tax_rate_percent: '18',
    delivery_fee_kigali: '2500',
    delivery_fee_upcountry: '6000',
    logo_text: 'ATLAS STORE LTD',
    logo_subtext: 'CHEZ LAMBERT WAMAMAYE KU KIRANGUZO',
    logo_url: '/assets/aistudio/image_6d7a2e61.jpg',
    momo_merchant_code: '*182*8*1*0784712373#',
    momo_number: '0784712373',
    momo_name: 'Mwizerwa Lambert / Atlas Store Ltd',
    airtel_number: '0784712373',
    airtel_name: 'Mwizerwa Lambert',
    bank_account_info: 'Bank of Kigali (BK) - Atlas Store Ltd - A/C: 00045-09887766-12',
    allow_negative_stock: '0',
    low_stock_threshold_default: '5',
    about_mission: 'Atlas Store Ltd (Chez Lambert Wamamaye ku Kiranguzo) is your trusted destination in Kigali - Nyarugenge / Cartier Mateus for cooking gas cylinders, electric cookers, refrigeration, commercial weighing scales, blenders, furniture, and verified home appliances with full local warranty.',
    about_founded: '2021',
    feature_2_sub: '(MTN MoMo: 0784712373 / 0787392648)',
    feature_4_title: 'Mateus Showroom Kigali',
    feature_4_sub: '(Cartier Mateus · Legacy Mateus Bldg F1 Room 04)',
    admin_emails: 'atlasstoreltd@gmail.com, lambertmwizerwa95@gmail.com, xedrixhuzo@gmail.com'
  };

  // Seed Initial Wholesale Stores
  const insertStore = db.prepare(`
    INSERT OR IGNORE INTO wholesale_stores (id, store_name, owner_name, phone, email, tin_number, district, address, store_type, description, is_verified, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertStore.run(
    'store-chic-flagship',
    'Atlas Store Ltd (Chez Lambert)',
    'Mwizerwa Lambert',
    '0784712373',
    'atlasstoreltd@gmail.com',
    '109845321',
    'Nyarugenge',
    'Kigali - Nyarugenge / Cartier Mateus, Honest Alcade Legacy Mateus Building, F1 Room 04',
    'distributor',
    'Main flagship store and wholesale distribution hub (Chez Lambert Wamamaye ku Kiranguzo) in Kigali Nyarugenge.',
    1,
    now
  );

  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, v);
  }
}

function syncApplianceCatalog() {
  const getSettingStmt = db.prepare('SELECT value FROM business_settings WHERE key = ?');
  const setSettingStmt = db.prepare('INSERT OR REPLACE INTO business_settings (key, value) VALUES (?, ?)');

  // Run one-time migration only once so subsequent server restarts never reset admin changes
  const alreadyMigrated = getSettingStmt.get('atlas_initial_migration_v2') as { value?: string } | undefined;
  if (alreadyMigrated?.value === '1') {
    return;
  }

  const now = new Date().toISOString();

  // Migrate legacy identity/contact rows cleanly without clobbering future custom admin edits
  const migrateSetting = (key: string, nextValue: string, legacyMatches: string[] = []) => {
    const row = getSettingStmt.get(key) as { value?: string } | undefined;
    const cur = (row?.value || '').trim();
    const lowerCur = cur.toLowerCase();
    const isLegacy =
      !cur ||
      legacyMatches.some((legacy) => {
        const lowerLeg = legacy.toLowerCase();
        return lowerCur === lowerLeg || (lowerLeg !== 'atlas store' && lowerCur.includes(lowerLeg));
      });
    if (isLegacy && cur !== nextValue) {
      setSettingStmt.run(key, nextValue);
    }
  };

  migrateSetting('business_name', 'Atlas Store Ltd', ['Atlas Store Rwanda', 'Atlas Store']);
  migrateSetting('owner_name', 'Mwizerwa Lambert (Chez Lambert Wamamaye ku Kiranguzo)', ['Cedric']);
  migrateSetting('logo_text', 'ATLAS STORE LTD', ['ATLAS STORE']);
  migrateSetting('logo_subtext', 'CHEZ LAMBERT WAMAMAYE KU KIRANGUZO', ['RWANDA · HOME']);
  migrateSetting('phone', '0784712373', ['0780679799']);
  migrateSetting('secondary_phone', '0787392648', []);
  migrateSetting('whatsapp', '0784712373', ['0780679799']);
  migrateSetting('callhelp', '0784712373', ['0780679799']);
  migrateSetting('email', 'atlasstoreltd@gmail.com', ['manirihocedric8@gmail.com']);
  migrateSetting('secondary_email', 'lambertmwizerwa95@gmail.com', []);
  migrateSetting('instagram', 'atlas store ltd', []);
  migrateSetting('x_handle', 'altlas store ltd', []);
  migrateSetting('address', 'Kigali - Nyarugenge / Cartier Mateus, Honest Alcade Legacy Mateus Building, F1 Room 04', ['CHIC', 'G-12']);
  migrateSetting('momo_merchant_code', '*182*8*1*0784712373#', ['0780679799']);
  migrateSetting('momo_number', '0784712373', ['0780679799']);
  migrateSetting('momo_name', 'Mwizerwa Lambert / Atlas Store Ltd', ['Cedric Maniriho']);
  migrateSetting('airtel_number', '0784712373', ['0780679799']);
  migrateSetting('airtel_name', 'Mwizerwa Lambert', ['Cedric Maniriho']);
  migrateSetting('bank_account_info', 'Bank of Kigali (BK) - Atlas Store Ltd - A/C: 00045-09887766-12', ['Atlas Retail Ltd']);
  migrateSetting('feature_2_sub', '(MTN MoMo: 0784712373 / 0787392648)', ['0780679799']);
  migrateSetting('feature_4_title', 'Mateus Showroom Kigali', ['CHIC Showroom']);
  migrateSetting('feature_4_sub', '(Cartier Mateus · Legacy Mateus Bldg F1 Room 04)', ['Nyarugenge Ground Floor G-12']);
  migrateSetting('about_mission', 'Atlas Store Ltd (Chez Lambert Wamamaye ku Kiranguzo) is your trusted destination in Kigali - Nyarugenge / Cartier Mateus for cooking gas cylinders, electric cookers, refrigeration, commercial weighing scales, blenders, furniture, and verified home appliances with full local warranty.', ['Atlas Store is your trusted destination in Kigali']);
  migrateSetting('admin_emails', 'atlasstoreltd@gmail.com, lambertmwizerwa95@gmail.com, xedrixhuzo@gmail.com', ['manirihocedric8@gmail.com']);

  // Seed / update flagship wholesale store if still legacy
  const insertStore = db.prepare(`
    INSERT OR IGNORE INTO wholesale_stores (id, store_name, owner_name, phone, email, tin_number, district, address, store_type, description, is_verified, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertStore.run(
    'store-chic-flagship',
    'Atlas Store Ltd (Chez Lambert)',
    'Mwizerwa Lambert',
    '0784712373',
    'atlasstoreltd@gmail.com',
    '109845321',
    'Nyarugenge',
    'Kigali - Nyarugenge / Cartier Mateus, Honest Alcade Legacy Mateus Building, F1 Room 04',
    'distributor',
    'Main flagship store and wholesale distribution hub (Chez Lambert Wamamaye ku Kiranguzo) in Kigali Nyarugenge.',
    1,
    now
  );

  db.prepare(`
    UPDATE wholesale_stores
    SET store_name = ?, owner_name = ?, phone = ?, email = ?, address = ?, description = ?
    WHERE id = 'store-chic-flagship' AND (owner_name LIKE '%Cedric%' OR phone LIKE '%0780679799%' OR address LIKE '%CHIC%')
  `).run(
    'Atlas Store Ltd (Chez Lambert)',
    'Mwizerwa Lambert',
    '0784712373',
    'atlasstoreltd@gmail.com',
    'Kigali - Nyarugenge / Cartier Mateus, Honest Alcade Legacy Mateus Building, F1 Room 04',
    'Main flagship store and wholesale distribution hub (Chez Lambert Wamamaye ku Kiranguzo) in Kigali Nyarugenge.'
  );

  try {
    db.prepare(`DELETE FROM wholesale_stores WHERE id = 'store-gikondo-wholesale' AND id NOT IN (SELECT COALESCE(store_id, '') FROM products)`).run();
  } catch {
    // ignore cleanup error
  }

  // Purge electronics like computers, phones, smartwatches, and headsets
  const deprecatedProductIds = [
    'prod-titan-x',
    'prod-aurora-14',
    'prod-apex-watch',
    'prod-sony-xm5',
    'prod-hyper-65w',
    'prod-magcase-titan',
    'prod-ergostand',
    'prod-soundpro-bt'
  ];

  for (const id of deprecatedProductIds) {
    db.prepare('DELETE FROM order_items WHERE product_id = ?').run(id);
    db.prepare('DELETE FROM purchase_order_items WHERE product_id = ?').run(id);
    db.prepare('DELETE FROM inventory_movements WHERE product_id = ?').run(id);
    db.prepare('DELETE FROM products WHERE id = ?').run(id);
  }

  const deprecatedCategories = [
    'cat-smartphones',
    'cat-laptops',
    'cat-audio',
    'cat-wearables',
    'cat-accessories'
  ];

  for (const cid of deprecatedCategories) {
    db.prepare('DELETE FROM categories WHERE id = ?').run(cid);
  }

  // 1. Categories (INSERT OR IGNORE so user-edited categories are preserved)
  const categoriesList = [
    { id: 'cat-kitchen', name: 'Kitchen & Cooking', slug: 'kitchen-cooking', description: 'Electric cookers, espresso machines, blenders, egg pans, and refrigeration' },
    { id: 'cat-commercial', name: 'Gas & Commercial Equipment', slug: 'gas-commercial', description: 'LPG gas cylinders, digital balances, scales, and carwash sprayers' },
    { id: 'cat-home', name: 'Home Living & Utility', slug: 'home-utility', description: 'Steam irons, folding ironing boards, plastic armchairs, and TV stands' },
    { id: 'cat-electronics', name: 'Electronics & Lighting', slug: 'electronics-lighting', description: 'Extension cables, smart LED bulbs, security cameras, and audio speakers' }
  ];

  const existingCats = db.prepare('SELECT COUNT(*) as count FROM categories').get() as { count: number };
  if (existingCats.count === 0) {
    const insertCat = db.prepare('INSERT OR IGNORE INTO categories (id, name, slug, description, created_at) VALUES (?, ?, ?, ?, ?)');
    for (const cat of categoriesList) {
      insertCat.run(cat.id, cat.name, cat.slug, cat.description, now);
    }
  }

  // Default demo stock removed: ensure default seeded IDs are purged once if unreferenced so admin starts clean
  const defaultSeededIds = [
    'prod-gas-cylinder',
    'prod-electric-cooker',
    'prod-espresso-machine',
    'prod-double-door-fridge',
    'prod-commercial-balance',
    'prod-precision-balance',
    'prod-heavy-blender',
    'prod-steam-iron',
    'prod-iron-table',
    'prod-carwash-gun',
    'prod-egg-pan',
    'prod-plastic-chairs',
    'prod-tv-stand',
    'prod-extension-cable',
    'prod-cctv-camera',
    'prod-led-bulbs',
    'prod-party-speaker'
  ];

  const hasOrderItemStmt = db.prepare('SELECT 1 FROM order_items WHERE product_id = ? LIMIT 1');
  const hasPoItemStmt = db.prepare('SELECT 1 FROM purchase_order_items WHERE product_id = ? LIMIT 1');

  for (const seedId of defaultSeededIds) {
    const inOrder = hasOrderItemStmt.get(seedId);
    const inPo = hasPoItemStmt.get(seedId);
    if (!inOrder && !inPo) {
      db.prepare('DELETE FROM cart_notifications WHERE product_id = ?').run(seedId);
      db.prepare('DELETE FROM inventory_movements WHERE product_id = ?').run(seedId);
      db.prepare('DELETE FROM products WHERE id = ?').run(seedId);
    }
  }

  setSettingStmt.run('atlas_initial_migration_v2', '1');
}
