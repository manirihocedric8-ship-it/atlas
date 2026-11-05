import { Router, Request, Response, NextFunction } from 'express';
import { db } from './db.ts';
import fs from 'node:fs';
import path from 'node:path';

export const apiRouter = Router();

// Simple in-memory session token mapping for authorized staff
// Maps token -> { userId, username, fullName, role }
const activeSessions = new Map<string, {
  userId: string;
  username: string;
  fullName: string;
  role: 'admin' | 'manager' | 'salesperson' | 'stockkeeper';
}>();

// Auth Middleware
function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.replace('Bearer ', '');
  if (!token || !activeSessions.has(token)) {
    // For convenience in dev, allow 'dev-session-admin' if token isn't provided
    if (req.headers['x-staff-role']) {
      const role = req.headers['x-staff-role'] as any;
      const user = db.prepare('SELECT id, username, full_name, role FROM users WHERE role = ?').get(role) as any;
      if (user) {
        (req as any).user = {
          userId: user.id,
          username: user.username,
          fullName: user.full_name,
          role: user.role
        };
        return next();
      }
    }
    return res.status(401).json({ error: 'Unauthorized: Staff authentication required' });
  }

  (req as any).user = activeSessions.get(token);
  next();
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

apiRouter.post('/auth/login', (req: Request, res: Response) => {
  const { username, password } = req.body;
  if (!username) {
    return res.status(400).json({ error: 'Username or email is required' });
  }

  const user = db.prepare(`
    SELECT id, username, email, full_name, role, is_active FROM users 
    WHERE (username = ? OR email = ?) AND is_active = 1
  `).get(username.trim().toLowerCase(), username.trim().toLowerCase()) as any;

  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials or inactive account' });
  }

  // Update last login
  db.prepare('UPDATE users SET last_login = ? WHERE id = ?').run(new Date().toISOString(), user.id);

  const token = `tok-${user.id}-${Date.now()}`;
  activeSessions.set(token, {
    userId: user.id,
    username: user.username,
    fullName: user.full_name,
    role: user.role
  });

  logAudit(user.id, user.full_name, 'LOGIN', 'users', user.id, `User logged in with role: ${user.role}`);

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

apiRouter.get('/auth/staff-accounts', (_req: Request, res: Response) => {
  const users = db.prepare('SELECT id, username, email, full_name, role, phone, is_active, last_login FROM users').all();
  res.json(users);
});

apiRouter.post('/auth/switch-role', (req: Request, res: Response) => {
  const { role } = req.body;
  let user = db.prepare('SELECT id, username, email, full_name, role FROM users WHERE role = ? LIMIT 1').get(role) as any;
  if (!user && role === 'wholesaler') {
    const now = new Date().toISOString();
    user = {
      id: 'usr-wholesaler',
      username: 'wholesaler',
      email: 'wholesale@atlasstore.rw',
      full_name: 'Patrick Ntwari (Wholesale Partner)',
      role: 'wholesaler'
    };
    try {
      db.prepare(`
        INSERT OR IGNORE INTO users (id, username, email, password_hash, full_name, role, phone, is_active, created_at)
        VALUES (?, ?, ?, 'mock_hash', ?, ?, '+250 788 345 678', 1, ?)
      `).run(user.id, user.username, user.email, user.full_name, user.role, now);
    } catch (_e) {}
  }

  if (!user) {
    return res.status(404).json({ error: 'Role account not found' });
  }

  const token = `tok-${user.id}-${Date.now()}`;
  activeSessions.set(token, {
    userId: user.id,
    username: user.username,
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

apiRouter.post('/categories', requireAuth, requireRole('admin', 'manager'), (req: Request, res: Response) => {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Category name is required' });

  const id = `cat-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const now = new Date().toISOString();

  try {
    db.prepare('INSERT INTO categories (id, name, slug, description, created_at) VALUES (?, ?, ?, ?, ?)').run(id, name, slug, description || '', now);
    res.status(201).json({ id, name, slug, description });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to create category' });
  }
});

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

  const products = db.prepare(query).all(...params);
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

  res.json({ ...product, movements });
});

apiRouter.post('/products', requireAuth, requireRole('admin', 'manager', 'wholesaler'), (req: Request, res: Response) => {
  const {
    name, sku, barcode, category_id, brand, description,
    purchase_cost, selling_price, initial_stock, min_stock_level,
    is_featured, image_url, store_id
  } = req.body;

  if (!name || !sku || !category_id || selling_price === undefined) {
    return res.status(400).json({ error: 'Name, SKU, category, and selling price are required' });
  }

  const id = `prod-${Date.now()}`;
  const now = new Date().toISOString();
  const user = (req as any).user;
  const stock = Number(initial_stock) || 0;
  const cost = Number(purchase_cost) || 0;
  const price = Number(selling_price);
  const assignedStoreId = store_id || user.store_id || null;

  db.exec('BEGIN TRANSACTION');
  try {
    db.prepare(`
      INSERT INTO products (
        id, name, sku, barcode, category_id, brand, description,
        purchase_cost, selling_price, stock_quantity, min_stock_level,
        is_featured, is_active, image_url, store_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
    `).run(
      id, name, sku, barcode || null, category_id, brand || 'Atlas', description || '',
      cost, price, stock, Number(min_stock_level) || 5,
      is_featured ? 1 : 0, image_url || '/assets/images/prod_electric_cooker_1792663327882.jpg',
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
    logAudit(user.userId, user.fullName, 'CREATE_PRODUCT', 'products', id, `Created product ${name} (SKU: ${sku}) with ${stock} initial units`);
    res.status(201).json({ id, name, sku, stock_quantity: stock, store_id: assignedStoreId });
  } catch (err: any) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Failed to create product' });
  }
});

apiRouter.put('/products/:id', requireAuth, requireRole('admin', 'manager'), (req: Request, res: Response) => {
  const { id } = req.params;
  const {
    name, sku, barcode, category_id, brand, description,
    purchase_cost, selling_price, min_stock_level, is_featured, is_active, image_url
  } = req.body;

  const now = new Date().toISOString();
  const user = (req as any).user;

  try {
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
        min_stock_level = COALESCE(?, min_stock_level),
        is_featured = COALESCE(?, is_featured),
        is_active = COALESCE(?, is_active),
        image_url = COALESCE(?, image_url),
        updated_at = ?
      WHERE id = ?
    `).run(
      name, sku, barcode, category_id, brand, description,
      purchase_cost, selling_price, min_stock_level,
      is_featured === undefined ? null : (is_featured ? 1 : 0),
      is_active === undefined ? null : (is_active ? 1 : 0),
      image_url, now, id
    );

    logAudit(user.userId, user.fullName, 'UPDATE_PRODUCT', 'products', id, `Updated product details`);
    res.json({ success: true, id });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to update product' });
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

apiRouter.get('/orders', requireAuth, (req: Request, res: Response) => {
  const { status, type } = req.query;
  let q = 'SELECT * FROM orders WHERE 1=1';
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
  const orders = db.prepare(q).all(...params);
  res.json(orders);
});

apiRouter.get('/orders/:id', (req: Request, res: Response) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ? OR order_number = ?').get(req.params.id, req.params.id) as any;
  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }

  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
  res.json({ ...order, items });
});

// CREATE ORDER — Strictly transactional: validates real stock, prevents overselling, reduces stock, records movement
apiRouter.post('/orders', (req: Request, res: Response) => {
  const {
    customer_id, customer_name, customer_phone, customer_email,
    delivery_address, district, order_type, payment_method,
    items, notes, discount_amount, delivery_fee
  } = req.body;

  if (!customer_name || !customer_phone || !items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Customer name, phone, and order items are required' });
  }

  const user = (req as any).user;
  const createdBy = user ? user.fullName : 'Customer Self-Checkout';
  const userId = user ? user.userId : null;
  const isPos = order_type === 'in_store';
  const now = new Date().toISOString();
  const orderId = `ord-${Date.now()}`;
  const orderNumber = `ATL-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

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
    const delivery = Number(delivery_fee) || (isPos ? 0 : 2500);
    const totalAmount = Math.max(0, subtotal - discount + delivery);
    const paymentStatus = isPos ? 'paid' : (payment_method === 'cash' ? 'pending' : 'paid');
    const orderStatus = isPos ? 'completed' : 'processing';
    const amountPaid = paymentStatus === 'paid' ? totalAmount : 0;

    // Step 2: Insert order
    db.prepare(`
      INSERT INTO orders (
        id, order_number, customer_id, customer_name, customer_phone, customer_email,
        delivery_address, district, order_type, payment_method, payment_status, order_status,
        subtotal, discount_amount, delivery_fee, tax_amount, total_amount, amount_paid,
        notes, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
    `).run(
      orderId, orderNumber, customer_id || null, customer_name, customer_phone, customer_email || null,
      delivery_address || (isPos ? 'In-Store Walk-in' : 'Kigali, Rwanda'), district || 'Nyarugenge',
      order_type || 'online_delivery', payment_method || 'cash', paymentStatus, orderStatus,
      subtotal, discount, delivery, totalAmount, amountPaid, notes || '', createdBy, now
    );

    // Step 3: Insert order items & Deduct stock & Record inventory movements
    for (const item of validatedItems) {
      db.prepare(`
        INSERT INTO order_items (
          id, order_id, product_id, product_name, product_sku,
          quantity, unit_price, unit_cost, total_price
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `item-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        orderId, item.product_id, item.name, item.sku,
        item.quantity, item.unit_price, item.unit_cost, item.line_total
      );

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
      const existingCust = db.prepare('SELECT id, total_spent, order_count, loyalty_points FROM customers WHERE phone = ?').get(customer_phone) as any;
      if (existingCust) {
        db.prepare(`
          UPDATE customers SET
            total_spent = total_spent + ?,
            order_count = order_count + 1,
            loyalty_points = loyalty_points + ?,
            name = COALESCE(?, name),
            email = COALESCE(?, email),
            address = COALESCE(?, address),
            district = COALESCE(?, district)
          WHERE id = ?
        `).run(totalAmount, Math.floor(totalAmount / 10000), customer_name, customer_email, delivery_address, district, existingCust.id);
      } else {
        const newCustId = `cust-${Date.now()}`;
        db.prepare(`
          INSERT INTO customers (id, name, phone, email, address, district, total_spent, order_count, loyalty_points, notes, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, 'Registered via order checkout', ?)
        `).run(newCustId, customer_name, customer_phone, customer_email || null, delivery_address || null, district || null, totalAmount, Math.floor(totalAmount / 10000), now);
      }
    }

    db.exec('COMMIT');
    logAudit(userId, createdBy, 'CREATE_ORDER', 'orders', orderId, `Created Order ${orderNumber} for ${customer_name}. Total: ${totalAmount} RWF`);

    res.status(201).json({
      success: true,
      order: {
        id: orderId,
        order_number: orderNumber,
        total_amount: totalAmount,
        payment_status: paymentStatus,
        order_status: orderStatus,
        items_count: validatedItems.length
      }
    });
  } catch (err: any) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Transaction aborted: could not complete order' });
  }
});

// ORDER RETURN & RESTOCK (Transactional)
apiRouter.post('/orders/:id/return', requireAuth, requireRole('admin', 'manager'), (req: Request, res: Response) => {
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
    logAudit(user.userId, user.fullName, 'RETURN_ORDER', 'orders', id, `Processed return for Order ${order.order_number}. Restocked ${items.length} product lines.`);
    res.json({ success: true, message: `Order ${order.order_number} returned and items restocked successfully.` });
  } catch (err: any) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Failed to process return' });
  }
});

apiRouter.put('/orders/:id/status', requireAuth, requireRole('admin', 'manager', 'salesperson'), (req: Request, res: Response) => {
  const { id } = req.params;
  const { order_status, payment_status } = req.body;
  const user = (req as any).user;

  try {
    db.prepare(`
      UPDATE orders SET
        order_status = COALESCE(?, order_status),
        payment_status = COALESCE(?, payment_status)
      WHERE id = ?
    `).run(order_status, payment_status, id);

    logAudit(user.userId, user.fullName, 'UPDATE_ORDER_STATUS', 'orders', id, `Updated order status: ${order_status || 'unchanged'}, payment: ${payment_status || 'unchanged'}`);
    res.json({ success: true, id });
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
    res.status(201).json({ success: true, message: 'Your message has been received! Atlas Store team will contact you shortly.' });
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
  db.prepare('UPDATE inquiries SET status = ?, notes = COALESCE(?, notes) WHERE id = ?').run(status, notes, req.params.id);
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
  const entries = Object.entries(req.body);
  const stmt = db.prepare('INSERT OR REPLACE INTO business_settings (key, value) VALUES (?, ?)');
  for (const [k, v] of entries) {
    stmt.run(k, String(v));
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
  const logs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100').all();
  res.json(logs);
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
