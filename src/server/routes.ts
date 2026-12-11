import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db.ts';
import {
  syncCheckoutToSupabase,
  updateOrderStatusInSupabase,
  fetchOrdersFromSupabase,
  fetchOrderWithItemsFromSupabase,
  syncCategoryToServerSupabase,
  deleteCategoryInServerSupabase,
  syncProductToServerSupabase,
  deleteProductInServerSupabase
} from './supabase.ts';
import type {
  SupabaseOrderRecord,
  SupabaseOrderItemRecord,
  SupabaseCustomerRecord
} from './supabase.ts';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const { Router } = express;
export const apiRouter = Router();

function getOrCreateSessionSecret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const secretFile = path.resolve(process.cwd(), 'data', '.session_secret');
  try {
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    fs.mkdirSync(path.dirname(secretFile), { recursive: true });
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretFile, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = getOrCreateSessionSecret();

interface SessionUser {
  userId: string;
  username: string;
  email?: string;
  fullName: string;
  role: 'admin' | 'manager' | 'salesperson' | 'stockkeeper' | 'wholesaler';
  exp?: number;
}

// In-memory session map + HMAC token signing
const activeSessions = new Map<string, SessionUser>();

function signSessionToken(payload: SessionUser): string {
  const data = { ...payload, exp: Date.now() + 1000 * 60 * 60 * 24 }; // 24h expiry
  const encoded = Buffer.from(JSON.stringify(data), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const token = `${encoded}.${sig}`;
  activeSessions.set(token, data);
  return token;
}

function verifySessionToken(token: string): SessionUser | null {
  const cached = activeSessions.get(token);
  if (cached) {
    if (!cached.exp || cached.exp > Date.now()) return cached;
    activeSessions.delete(token);
  }

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionUser;
    if (parsed.exp && parsed.exp < Date.now()) return null;
    activeSessions.set(token, parsed);
    return parsed;
  } catch {
    return null;
  }
}

// Auth Middleware
function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (token) {
    const sessionUser = verifySessionToken(token);
    if (sessionUser) {
      (req as any).user = sessionUser;
      return next();
    }
  }
  return res.status(401).json({ error: 'Unauthorized: Admin authentication required' });
}

// Role Authorization Middleware
function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    if (!user || !roles.includes(user.role)) {
      return res.status(403).json({ error: `Forbidden: Requires one of [${roles.join(', ')}] permissions` });
    }
    next();
  };
}

// Audit logger helper
function logAudit(userId: string | null, userName: string | null, action: string, entityType: string, entityId: string | null, details: string) {
  try {
    const id = `aud-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    db.prepare(`
      INSERT INTO audit_logs (id, user_id, user_name, action, entity_type, entity_id, details, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, userId, userName || 'Public User', action, entityType, entityId, details, new Date().toISOString());
  } catch (err) {
    console.error('Audit log failure:', err);
  }
}

// ==========================================
// 1. AUTHENTICATION & STAFF SESSIONS
// ==========================================

function hashScryptPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyScryptPassword(plain: string, storedHash: string): boolean {
  if (!plain || !storedHash || !storedHash.startsWith('scrypt:')) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const [, salt, hexDigest] = parts;
  try {
    const derived = crypto.scryptSync(plain, salt, 64);
    const expected = Buffer.from(hexDigest, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// Admin Credential Authentication (Username + Password verified via scrypt or env override)
function handleAdminCredentialLogin(req: Request, res: Response) {
  const { username, email, password } = req.body || {};
  const rawIdentifier =
    typeof username === 'string' && username.trim()
      ? username
      : typeof email === 'string'
      ? email
      : '';
  const cleanInput = rawIdentifier.trim().toLowerCase();
  const plainPassword = typeof password === 'string' ? password.trim() : '';

  if (!cleanInput || !plainPassword) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const configuredUsername = (process.env.ADMIN_USERNAME || 'wamamaye').trim().toLowerCase();
  const envAdminPass = (process.env.ADMIN_PASSWORD || '').trim();

  // Look up matching active user
  const user = db.prepare(`
    SELECT id, username, email, password_hash, full_name, role, is_active FROM users
    WHERE (LOWER(username) = ? OR LOWER(email) = ?) AND is_active = 1
    LIMIT 1
  `).get(cleanInput, cleanInput) as any;

  if (!user) {
    // Allow env-configured ADMIN_USERNAME/ADMIN_PASSWORD even if DB row hasn't been created
    if (envAdminPass && cleanInput === configuredUsername && safeEqualText(plainPassword, envAdminPass)) {
      const now = new Date().toISOString();
      const envId = 'usr-wamamaye';
      const sessionPayload: SessionUser = {
        userId: envId,
        username: configuredUsername,
        email: 'atlasstoreltd@gmail.com',
        fullName: 'Mwizerwa Lambert (Admin)',
        role: 'admin'
      };
      const token = signSessionToken(sessionPayload);
      logAudit(envId, sessionPayload.fullName, 'ADMIN_LOGIN', 'users', envId, `Admin signed in (${configuredUsername}) at ${now}`);
      return res.json({
        token,
        user: {
          id: envId,
          username: configuredUsername,
          email: sessionPayload.email,
          fullName: sessionPayload.fullName,
          role: 'admin'
        }
      });
    }
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  if (user.role === 'admin') {
    const isEnvOverrideValid =
      Boolean(envAdminPass) &&
      cleanInput === configuredUsername &&
      safeEqualText(plainPassword, envAdminPass);
    const isHashValid = verifyScryptPassword(plainPassword, user.password_hash);

    if (!isEnvOverrideValid && !isHashValid) {
      return res.status(401).json({ error: 'Invalid admin username or password.' });
    }
  } else {
    // Non-admin staff accounts with scrypt hash must pass verification; legacy evaluation rows require non-empty password
    if (String(user.password_hash || '').startsWith('scrypt:')) {
      if (!verifyScryptPassword(plainPassword, user.password_hash)) {
        return res.status(401).json({ error: 'Invalid username or password.' });
      }
    }
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE users SET last_login = ? WHERE id = ?').run(now, user.id);

  const sessionPayload: SessionUser = {
    userId: user.id,
    username: user.username,
    email: user.email,
    fullName: user.full_name,
    role: user.role
  };

  const token = signSessionToken(sessionPayload);
  logAudit(
    user.id,
    user.full_name,
    user.role === 'admin' ? 'ADMIN_LOGIN' : 'LOGIN',
    'users',
    user.id,
    `${user.role} logged in (${user.username})`
  );

  return res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.full_name,
      role: user.role
    }
  });
}

apiRouter.post('/auth/login', handleAdminCredentialLogin);
apiRouter.post('/auth/admin-login', handleAdminCredentialLogin);
apiRouter.post('/admin/login', handleAdminCredentialLogin);

apiRouter.post('/auth/gmail-login', (_req: Request, res: Response) => {
  return res.status(403).json({
    error: 'Admin login requires the authorized admin username and password.'
  });
});

apiRouter.post('/auth/change-admin-password', requireAuth, requireRole('admin'), (req: Request, res: Response) => {
  const { current_password, new_password } = req.body || {};
  const user = (req as any).user as SessionUser;
  if (typeof new_password !== 'string' || new_password.trim().length < 4) {
    return res.status(400).json({ error: 'New password must be at least 4 characters.' });
  }
  const dbUser = db.prepare('SELECT id, password_hash FROM users WHERE id = ?').get(user.userId) as any;
  if (!dbUser) {
    return res.status(404).json({ error: 'Admin user record not found.' });
  }
  if (typeof current_password !== 'string' || !verifyScryptPassword(current_password.trim(), dbUser.password_hash)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }
  const nextHash = hashScryptPassword(new_password.trim());
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(nextHash, dbUser.id);
  logAudit(user.userId, user.fullName, 'ADMIN_PASSWORD_CHANGED', 'users', user.userId, 'Updated admin login password hash');
  return res.json({ success: true });
});

apiRouter.get('/auth/staff-accounts', requireAuth, (_req: Request, res: Response) => {
  const users = db.prepare('SELECT id, username, email, full_name, role, phone, is_active, last_login FROM users').all();
  res.json(users);
});

apiRouter.post('/auth/switch-role', (req: Request, res: Response) => {
  const { role } = req.body || {};
  if (role === 'admin') {
    return res.status(403).json({ error: 'Admin login requires authorized admin username and password.' });
  }

  const allowedStaffRoles: Record<string, { id: string; username: string; email: string; full_name: string }> = {
    manager: { id: 'usr-manager', username: 'manager', email: 'manager@atlasstore.rw', full_name: 'Jean Paul Habimana (Store Manager)' },
    salesperson: { id: 'usr-sales', username: 'sales', email: 'sales@atlasstore.rw', full_name: 'Aline Mukamana (POS Cashier)' },
    stockkeeper: { id: 'usr-stock', username: 'stock', email: 'stock@atlasstore.rw', full_name: 'Eric Ndayishimiye (Warehouse)' },
    wholesaler: { id: 'usr-wholesaler', username: 'wholesaler', email: 'wholesale@atlasstore.rw', full_name: 'Patrick Ntwari (Wholesale Partner)' }
  };

  let user = db.prepare('SELECT id, username, email, full_name, role FROM users WHERE role = ? LIMIT 1').get(role) as any;
  if (!user && allowedStaffRoles[role]) {
    const now = new Date().toISOString();
    const seed = allowedStaffRoles[role];
    user = { ...seed, role };
    try {
      db.prepare(`
        INSERT OR IGNORE INTO users (id, username, email, password_hash, full_name, role, phone, is_active, created_at)
        VALUES (?, ?, ?, 'staff_role_account', ?, ?, '+250 784 712 373', 1, ?)
      `).run(seed.id, seed.username, seed.email, seed.full_name, role, now);
    } catch (_e) {}
  }

  if (!user) {
    return res.status(400).json({ error: 'Unsupported staff role requested' });
  }

  const token = signSessionToken({
    userId: user.id,
    username: user.username,
    email: user.email,
    fullName: user.full_name,
    role: user.role
  });

  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.full_name,
      role: user.role
    }
  });
});

apiRouter.get('/auth/me', requireAuth, (req: Request, res: Response) => {
  res.json({ user: (req as any).user });
});

// Secure image upload (for Logo, Products, Showroom banners)
apiRouter.post('/upload', requireAuth, requireRole('admin', 'manager', 'wholesaler'), (req: Request, res: Response) => {
  const { dataUrl, folder } = req.body;
  if (typeof dataUrl !== 'string') {
    return res.status(400).json({ error: 'Image file data is required' });
  }

  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return res.status(400).json({ error: 'Unsupported image format. Use PNG, JPG, WebP, or GIF.' });
  }

  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 5 * 1024 * 1024) {
    return res.status(400).json({ error: 'Image file size must be 5MB or smaller.' });
  }

  const safeFolder = folder === 'logos' || folder === 'banners' ? folder : 'products';
  const uploadBase = path.resolve(process.cwd(), 'public', 'uploads');
  const targetDir = path.resolve(uploadBase, safeFolder);
  if (!targetDir.startsWith(uploadBase + path.sep)) {
    return res.status(400).json({ error: 'Invalid upload directory' });
  }

  fs.mkdirSync(targetDir, { recursive: true });
  const safeFilename = `${safeFolder}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const resolvedFile = path.resolve(targetDir, safeFilename);
  if (!resolvedFile.startsWith(targetDir + path.sep)) {
    return res.status(400).json({ error: 'Invalid upload path' });
  }

  fs.writeFileSync(resolvedFile, buffer);
  const publicUrl = `/uploads/${safeFolder}/${safeFilename}`;
  const user = (req as any).user;
  logAudit(user?.userId || null, user?.fullName || 'Admin', 'UPLOAD_IMAGE', 'media', safeFilename, `Uploaded image (${safeFolder}) -> ${publicUrl}`);

  res.status(201).json({ success: true, url: publicUrl });
});

// ==========================================
// 2. PRODUCTS & CATEGORIES
// ==========================================

apiRouter.get('/categories', (_req: Request, res: Response) => {
  const categories = db.prepare(`
    SELECT c.*, COUNT(p.id) as product_count 
    FROM categories c
    LEFT JOIN products p ON c.id = p.category_id AND p.is_active = 1
    GROUP BY c.id
    ORDER BY c.name ASC
  `).all();
  res.json(categories);
});

apiRouter.post('/categories', requireAuth, requireRole('admin', 'manager', 'wholesaler'), (req: Request, res: Response) => {
  const { name, description, id: providedId, slug: providedSlug } = req.body;
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (!trimmedName) {
    return res.status(400).json({ error: 'Category name is required' });
  }

  const slug =
    (typeof providedSlug === 'string' && providedSlug.trim()) ||
    trimmedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') ||
    `cat-${Date.now()}`;
  const id = (typeof providedId === 'string' && providedId.trim()) || `cat-${slug}`;
  const now = new Date().toISOString();
  const user = (req as any).user;

  try {
    const existing = db
      .prepare('SELECT id FROM categories WHERE id = ? OR slug = ? OR LOWER(name) = LOWER(?)')
      .get(id, slug, trimmedName) as any;

    if (existing) {
      return res.status(409).json({ error: 'A category with this name already exists' });
    }

    db.prepare('INSERT INTO categories (id, name, slug, description, created_at) VALUES (?, ?, ?, ?, ?)').run(
      id,
      trimmedName,
      slug,
      typeof description === 'string' ? description.trim() : '',
      now
    );

    const created = {
      id,
      name: trimmedName,
      slug,
      description: typeof description === 'string' ? description.trim() : '',
      product_count: 0,
      created_at: now
    };

    logAudit(user?.userId || null, user?.fullName || 'Store Admin', 'CREATE_CATEGORY', 'categories', id, `Created category ${trimmedName}`);
    syncCategoryToServerSupabase(created).catch(() => {});
    res.status(201).json({ ...created, category: created });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to create category' });
  }
});

apiRouter.put('/categories/:id', requireAuth, requireRole('admin', 'manager'), (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, description } = req.body;
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (!trimmedName) {
    return res.status(400).json({ error: 'Category name is required' });
  }

  const slug =
    trimmedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || id;
  const user = (req as any).user;

  try {
    const existing = db.prepare('SELECT id FROM categories WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ error: 'Category not found' });
    }

    const dup = db
      .prepare('SELECT id FROM categories WHERE (slug = ? OR LOWER(name) = LOWER(?)) AND id != ?')
      .get(slug, trimmedName, id) as any;
    if (dup) {
      return res.status(409).json({ error: 'Another category with this name already exists' });
    }

    db.prepare('UPDATE categories SET name = ?, slug = ?, description = ? WHERE id = ?').run(
      trimmedName,
      slug,
      typeof description === 'string' ? description.trim() : '',
      id
    );

    const updated = db.prepare(`
      SELECT c.*, COUNT(p.id) as product_count
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id AND p.is_active = 1
      WHERE c.id = ?
      GROUP BY c.id
    `).get(id);

    logAudit(user?.userId || null, user?.fullName || 'Admin', 'UPDATE_CATEGORY', 'categories', id, `Updated category to "${trimmedName}"`);
    if (updated) {
      syncCategoryToServerSupabase(updated as any).catch(() => {});
    }
    res.json({ success: true, category: updated });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to update category' });
  }
});

apiRouter.delete('/categories/:id', requireAuth, requireRole('admin', 'manager'), (req: Request, res: Response) => {
  const { id } = req.params;
  const user = (req as any).user;

  try {
    const usage = db.prepare('SELECT COUNT(*) as count FROM products WHERE category_id = ?').get(id) as any;
    if (usage && usage.count > 0) {
      return res.status(400).json({ error: `Cannot delete category while ${usage.count} product(s) are assigned to it.` });
    }

    const result = db.prepare('DELETE FROM categories WHERE id = ?').run(id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Category not found' });
    }

    logAudit(user?.userId || null, user?.fullName || 'Store Admin', 'DELETE_CATEGORY', 'categories', id, `Deleted empty category ${id}`);
    deleteCategoryInServerSupabase(id).catch(() => {});
    res.json({ success: true, id });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to delete category' });
  }
});

function hydrateProductGallery(row: any) {
  if (!row) return row;
  let gallery: string[] = [];
  if (Array.isArray(row.gallery_images)) {
    gallery = row.gallery_images;
  } else if (typeof row.gallery_images === 'string' && row.gallery_images.trim()) {
    try {
      const parsed = JSON.parse(row.gallery_images);
      if (Array.isArray(parsed)) gallery = parsed.filter((x) => typeof x === 'string' && x.trim().length > 0);
    } catch {
      gallery = [];
    }
  }
  if (gallery.length === 0 && row.image_url) {
    gallery = [row.image_url];
  }
  return { ...row, gallery_images: gallery };
}

apiRouter.get('/products', (req: Request, res: Response) => {
  const { category, search, minPrice, maxPrice, sort, lowStockOnly, activeOnly, storeId } = req.query;

  let query = `
    SELECT p.*, c.name as category_name, s.store_name as store_name
    FROM products p
    JOIN categories c ON p.category_id = c.id
    LEFT JOIN wholesale_stores s ON p.store_id = s.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (activeOnly !== 'false') {
    query += ` AND p.is_active = 1`;
  }

  if (storeId && storeId !== 'all') {
    query += ` AND p.store_id = ?`;
    params.push(storeId);
  }

  if (category && category !== 'all') {
    query += ` AND (p.category_id = ? OR c.slug = ?)`;
    params.push(category, category);
  }

  if (search) {
    query += ` AND (p.name LIKE ? OR p.brand LIKE ? OR p.sku LIKE ? OR p.description LIKE ? OR s.store_name LIKE ?)`;
    const s = `%${search}%`;
    params.push(s, s, s, s, s);
  }

  if (minPrice) {
    query += ` AND p.selling_price >= ?`;
    params.push(Number(minPrice));
  }

  if (maxPrice) {
    query += ` AND p.selling_price <= ?`;
    params.push(Number(maxPrice));
  }

  if (lowStockOnly === 'true') {
    query += ` AND p.stock_quantity <= p.min_stock_level`;
  }

  // Sorting
  if (sort === 'price_asc') {
    query += ` ORDER BY p.selling_price ASC`;
  } else if (sort === 'price_desc') {
    query += ` ORDER BY p.selling_price DESC`;
  } else if (sort === 'newest') {
    query += ` ORDER BY p.created_at DESC`;
  } else if (sort === 'stock_low') {
    query += ` ORDER BY p.stock_quantity ASC`;
  } else {
    // Featured first, then newest
    query += ` ORDER BY p.is_featured DESC, p.created_at DESC`;
  }

  const products = db.prepare(query).all(...params).map(hydrateProductGallery);
  res.json(products);
});

apiRouter.get('/products/:id', (req: Request, res: Response) => {
  const product = db.prepare(`
    SELECT p.*, c.name as category_name, s.store_name as store_name
    FROM products p 
    JOIN categories c ON p.category_id = c.id 
    LEFT JOIN wholesale_stores s ON p.store_id = s.id
    WHERE p.id = ?
  `).get(req.params.id) as any;

  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }

  const movements = db.prepare(`
    SELECT * FROM inventory_movements 
    WHERE product_id = ? 
    ORDER BY created_at DESC 
    LIMIT 20
  `).all(req.params.id);

  res.json({ ...hydrateProductGallery(product), movements });
});

apiRouter.post('/products', requireAuth, requireRole('admin', 'manager', 'wholesaler'), (req: Request, res: Response) => {
  const {
    id: providedId, name, sku, barcode, category_id, category_name, brand, description,
    purchase_cost, selling_price, initial_stock, min_stock_level,
    is_featured, image_url, gallery_images, store_id
  } = req.body;

  if (!name || !sku || !category_id) {
    return res.status(400).json({ error: 'Name, SKU, and category are required' });
  }

  const id = (typeof providedId === 'string' && providedId.trim()) || `prod-${Date.now()}`;
  const now = new Date().toISOString();
  const user = (req as any).user;
  const stock = initial_stock !== undefined ? Number(initial_stock) || 0 : 10;
  const cost = Number(purchase_cost) || 0;
  const price = selling_price !== undefined ? Number(selling_price) || cost : cost;
  const assignedStoreId = store_id || user.store_id || null;
  const galleryList: string[] = Array.isArray(gallery_images)
    ? gallery_images.filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0)
    : typeof image_url === 'string' && image_url.trim()
    ? [image_url.trim()]
    : [];
  const primaryImageUrl =
    (typeof image_url === 'string' && image_url.trim()) ||
    galleryList[0] ||
    '/assets/images/prod_electric_cooker_1792663327882.jpg';

  db.exec('BEGIN TRANSACTION');
  try {
    const existingCat = db.prepare('SELECT id FROM categories WHERE id = ?').get(category_id) as any;
    if (!existingCat) {
      const catLabel = (typeof category_name === 'string' && category_name.trim()) || category_id.replace(/^cat-/, '').replace(/-/g, ' ') || 'General Appliances';
      const catSlug = catLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || category_id;
      db.prepare('INSERT OR IGNORE INTO categories (id, name, slug, description, created_at) VALUES (?, ?, ?, ?, ?)').run(
        category_id,
        catLabel,
        catSlug,
        '',
        now
      );
    }

    db.prepare(`
      INSERT INTO products (
        id, name, sku, barcode, category_id, brand, description,
        purchase_cost, selling_price, stock_quantity, min_stock_level,
        is_featured, is_active, image_url, gallery_images, store_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)
    `).run(
      id, name, sku, barcode || null, category_id, brand || 'Atlas', description || '',
      cost, price, stock, Number(min_stock_level) || 3,
      is_featured ? 1 : 0, primaryImageUrl, JSON.stringify(galleryList),
      assignedStoreId,
      now, now
    );

    if (stock > 0) {
      db.prepare(`
        INSERT INTO inventory_movements (
          id, product_id, movement_type, quantity_delta, previous_quantity,
          new_quantity, unit_cost, reference_id, reason, notes, user_id, user_name, created_at
        ) VALUES (?, ?, 'purchase_received', ?, 0, ?, ?, 'INITIAL-STOCK', 'Initial Product Registration', 'Initial recorded inventory', ?, ?, ?)
      `).run(
        `mov-${Date.now()}`, id, stock, stock, cost, user.userId, user.fullName, now
      );
    }

    db.exec('COMMIT');
    const rawCreatedProduct = db.prepare(`
      SELECT p.*, c.name as category_name, s.store_name as store_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN wholesale_stores s ON p.store_id = s.id
      WHERE p.id = ?
    `).get(id) as any;
    const createdProduct = hydrateProductGallery(rawCreatedProduct);
    logAudit(user.userId, user.fullName, 'CREATE_PRODUCT', 'products', id, `Created product ${name} (SKU: ${sku}) with ${stock} initial units`);
    if (createdProduct) {
      syncProductToServerSupabase(createdProduct).catch(() => {});
    }
    res.status(201).json({ id, name, sku, stock_quantity: stock, store_id: assignedStoreId, product: createdProduct });
  } catch (err: any) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Failed to create product' });
  }
});

apiRouter.put('/products/:id', requireAuth, requireRole('admin', 'manager', 'wholesaler'), (req: Request, res: Response) => {
  const { id } = req.params;
  const {
    name, sku, barcode, category_id, brand, description,
    purchase_cost, selling_price, stock_quantity, min_stock_level, is_featured, is_active, image_url, gallery_images, store_id
  } = req.body;

  const now = new Date().toISOString();
  const user = (req as any).user;

  db.exec('BEGIN TRANSACTION');
  try {
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as any;
    if (!existing) {
      db.exec('ROLLBACK');
      return res.status(404).json({ error: 'Product not found' });
    }

    const nextStock = stock_quantity !== undefined && stock_quantity !== null ? Number(stock_quantity) : existing.stock_quantity;

    const serializedGallery = Array.isArray(gallery_images)
      ? JSON.stringify(gallery_images.filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0))
      : null;

    db.prepare(`
      UPDATE products SET
        name = COALESCE(?, name),
        sku = COALESCE(?, sku),
        barcode = COALESCE(?, barcode),
        category_id = COALESCE(?, category_id),
        brand = COALESCE(?, brand),
        description = COALESCE(?, description),
        purchase_cost = COALESCE(?, purchase_cost),
        selling_price = COALESCE(?, selling_price),
        stock_quantity = ?,
        min_stock_level = COALESCE(?, min_stock_level),
        is_featured = COALESCE(?, is_featured),
        is_active = COALESCE(?, is_active),
        image_url = COALESCE(?, image_url),
        gallery_images = COALESCE(?, gallery_images),
        store_id = COALESCE(?, store_id),
        updated_at = ?
      WHERE id = ?
    `).run(
      name ?? null,
      sku ?? null,
      barcode ?? null,
      category_id ?? null,
      brand ?? null,
      description ?? null,
      purchase_cost !== undefined ? Number(purchase_cost) : null,
      selling_price !== undefined ? Number(selling_price) : null,
      nextStock,
      min_stock_level !== undefined ? Number(min_stock_level) : null,
      is_featured === undefined ? null : (is_featured ? 1 : 0),
      is_active === undefined ? null : (is_active ? 1 : 0),
      image_url ?? null,
      serializedGallery,
      store_id === '' ? null : (store_id ?? null),
      now,
      id
    );

    if (nextStock !== existing.stock_quantity) {
      const delta = nextStock - existing.stock_quantity;
      db.prepare(`
        INSERT INTO inventory_movements (
          id, product_id, movement_type, quantity_delta, previous_quantity,
          new_quantity, unit_cost, reason, notes, user_id, user_name, created_at
        ) VALUES (?, ?, 'manual_adjustment', ?, ?, ?, ?, 'Product Edit Stock Update', 'Updated from Admin Product Editor', ?, ?, ?)
      `).run(
        `mov-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
        id, delta, existing.stock_quantity, nextStock,
        purchase_cost !== undefined ? Number(purchase_cost) : existing.purchase_cost,
        user.userId, user.fullName, now
      );
    }

    db.exec('COMMIT');
    const rawUpdatedProduct = db.prepare(`
      SELECT p.*, c.name as category_name, s.store_name as store_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN wholesale_stores s ON p.store_id = s.id
      WHERE p.id = ?
    `).get(id);
    const updatedProduct = hydrateProductGallery(rawUpdatedProduct);

    logAudit(user.userId, user.fullName, 'UPDATE_PRODUCT', 'products', id, `Updated product "${name || existing.name}" (SKU: ${sku || existing.sku})`);
    if (updatedProduct) {
      syncProductToServerSupabase(updatedProduct as any).catch(() => {});
    }
    res.json({ success: true, id, product: updatedProduct });
  } catch (err: any) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Failed to update product' });
  }
});

apiRouter.delete('/products/:id', requireAuth, requireRole('admin', 'manager'), (req: Request, res: Response) => {
  const { id } = req.params;
  const user = (req as any).user;

  try {
    const existing = db.prepare('SELECT id, name, sku FROM products WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const orderRefs = db.prepare('SELECT COUNT(*) as count FROM order_items WHERE product_id = ?').get(id) as { count: number };
    const poRefs = db.prepare('SELECT COUNT(*) as count FROM purchase_order_items WHERE product_id = ?').get(id) as { count: number };

    if ((orderRefs?.count || 0) > 0 || (poRefs?.count || 0) > 0) {
      db.prepare('UPDATE products SET is_active = 0, updated_at = ? WHERE id = ?').run(new Date().toISOString(), id);
      const archivedProd = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as any;
      if (archivedProd) syncProductToServerSupabase(archivedProd).catch(() => {});
      logAudit(user.userId, user.fullName, 'ARCHIVE_PRODUCT', 'products', id, `Archived product "${existing.name}" (linked to past orders)`);
      return res.json({ success: true, id, archived: true });
    }

    db.prepare('DELETE FROM inventory_movements WHERE product_id = ?').run(id);
    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    deleteProductInServerSupabase(id).catch(() => {});
    logAudit(user.userId, user.fullName, 'DELETE_PRODUCT', 'products', id, `Deleted product "${existing.name}" (SKU: ${existing.sku})`);
    res.json({ success: true, id, deleted: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to delete product' });
  }
});

// ==========================================
// 3. INVENTORY MOVEMENTS & AUDITS
// ==========================================

apiRouter.get('/inventory/movements', requireAuth, (_req: Request, res: Response) => {
  const movements = db.prepare(`
    SELECT m.*, p.name as product_name, p.sku as product_sku
    FROM inventory_movements m
    JOIN products p ON m.product_id = p.id
    ORDER BY m.created_at DESC
    LIMIT 100
  `).all();
  res.json(movements);
});

apiRouter.get('/inventory/low-stock', requireAuth, (_req: Request, res: Response) => {
  const lowStock = db.prepare(`
    SELECT p.*, c.name as category_name
    FROM products p
    JOIN categories c ON p.category_id = c.id
    WHERE p.is_active = 1 AND p.stock_quantity <= p.min_stock_level
    ORDER BY p.stock_quantity ASC
  `).all();
  res.json(lowStock);
});

// Manual Stock Adjustment (Audited, prevents accidental negative inventory unless authorized)
apiRouter.post('/inventory/adjust', requireAuth, requireRole('admin', 'manager', 'stockkeeper'), (req: Request, res: Response) => {
  const { product_id, quantity_delta, movement_type, reason, notes } = req.body;
  const user = (req as any).user;

  if (!product_id || quantity_delta === undefined || !movement_type || !reason) {
    return res.status(400).json({ error: 'Product, delta, movement type, and explicit reason are required' });
  }

  const delta = Number(quantity_delta);
  if (isNaN(delta) || delta === 0) {
    return res.status(400).json({ error: 'Quantity delta must be non-zero number' });
  }

  db.exec('BEGIN TRANSACTION');
  try {
    const prod = db.prepare('SELECT id, name, stock_quantity, purchase_cost FROM products WHERE id = ?').get(product_id) as any;
    if (!prod) {
      throw new Error('Product not found');
    }

    const previous = prod.stock_quantity;
    const next = previous + delta;

    if (next < 0) {
      throw new Error(`Inventory cannot be negative. Current stock is ${previous}, cannot deduct ${Math.abs(delta)}`);
    }

    const now = new Date().toISOString();
    const movId = `mov-${Date.now()}`;

    // Update product stock
    db.prepare('UPDATE products SET stock_quantity = ?, updated_at = ? WHERE id = ?').run(next, now, product_id);

    // Record movement audit
    db.prepare(`
      INSERT INTO inventory_movements (
        id, product_id, movement_type, quantity_delta, previous_quantity,
        new_quantity, unit_cost, reason, notes, user_id, user_name, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      movId, product_id, movement_type, delta, previous, next,
      prod.purchase_cost, reason, notes || '', user.userId, user.fullName, now
    );

    db.exec('COMMIT');
    logAudit(user.userId, user.fullName, 'ADJUST_STOCK', 'products', product_id, `Adjusted ${prod.name} by ${delta > 0 ? '+' : ''}${delta}. Reason: ${reason}`);
    res.json({ success: true, product_id, previous_quantity: previous, new_quantity: next });
  } catch (err: any) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Stock adjustment failed' });
  }
});

// ==========================================
// 4. ORDERS & SALES (POS & ONLINE CHECKOUT)
// ==========================================

apiRouter.get('/orders', requireAuth, async (req: Request, res: Response) => {
  const { status, type } = req.query;
  let q = `
    SELECT orders.*,
      (SELECT GROUP_CONCAT(product_name || ' (x' || quantity || ')', ', ') FROM order_items WHERE order_id = orders.id) as product_name
    FROM orders WHERE 1=1
  `;
  const params: any[] = [];

  if (status && status !== 'all') {
    q += ' AND order_status = ?';
    params.push(status);
  }
  if (type && type !== 'all') {
    q += ' AND order_type = ?';
    params.push(type);
  }

  q += ' ORDER BY created_at DESC';
  const localOrders = db.prepare(q).all(...params) as any[];

  const supaOrders = await fetchOrdersFromSupabase({
    status: typeof status === 'string' ? status : undefined,
    type: typeof type === 'string' ? type : undefined
  });

  if (supaOrders.length === 0) {
    return res.json(localOrders);
  }

  const mergedMap = new Map<string, any>();
  for (const o of localOrders) {
    mergedMap.set(o.id, o);
  }
  for (const so of supaOrders) {
    if (!mergedMap.has(so.id)) {
      mergedMap.set(so.id, so);
    }
  }

  const merged = Array.from(mergedMap.values()).sort(
    (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
  );
  res.json(merged);
});

apiRouter.get('/orders/:id', async (req: Request, res: Response) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ? OR order_number = ?').get(req.params.id, req.params.id) as any;
  if (order) {
    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
    return res.json({ ...order, items });
  }

  const supaOrder = await fetchOrderWithItemsFromSupabase(req.params.id);
  if (supaOrder) {
    return res.json(supaOrder);
  }

  return res.status(404).json({ error: 'Order not found' });
});

// CREATE ORDER — Strictly transactional: validates real stock, prevents overselling, reduces stock, records movement, syncs to Supabase
apiRouter.post('/orders', async (req: Request, res: Response) => {
  const {
    customer_id, customer_name, customer_phone, customer_email,
    delivery_address, district, sector, cell, village,
    delivery_lat, delivery_lng, distance_km,
    order_type, payment_method,
    items, notes, discount_amount, delivery_fee, checkout_date
  } = req.body;

  if (!customer_name || !customer_phone || !items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Customer name, phone, and order items are required' });
  }

  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const user = (req as any).user || (bearerToken ? verifySessionToken(bearerToken) : null);
  const createdBy = user ? user.fullName : 'Customer Self-Checkout';
  const userId = user ? user.userId : null;
  const isPos = order_type === 'in_store';
  const now = typeof checkout_date === 'string' && checkout_date.trim() ? checkout_date.trim() : new Date().toISOString();
  const orderId = `ord-${Date.now()}`;
  const orderNumber = `ATL-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  let supabaseOrderPayload: SupabaseOrderRecord | null = null;
  let supabaseOrderItems: SupabaseOrderItemRecord[] = [];
  let supabaseCustomerPayload: SupabaseCustomerRecord | null = null;

  db.exec('BEGIN TRANSACTION');
  try {
    let subtotal = 0;
    const validatedItems: any[] = [];

    // Step 1: Validate all items and their inventory before touching any row
    for (const item of items) {
      const prod = db.prepare('SELECT id, name, sku, selling_price, purchase_cost, stock_quantity, is_active FROM products WHERE id = ?').get(item.product_id) as any;
      if (!prod || !prod.is_active) {
        throw new Error(`Product "${item.product_name || item.product_id}" is no longer available.`);
      }

      const requestedQty = Number(item.quantity) || 1;
      if (requestedQty <= 0) {
        throw new Error(`Invalid quantity for product "${prod.name}".`);
      }

      if (prod.stock_quantity < requestedQty) {
        throw new Error(`Insufficient stock for "${prod.name}". Available: ${prod.stock_quantity}, Requested: ${requestedQty}.`);
      }

      const lineTotal = prod.selling_price * requestedQty;
      subtotal += lineTotal;

      validatedItems.push({
        product_id: prod.id,
        name: prod.name,
        sku: prod.sku,
        quantity: requestedQty,
        unit_price: prod.selling_price,
        unit_cost: prod.purchase_cost,
        line_total: lineTotal,
        current_stock: prod.stock_quantity
      });
    }

    const discount = Number(discount_amount) || 0;
    const delivery = delivery_fee !== undefined && delivery_fee !== null ? Number(delivery_fee) : (isPos ? 0 : 2500);
    const totalAmount = Math.max(0, subtotal - discount + delivery);
    const paymentStatus = isPos ? 'paid' : (payment_method === 'cash' ? 'pending' : 'paid');
    const orderStatus = isPos ? 'completed' : 'processing';
    const amountPaid = paymentStatus === 'paid' ? totalAmount : 0;
    const resolvedAddress = delivery_address || (isPos ? 'In-Store Walk-in' : 'Kigali, Rwanda');
    const resolvedDistrict = district || 'Nyarugenge';
    const resolvedSector = typeof sector === 'string' && sector.trim() ? sector.trim() : null;
    const resolvedCell = typeof cell === 'string' && cell.trim() ? cell.trim() : null;
    const resolvedVillage = typeof village === 'string' && village.trim() ? village.trim() : null;
    const resolvedLat = delivery_lat !== undefined && delivery_lat !== null && Number.isFinite(Number(delivery_lat)) ? Number(delivery_lat) : null;
    const resolvedLng = delivery_lng !== undefined && delivery_lng !== null && Number.isFinite(Number(delivery_lng)) ? Number(delivery_lng) : null;
    const resolvedDistanceKm = distance_km !== undefined && distance_km !== null && Number.isFinite(Number(distance_km)) ? Number(distance_km) : null;
    const resolvedOrderType = order_type || 'online_delivery';
    const resolvedPaymentMethod = payment_method || 'cash';
    const resolvedNotes = notes || '';

    const initialTrackingStage = isPos ? 'delivered' : 'pending';

    // Step 2: Insert order
    db.prepare(`
      INSERT INTO orders (
        id, order_number, customer_id, customer_name, customer_phone, customer_email,
        delivery_address, district, sector, cell, village, delivery_lat, delivery_lng, distance_km,
        order_type, payment_method, payment_status, order_status,
        subtotal, discount_amount, delivery_fee, tax_amount, total_amount, amount_paid,
        notes, tracking_stage, tracking_updated_at, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      orderId, orderNumber, customer_id || null, customer_name, customer_phone, customer_email || null,
      resolvedAddress, resolvedDistrict, resolvedSector, resolvedCell, resolvedVillage,
      resolvedLat, resolvedLng, resolvedDistanceKm,
      resolvedOrderType, resolvedPaymentMethod, paymentStatus, orderStatus,
      subtotal, discount, delivery, totalAmount, amountPaid, resolvedNotes, initialTrackingStage, now, createdBy, now
    );

    supabaseOrderPayload = {
      id: orderId,
      order_number: orderNumber,
      customer_id: customer_id || null,
      customer_name,
      customer_phone,
      customer_email: customer_email || null,
      delivery_address: resolvedAddress,
      district: resolvedDistrict,
      order_type: resolvedOrderType,
      payment_method: resolvedPaymentMethod,
      payment_status: paymentStatus,
      order_status: orderStatus,
      subtotal,
      discount_amount: discount,
      delivery_fee: delivery,
      tax_amount: 0,
      total_amount: totalAmount,
      amount_paid: amountPaid,
      notes: resolvedNotes,
      tracking_stage: initialTrackingStage,
      tracking_updated_at: now,
      created_by: createdBy,
      checkout_date: now,
      created_at: now
    };

    // Step 3: Insert order items & Deduct stock & Record inventory movements
    for (const item of validatedItems) {
      const orderItemId = `item-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      db.prepare(`
        INSERT INTO order_items (
          id, order_id, product_id, product_name, product_sku,
          quantity, unit_price, unit_cost, total_price
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        orderItemId,
        orderId, item.product_id, item.name, item.sku,
        item.quantity, item.unit_price, item.unit_cost, item.line_total
      );

      supabaseOrderItems.push({
        id: orderItemId,
        order_id: orderId,
        product_id: item.product_id,
        product_name: item.name,
        product_sku: item.sku,
        quantity: item.quantity,
        unit_price: item.unit_price,
        unit_cost: item.unit_cost,
        total_price: item.line_total
      });

      const newStock = item.current_stock - item.quantity;
      db.prepare('UPDATE products SET stock_quantity = ?, updated_at = ? WHERE id = ?').run(newStock, now, item.product_id);

      db.prepare(`
        INSERT INTO inventory_movements (
          id, product_id, movement_type, quantity_delta, previous_quantity,
          new_quantity, unit_cost, reference_id, reason, notes, user_id, user_name, created_at
        ) VALUES (?, ?, 'sale_deduction', ?, ?, ?, ?, ?, 'Sale Deduction', ?, ?, ?, ?)
      `).run(
        `mov-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        item.product_id, -item.quantity, item.current_stock, newStock,
        item.unit_cost, orderNumber, `Order ${orderNumber} (${isPos ? 'In-store POS' : 'Online order'})`,
        userId, createdBy, now
      );
    }

    // Step 4: Upsert customer profile if customer phone provided
    if (customer_phone) {
      const existingCust = db.prepare('SELECT id, total_spent, order_count, loyalty_points, created_at FROM customers WHERE phone = ?').get(customer_phone) as any;
      if (existingCust) {
        const nextSpent = existingCust.total_spent + totalAmount;
        const nextCount = existingCust.order_count + 1;
        const nextPoints = existingCust.loyalty_points + Math.floor(totalAmount / 10000);
        db.prepare(`
          UPDATE customers SET
            total_spent = ?,
            order_count = ?,
            loyalty_points = ?,
            name = COALESCE(?, name),
            email = COALESCE(?, email),
            address = COALESCE(?, address),
            district = COALESCE(?, district)
          WHERE id = ?
        `).run(nextSpent, nextCount, nextPoints, customer_name, customer_email, resolvedAddress, resolvedDistrict, existingCust.id);

        supabaseCustomerPayload = {
          id: existingCust.id,
          name: customer_name,
          phone: customer_phone,
          email: customer_email || null,
          address: resolvedAddress,
          district: resolvedDistrict,
          total_spent: nextSpent,
          order_count: nextCount,
          loyalty_points: nextPoints,
          created_at: existingCust.created_at || now
        };
      } else {
        const newCustId = `cust-${Date.now()}`;
        const initialPoints = Math.floor(totalAmount / 10000);
        db.prepare(`
          INSERT INTO customers (id, name, phone, email, address, district, total_spent, order_count, loyalty_points, notes, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, 'Registered via order checkout', ?)
        `).run(newCustId, customer_name, customer_phone, customer_email || null, resolvedAddress, resolvedDistrict, totalAmount, initialPoints, now);

        supabaseCustomerPayload = {
          id: newCustId,
          name: customer_name,
          phone: customer_phone,
          email: customer_email || null,
          address: resolvedAddress,
          district: resolvedDistrict,
          total_spent: totalAmount,
          order_count: 1,
          loyalty_points: initialPoints,
          created_at: now
        };
      }
    }

    const productSummary = supabaseOrderItems
      .map((item) => (item.quantity > 1 ? `${item.product_name} (x${item.quantity})` : item.product_name))
      .join(', ');

    const orderNotifId = `onotif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    db.prepare(`
      INSERT INTO order_notifications (
        id, order_id, order_number, customer_name, customer_phone, customer_email,
        delivery_address, district, product_summary, total_amount, payment_method,
        order_status, created_at, is_read
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    `).run(
      orderNotifId,
      orderId,
      orderNumber,
      customer_name,
      customer_phone,
      customer_email || null,
      supabaseOrderPayload?.delivery_address || '',
      supabaseOrderPayload?.district || '',
      productSummary,
      supabaseOrderPayload?.total_amount || 0,
      supabaseOrderPayload?.payment_method || 'momo',
      supabaseOrderPayload?.order_status || 'processing',
      now
    );

    db.exec('COMMIT');
    logAudit(userId, createdBy, 'CREATE_ORDER', 'orders', orderId, `Created Order ${orderNumber} for ${customer_name}. Total: ${supabaseOrderPayload?.total_amount || 0} RWF`);

    // Optional server-side WhatsApp webhook if configured
    const webhookUrl = process.env.WHATSAPP_WEBHOOK_URL?.trim();
    if (webhookUrl && webhookUrl.startsWith('https://')) {
      try {
        const parsed = new URL(webhookUrl);
        if (!['localhost', '127.0.0.1'].includes(parsed.hostname)) {
          fetch(parsed.toString(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              event: 'new_order',
              order_id: orderId,
              order_number: orderNumber,
              customer_name,
              customer_phone,
              customer_email: customer_email || null,
              delivery_address: supabaseOrderPayload?.delivery_address,
              district: supabaseOrderPayload?.district,
              product_summary: productSummary,
              total_amount: supabaseOrderPayload?.total_amount,
              payment_method: supabaseOrderPayload?.payment_method,
              created_at: now
            })
          }).catch(() => {});
        }
      } catch {
        // Ignore malformed webhook URL
      }
    }

    const supaSync = supabaseOrderPayload
      ? await syncCheckoutToSupabase({
          order: supabaseOrderPayload,
          items: supabaseOrderItems,
          customer: supabaseCustomerPayload
        })
      : { synced: false };

    res.status(201).json({
      success: true,
      supabase_synced: supaSync.synced,
      order_notification_id: orderNotifId,
      order: {
        id: orderId,
        order_number: orderNumber,
        sector: resolvedSector,
        cell: resolvedCell,
        village: resolvedVillage,
        delivery_lat: resolvedLat,
        delivery_lng: resolvedLng,
        distance_km: resolvedDistanceKm,
        total_amount: supabaseOrderPayload?.total_amount || 0,
        payment_status: supabaseOrderPayload?.payment_status || 'pending',
        order_status: supabaseOrderPayload?.order_status || 'processing',
        tracking_stage: supabaseOrderPayload?.tracking_stage || 'pending',
        checkout_date: now,
        items_count: supabaseOrderItems.length
      }
    });
  } catch (err: any) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Transaction aborted: could not complete order' });
  }
});

// ORDER RETURN & RESTOCK (Transactional)
apiRouter.post('/orders/:id/return', requireAuth, requireRole('admin', 'manager'), async (req: Request, res: Response) => {
  const { id } = req.params;
  const { reason } = req.body;
  const user = (req as any).user;

  db.exec('BEGIN TRANSACTION');
  try {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as any;
    if (!order) throw new Error('Order not found');
    if (order.order_status === 'returned') throw new Error('Order has already been returned');

    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(id) as any[];
    const now = new Date().toISOString();

    for (const item of items) {
      const prod = db.prepare('SELECT id, stock_quantity FROM products WHERE id = ?').get(item.product_id) as any;
      if (prod) {
        const nextStock = prod.stock_quantity + item.quantity;
        db.prepare('UPDATE products SET stock_quantity = ?, updated_at = ? WHERE id = ?').run(nextStock, now, item.product_id);

        db.prepare(`
          INSERT INTO inventory_movements (
            id, product_id, movement_type, quantity_delta, previous_quantity,
            new_quantity, unit_cost, reference_id, reason, notes, user_id, user_name, created_at
          ) VALUES (?, ?, 'return_restock', ?, ?, ?, ?, ?, 'Return Restock', ?, ?, ?, ?)
        `).run(
          `mov-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          item.product_id, item.quantity, prod.stock_quantity, nextStock,
          item.unit_cost, order.order_number, `Order Return: ${reason || 'Customer Return'}`,
          user.userId, user.fullName, now
        );
      }
    }

    db.prepare(`
      UPDATE orders SET
        order_status = 'returned',
        payment_status = 'refunded',
        notes = notes || ' | Returned: ' || ?
      WHERE id = ?
    `).run(reason || 'Goods returned to store', id);

    db.exec('COMMIT');
    await updateOrderStatusInSupabase(id, {
      order_status: 'returned',
      payment_status: 'refunded',
      notes: `${order.notes || ''} | Returned: ${reason || 'Goods returned to store'}`.trim()
    });
    logAudit(user.userId, user.fullName, 'RETURN_ORDER', 'orders', id, `Processed return for Order ${order.order_number}. Restocked ${items.length} product lines.`);
    res.json({ success: true, message: `Order ${order.order_number} returned and items restocked successfully.` });
  } catch (err: any) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Failed to process return' });
  }
});

apiRouter.put('/orders/:id/status', requireAuth, requireRole('admin', 'manager', 'salesperson'), async (req: Request, res: Response) => {
  const { id } = req.params;
  const { order_status, payment_status, tracking_stage, tracking_notes } = req.body;
  const user = (req as any).user;
  const now = new Date().toISOString();

  try {
    db.prepare(`
      UPDATE orders SET
        order_status = COALESCE(?, order_status),
        payment_status = COALESCE(?, payment_status),
        tracking_stage = COALESCE(?, tracking_stage),
        tracking_notes = COALESCE(?, tracking_notes),
        tracking_updated_at = ?
      WHERE id = ?
    `).run(
      order_status ?? null,
      payment_status ?? null,
      tracking_stage ?? null,
      tracking_notes ?? null,
      now,
      id
    );

    await updateOrderStatusInSupabase(id, {
      order_status,
      payment_status,
      tracking_stage,
      tracking_notes,
      tracking_updated_at: now
    });
    logAudit(
      user.userId,
      user.fullName,
      'UPDATE_ORDER_STATUS',
      'orders',
      id,
      `Updated order (${order_status || 'unchanged'}, payment: ${payment_status || 'unchanged'}, tracking: ${tracking_stage || 'unchanged'})`
    );
    res.json({ success: true, id, tracking_updated_at: now });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ==========================================
// 5. SUPPLIERS & PURCHASING
// ==========================================

apiRouter.get('/suppliers', requireAuth, (_req: Request, res: Response) => {
  const suppliers = db.prepare('SELECT * FROM suppliers ORDER BY name ASC').all();
  res.json(suppliers);
});

// ==========================================
// 5.1 WHOLESALE STORES (Partners & Wholesalers)
// ==========================================

// Publicly list wholesale stores and their item counts
apiRouter.get('/wholesale/stores', (_req: Request, res: Response) => {
  const stores = db.prepare(`
    SELECT s.*, COUNT(p.id) as product_count
    FROM wholesale_stores s
    LEFT JOIN products p ON s.id = p.store_id AND p.is_active = 1
    GROUP BY s.id
    ORDER BY s.is_verified DESC, s.created_at DESC
  `).all();
  res.json(stores);
});

// Wholesalers register their store
apiRouter.post('/wholesale/stores', (req: Request, res: Response) => {
  const {
    store_name, owner_name, phone, email, tin_number, district, address, store_type, description
  } = req.body;

  if (!store_name || !owner_name || !phone || !district) {
    return res.status(400).json({ error: 'Store name, owner name, phone, and district are required' });
  }

  const id = `store-${Date.now()}`;
  const now = new Date().toISOString();

  try {
    db.prepare(`
      INSERT INTO wholesale_stores (
        id, store_name, owner_name, phone, email, tin_number, district, address, store_type, description, is_verified, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `).run(
      id, store_name.trim(), owner_name.trim(), phone.trim(), email ? email.trim() : '',
      tin_number ? tin_number.trim() : null, district, address ? address.trim() : district,
      store_type || 'distributor', description ? description.trim() : '', now
    );

    logAudit(null, owner_name, 'REGISTER_WHOLESALE_STORE', 'wholesale_stores', id, `Registered wholesale store ${store_name} in ${district}`);
    res.status(201).json({ id, store_name, success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to register wholesale store' });
  }
});

// ==========================================
// 5.2 REAL-TIME CART NOTIFICATIONS FOR ADMIN
// ==========================================

// Post cart notification when customer adds any item to cart
apiRouter.post('/notifications/cart', (req: Request, res: Response) => {
  const { product_id, quantity, customer_session } = req.body;
  if (!product_id) return res.status(400).json({ error: 'Product ID is required' });

  const product = db.prepare('SELECT id, name, sku, selling_price FROM products WHERE id = ?').get(product_id) as any;
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const id = `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const now = new Date().toISOString();
  const qty = Number(quantity) || 1;
  const session = customer_session || 'Customer';

  try {
    db.prepare(`
      INSERT INTO cart_notifications (
        id, product_id, product_name, product_sku, product_price, quantity, customer_session, created_at, is_read
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
    `).run(id, product.id, product.name, product.sku, product.selling_price, qty, session, now);

    logAudit(null, session, 'ADD_TO_CART', 'cart_notifications', id, `Shopper added ${qty}x ${product.name} to cart`);
    res.status(201).json({ success: true, id });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Admin fetches cart notifications
apiRouter.get('/notifications/cart', requireAuth, (_req: Request, res: Response) => {
  const notifications = db.prepare(`
    SELECT * FROM cart_notifications 
    ORDER BY created_at DESC 
    LIMIT 30
  `).all();

  const unreadCount = db.prepare('SELECT COUNT(*) as count FROM cart_notifications WHERE is_read = 0').get() as { count: number };
  res.json({ notifications, unread_count: unreadCount.count });
});

// Admin marks notifications as read
apiRouter.post('/notifications/cart/mark-read', requireAuth, (_req: Request, res: Response) => {
  db.prepare('UPDATE cart_notifications SET is_read = 1 WHERE is_read = 0').run();
  res.json({ success: true });
});

// Admin clears notification history
apiRouter.delete('/notifications/cart', requireAuth, requireRole('admin', 'manager'), (_req: Request, res: Response) => {
  db.prepare('DELETE FROM cart_notifications').run();
  res.json({ success: true });
});

// Admin fetches live client order notifications
apiRouter.get('/notifications/orders', requireAuth, (_req: Request, res: Response) => {
  const notifications = db.prepare(`
    SELECT * FROM order_notifications
    ORDER BY created_at DESC
    LIMIT 40
  `).all();

  const unreadCount = db.prepare('SELECT COUNT(*) as count FROM order_notifications WHERE is_read = 0').get() as { count: number };
  res.json({ notifications, unread_count: unreadCount.count });
});

// Admin marks client order notifications as read
apiRouter.post('/notifications/orders/mark-read', requireAuth, (_req: Request, res: Response) => {
  db.prepare('UPDATE order_notifications SET is_read = 1 WHERE is_read = 0').run();
  res.json({ success: true });
});

// ==========================================
// 5.3 WEBSITE VISITOR & TRAFFIC ANALYTICS
// ==========================================

// Track a visitor page view (Public endpoint, called on page navigation / visit)
apiRouter.post('/analytics/track-visit', (req: Request, res: Response) => {
  const { visitor_id, session_id, page_url, page_title, device_type, referrer } = req.body;
  if (!visitor_id) return res.status(400).json({ error: 'visitor_id is required' });

  const id = `view-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const now = new Date();
  const dateStr = now.toISOString().split('T')[0];
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '197.243.0.1';

  try {
    db.prepare(`
      INSERT INTO page_views (
        id, visitor_id, session_id, page_url, page_title, device_type, referrer, ip_address, date_str, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      visitor_id,
      session_id || visitor_id,
      page_url || '/',
      page_title || 'Atlas Store',
      device_type || 'desktop',
      referrer || 'direct',
      String(ip).split(',')[0].trim(),
      dateStr,
      now.toISOString()
    );

    res.status(201).json({ success: true, id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Admin fetches visitor traffic summary & rate statistics
apiRouter.get('/analytics/visitors-summary', (_req: Request, res: Response) => {
  try {
    const todayStr = new Date().toISOString().split('T')[0];
    const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();

    const totalViews = (db.prepare('SELECT COUNT(*) as count FROM page_views').get() as { count: number }).count;
    const uniqueVisitors = (db.prepare('SELECT COUNT(DISTINCT visitor_id) as count FROM page_views').get() as { count: number }).count;
    const todayViews = (db.prepare('SELECT COUNT(*) as count FROM page_views WHERE date_str = ?').get(todayStr) as { count: number }).count;
    const todayVisitors = (db.prepare('SELECT COUNT(DISTINCT visitor_id) as count FROM page_views WHERE date_str = ?').get(todayStr) as { count: number }).count;
    const activeNow = (db.prepare('SELECT COUNT(DISTINCT visitor_id) as count FROM page_views WHERE created_at >= ?').get(fifteenMinsAgo) as { count: number }).count;

    // Hourly views for today (00 to 23)
    const hourlyRows = db.prepare(`
      SELECT strftime('%H', created_at) as hour, COUNT(*) as views, COUNT(DISTINCT visitor_id) as visitors
      FROM page_views
      WHERE date_str = ?
      GROUP BY hour
      ORDER BY hour ASC
    `).all(todayStr) as { hour: string; views: number; visitors: number }[];

    const hourlyMap: Record<string, { views: number; visitors: number }> = {};
    for (const r of hourlyRows) {
      hourlyMap[r.hour] = { views: r.views, visitors: r.visitors };
    }

    const hourlyToday = Array.from({ length: 24 }, (_, i) => {
      const hStr = i.toString().padStart(2, '0');
      return {
        hour: `${hStr}:00`,
        views: hourlyMap[hStr]?.views || 0,
        visitors: hourlyMap[hStr]?.visitors || 0
      };
    });

    // Top visited pages
    const topPages = db.prepare(`
      SELECT page_url, page_title, COUNT(*) as views, COUNT(DISTINCT visitor_id) as visitors
      FROM page_views
      GROUP BY page_url
      ORDER BY views DESC
      LIMIT 8
    `).all();

    // Recent 30 visits
    const recentViews = db.prepare(`
      SELECT id, visitor_id, session_id, page_url, page_title, device_type, referrer, created_at
      FROM page_views
      ORDER BY created_at DESC
      LIMIT 30
    `).all();

    // 7-day trend
    const sevenDayTrend = db.prepare(`
      SELECT date_str as date, COUNT(*) as views, COUNT(DISTINCT visitor_id) as visitors
      FROM page_views
      GROUP BY date_str
      ORDER BY date_str DESC
      LIMIT 7
    `).all().reverse();

    res.json({
      total_views: totalViews,
      unique_visitors: uniqueVisitors,
      today_views: todayViews,
      today_visitors: todayVisitors,
      active_now: Math.max(1, activeNow),
      hourly_today: hourlyToday,
      top_pages: topPages,
      recent_views: recentViews,
      seven_day_trend: sevenDayTrend
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

apiRouter.post('/suppliers', requireAuth, requireRole('admin', 'manager'), (req: Request, res: Response) => {
  const { name, contact_person, phone, email, address, notes } = req.body;
  if (!name || !phone) return res.status(400).json({ error: 'Supplier name and phone are required' });

  const id = `sup-${Date.now()}`;
  const now = new Date().toISOString();
  const user = (req as any).user;

  try {
    db.prepare(`
      INSERT INTO suppliers (id, name, contact_person, phone, email, address, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, name, contact_person || '', phone, email || '', address || '', notes || '', now);

    logAudit(user.userId, user.fullName, 'CREATE_SUPPLIER', 'suppliers', id, `Registered supplier ${name}`);
    res.status(201).json({ id, name });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.post('/suppliers/:id/pay', requireAuth, requireRole('admin', 'manager'), (req: Request, res: Response) => {
  const { id } = req.params;
  const { amount } = req.body;
  const user = (req as any).user;

  const payment = Number(amount);
  if (!payment || payment <= 0) return res.status(400).json({ error: 'Valid payment amount is required' });

  try {
    db.prepare('UPDATE suppliers SET balance_owed = MAX(0, balance_owed - ?) WHERE id = ?').run(payment, id);
    logAudit(user.userId, user.fullName, 'PAY_SUPPLIER', 'suppliers', id, `Recorded supplier payment of ${payment} RWF`);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.get('/purchases', requireAuth, (_req: Request, res: Response) => {
  const pos = db.prepare(`
    SELECT po.*, s.name as supplier_name, s.phone as supplier_phone
    FROM purchase_orders po
    JOIN suppliers s ON po.supplier_id = s.id
    ORDER BY po.created_at DESC
  `).all();
  res.json(pos);
});

apiRouter.get('/purchases/:id', requireAuth, (req: Request, res: Response) => {
  const po = db.prepare(`
    SELECT po.*, s.name as supplier_name, s.phone as supplier_phone, s.email as supplier_email
    FROM purchase_orders po
    JOIN suppliers s ON po.supplier_id = s.id
    WHERE po.id = ?
  `).get(req.params.id) as any;

  if (!po) return res.status(404).json({ error: 'Purchase order not found' });

  const items = db.prepare(`
    SELECT poi.*, p.name as product_name, p.sku as product_sku
    FROM purchase_order_items poi
    JOIN products p ON poi.product_id = p.id
    WHERE poi.purchase_order_id = ?
  `).all(po.id);

  res.json({ ...po, items });
});

apiRouter.post('/purchases', requireAuth, requireRole('admin', 'manager', 'stockkeeper'), (req: Request, res: Response) => {
  const { supplier_id, items, notes } = req.body;
  if (!supplier_id || !items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Supplier and items are required' });
  }

  const user = (req as any).user;
  const now = new Date().toISOString();
  const id = `po-${Date.now()}`;
  const poNumber = `PO-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;

  db.exec('BEGIN TRANSACTION');
  try {
    let totalAmount = 0;
    for (const it of items) {
      totalAmount += (Number(it.unit_cost) || 0) * (Number(it.quantity) || 1);
    }

    db.prepare(`
      INSERT INTO purchase_orders (id, po_number, supplier_id, status, total_amount, amount_paid, payment_status, notes, created_by, created_at)
      VALUES (?, ?, ?, 'ordered', ?, 0, 'unpaid', ?, ?, ?)
    `).run(id, poNumber, supplier_id, totalAmount, notes || '', user.fullName, now);

    for (const it of items) {
      const qty = Number(it.quantity) || 1;
      const cost = Number(it.unit_cost) || 0;
      db.prepare(`
        INSERT INTO purchase_order_items (id, purchase_order_id, product_id, quantity, unit_cost, total_cost, quantity_received)
        VALUES (?, ?, ?, ?, ?, ?, 0)
      `).run(`poi-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`, id, it.product_id, qty, cost, qty * cost);
    }

    // Add to supplier balance owed
    db.prepare('UPDATE suppliers SET balance_owed = balance_owed + ? WHERE id = ?').run(totalAmount, supplier_id);

    db.exec('COMMIT');
    logAudit(user.userId, user.fullName, 'CREATE_PURCHASE_ORDER', 'purchase_orders', id, `Created ${poNumber} for ${totalAmount} RWF`);
    res.status(201).json({ success: true, id, po_number: poNumber, total_amount: totalAmount });
  } catch (err: any) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message });
  }
});

// RECEIVE GOODS ON PURCHASE ORDER (Transactional Stock Update)
apiRouter.post('/purchases/:id/receive', requireAuth, requireRole('admin', 'manager', 'stockkeeper'), (req: Request, res: Response) => {
  const { id } = req.params;
  const user = (req as any).user;

  db.exec('BEGIN TRANSACTION');
  try {
    const po = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(id) as any;
    if (!po) throw new Error('Purchase order not found');
    if (po.status === 'received') throw new Error('Purchase order has already been received');

    const items = db.prepare('SELECT * FROM purchase_order_items WHERE purchase_order_id = ?').all(id) as any[];
    const now = new Date().toISOString();

    for (const it of items) {
      const prod = db.prepare('SELECT id, name, stock_quantity, purchase_cost FROM products WHERE id = ?').get(it.product_id) as any;
      if (prod) {
        const nextStock = prod.stock_quantity + it.quantity;
        // Update product stock and optionally purchase cost
        db.prepare('UPDATE products SET stock_quantity = ?, purchase_cost = ?, updated_at = ? WHERE id = ?').run(nextStock, it.unit_cost, now, it.product_id);

        db.prepare('UPDATE purchase_order_items SET quantity_received = ? WHERE id = ?').run(it.quantity, it.id);

        db.prepare(`
          INSERT INTO inventory_movements (
            id, product_id, movement_type, quantity_delta, previous_quantity,
            new_quantity, unit_cost, reference_id, reason, notes, user_id, user_name, created_at
          ) VALUES (?, ?, 'purchase_received', ?, ?, ?, ?, ?, 'Purchase Order Delivery', ?, ?, ?, ?)
        `).run(
          `mov-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          it.product_id, it.quantity, prod.stock_quantity, nextStock,
          it.unit_cost, po.po_number, `Received shipments for PO ${po.po_number}`,
          user.userId, user.fullName, now
        );
      }
    }

    db.prepare("UPDATE purchase_orders SET status = 'received', received_at = ? WHERE id = ?").run(now, id);

    db.exec('COMMIT');
    logAudit(user.userId, user.fullName, 'RECEIVE_PURCHASE_ORDER', 'purchase_orders', id, `Received PO ${po.po_number} - updated stock across ${items.length} items`);
    res.json({ success: true, message: `PO ${po.po_number} received and inventory updated.` });
  } catch (err: any) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message });
  }
});

// ==========================================
// 6. CUSTOMERS & INQUIRIES
// ==========================================

apiRouter.get('/customers', requireAuth, (_req: Request, res: Response) => {
  const customers = db.prepare('SELECT * FROM customers ORDER BY total_spent DESC').all();
  res.json(customers);
});

apiRouter.post('/customers', requireAuth, (req: Request, res: Response) => {
  const { name, phone, email, address, district, notes } = req.body;
  if (!name || !phone) return res.status(400).json({ error: 'Customer name and phone are required' });

  const id = `cust-${Date.now()}`;
  const now = new Date().toISOString();

  try {
    db.prepare(`
      INSERT INTO customers (id, name, phone, email, address, district, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, name, phone, email || null, address || null, district || null, notes || null, now);
    res.status(201).json({ id, name, phone });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.get('/customers/:id/orders', requireAuth, (req: Request, res: Response) => {
  const orders = db.prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC').all(req.params.id);
  res.json(orders);
});

// Public contact inquiry
apiRouter.post('/inquiries', (req: Request, res: Response) => {
  const { name, email, phone, subject, message } = req.body;
  if (!name || !email || !message) {
    return res.status(400).json({ error: 'Name, email, and message are required' });
  }

  const id = `inq-${Date.now()}`;
  const now = new Date().toISOString();

  try {
    db.prepare(`
      INSERT INTO inquiries (id, name, email, phone, subject, message, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 'new', ?)
    `).run(id, name, email, phone || null, subject || 'General Customer Inquiry', message, now);
    logAudit(null, name, 'SUBMIT_INQUIRY', 'inquiries', id, `Customer inquiry: ${subject || 'General'} (${email})`);
    res.status(201).json({ success: true, inquiry: { id }, message: 'Your message has been received! Atlas Store team will contact you shortly.' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.get('/inquiries', requireAuth, (_req: Request, res: Response) => {
  const inqs = db.prepare('SELECT * FROM inquiries ORDER BY created_at DESC').all();
  res.json(inqs);
});

apiRouter.put('/inquiries/:id/status', requireAuth, (req: Request, res: Response) => {
  const { status, notes } = req.body;
  const user = (req as any).user;
  db.prepare('UPDATE inquiries SET status = ?, notes = COALESCE(?, notes) WHERE id = ?').run(status, notes, req.params.id);
  logAudit(user?.userId || null, user?.fullName || 'Admin', 'UPDATE_INQUIRY', 'inquiries', req.params.id, `Marked inquiry status as ${status}`);
  res.json({ success: true });
});

// ==========================================
// 7. MARKETING, PROMOTIONS & SETTINGS
// ==========================================

apiRouter.get('/marketing/promotions', (_req: Request, res: Response) => {
  const promos = db.prepare('SELECT * FROM promotions WHERE is_active = 1 ORDER BY created_at DESC').all();
  res.json(promos);
});

apiRouter.post('/marketing/promotions', requireAuth, requireRole('admin', 'manager'), (req: Request, res: Response) => {
  const { title, subtitle, promo_code, discount_percent, badge_text, banner_image } = req.body;
  const id = `promo-${Date.now()}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO promotions (id, title, subtitle, promo_code, discount_percent, badge_text, banner_image, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(id, title, subtitle || '', promo_code || '', Number(discount_percent) || 0, badge_text || '', banner_image || '', now);

  res.status(201).json({ id, title });
});

apiRouter.get('/settings', (_req: Request, res: Response) => {
  const rows = db.prepare('SELECT key, value FROM business_settings').all() as any[];
  const settings: Record<string, string> = {};
  for (const r of rows) {
    settings[r.key] = r.value;
  }
  res.json(settings);
});

apiRouter.put('/settings', requireAuth, requireRole('admin'), (req: Request, res: Response) => {
  const entries = Object.entries(req.body || {});
  const stmt = db.prepare('INSERT OR REPLACE INTO business_settings (key, value) VALUES (?, ?)');
  for (const [k, v] of entries) {
    stmt.run(k, String(v));
  }
  if (!entries.some(([k]) => k === 'updated_at')) {
    stmt.run('updated_at', new Date().toISOString());
  }
  const user = (req as any).user;
  logAudit(user.userId, user.fullName, 'UPDATE_SETTINGS', 'business_settings', 'all', 'Updated business settings');
  res.json({ success: true, message: 'Settings saved successfully' });
});

// ==========================================
// 8. REPORTS, ANALYTICS & AUDIT LOGS
// ==========================================

apiRouter.get('/reports/overview', requireAuth, (_req: Request, res: Response) => {
  // Total Revenue & Gross Profit
  const salesStats = db.prepare(`
    SELECT 
      COUNT(DISTINCT o.id) as total_orders,
      COALESCE(SUM(o.total_amount), 0) as total_revenue,
      COALESCE(SUM(oi.quantity * (oi.unit_price - oi.unit_cost)), 0) as estimated_gross_profit
    FROM orders o
    LEFT JOIN order_items oi ON o.id = oi.order_id
    WHERE o.order_status != 'cancelled' AND o.order_status != 'returned'
  `).get() as any;

  // Inventory valuation & count
  const inventoryStats = db.prepare(`
    SELECT 
      COUNT(*) as total_products,
      COALESCE(SUM(stock_quantity), 0) as total_units_in_stock,
      COALESCE(SUM(stock_quantity * purchase_cost), 0) as inventory_asset_value,
      COALESCE(SUM(stock_quantity * selling_price), 0) as inventory_retail_value,
      SUM(CASE WHEN stock_quantity <= min_stock_level THEN 1 ELSE 0 END) as low_stock_count
    FROM products
    WHERE is_active = 1
  `).get() as any;

  // Pending orders
  const pendingOrders = db.prepare("SELECT COUNT(*) as count FROM orders WHERE order_status IN ('pending', 'processing')").get() as any;

  // Supplier balances owed
  const supplierBalances = db.prepare('SELECT COALESCE(SUM(balance_owed), 0) as total_owed FROM suppliers').get() as any;

  // Recent 5 sales
  const recentSales = db.prepare(`
    SELECT id, order_number, customer_name, total_amount, payment_status, order_status, created_at
    FROM orders
    ORDER BY created_at DESC
    LIMIT 6
  `).all();

  // Low stock products
  const lowStockProducts = db.prepare(`
    SELECT id, name, sku, stock_quantity, min_stock_level, selling_price
    FROM products
    WHERE is_active = 1 AND stock_quantity <= min_stock_level
    ORDER BY stock_quantity ASC
    LIMIT 6
  `).all();

  res.json({
    revenue: salesStats.total_revenue,
    gross_profit: salesStats.estimated_gross_profit,
    total_orders: salesStats.total_orders,
    pending_orders: pendingOrders.count,
    total_products: inventoryStats.total_products,
    total_units: inventoryStats.total_units_in_stock,
    inventory_asset_value: inventoryStats.inventory_asset_value,
    inventory_retail_value: inventoryStats.inventory_retail_value,
    low_stock_count: inventoryStats.low_stock_count,
    total_supplier_owed: supplierBalances.total_owed,
    recent_sales: recentSales,
    low_stock_products: lowStockProducts
  });
});

apiRouter.get('/reports/best-sellers', requireAuth, (_req: Request, res: Response) => {
  const bestSellers = db.prepare(`
    SELECT 
      oi.product_id,
      oi.product_name,
      oi.product_sku,
      SUM(oi.quantity) as total_units_sold,
      SUM(oi.total_price) as total_sales_volume,
      SUM(oi.quantity * (oi.unit_price - oi.unit_cost)) as gross_profit
    FROM order_items oi
    JOIN orders o ON oi.order_id = o.id
    WHERE o.order_status NOT IN ('cancelled', 'returned')
    GROUP BY oi.product_id
    ORDER BY total_units_sold DESC
    LIMIT 10
  `).all();
  res.json(bestSellers);
});

apiRouter.get('/reports/audit-logs', requireAuth, requireRole('admin', 'manager'), (_req: Request, res: Response) => {
  const logs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 200').all();
  res.json(logs);
});

apiRouter.post('/reports/audit-logs', requireAuth, requireRole('admin', 'manager'), (req: Request, res: Response) => {
  const { action, entity_type, details } = req.body;
  const cleanDetails = typeof details === 'string' ? details.trim() : '';
  if (!cleanDetails) {
    return res.status(400).json({ error: 'Log details are required' });
  }

  const user = (req as any).user;
  const id = `aud-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();
  const cleanAction = (typeof action === 'string' && action.trim()) ? action.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_') : 'ADMIN_NOTE';
  const cleanEntity = (typeof entity_type === 'string' && entity_type.trim()) ? entity_type.trim() : 'operations';

  db.prepare(`
    INSERT INTO audit_logs (id, user_id, user_name, action, entity_type, entity_id, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, user?.userId || null, user?.fullName || 'Admin', cleanAction, cleanEntity, null, cleanDetails, now);

  const created = db.prepare('SELECT * FROM audit_logs WHERE id = ?').get(id);
  res.status(201).json({ success: true, log: created });
});

// CSV Inventory Export
apiRouter.get('/reports/export-inventory-csv', requireAuth, (_req: Request, res: Response) => {
  const prods = db.prepare(`
    SELECT p.sku, p.name, p.brand, c.name as category, p.purchase_cost, p.selling_price, p.stock_quantity, p.min_stock_level,
           (p.stock_quantity * p.purchase_cost) as inventory_value, p.barcode
    FROM products p
    JOIN categories c ON p.category_id = c.id
    ORDER BY c.name, p.name
  `).all() as any[];

  let csv = 'SKU,Name,Brand,Category,Purchase Cost (RWF),Selling Price (RWF),Stock Quantity,Min Stock,Valuation (RWF),Barcode\n';
  for (const p of prods) {
    csv += `"${p.sku}","${p.name.replace(/"/g, '""')}","${p.brand}","${p.category}",${p.purchase_cost},${p.selling_price},${p.stock_quantity},${p.min_stock_level},${p.inventory_value},"${p.barcode || ''}"\n`;
  }

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="atlas_inventory_export.csv"');
  res.send(csv);
});

apiRouter.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found' });
});
