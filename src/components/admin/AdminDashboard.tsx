import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard, Package, ShoppingCart, Truck, Users,
  Settings, FileText, Plus, Search, AlertTriangle,
  CheckCircle, RefreshCw, Download, Upload, Barcode, Printer,
  Eye, DollarSign, ArrowLeft, Edit3, X, Trash2,
  Store, Globe, Activity, TrendingUp, Smartphone, Monitor,
  Clock, MessageSquare, Volume2, FolderPlus, LogOut, PackageCheck, Palette, Link2
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { NotificationBell } from '../NotificationBell.tsx';
import { AdminGmailGate } from './AdminGmailGate.tsx';
import { EditProductModal } from './EditProductModal.tsx';
import { ActionsLogTab } from './ActionsLogTab.tsx';
import { FrontendSettingsTab } from './FrontendSettingsTab.tsx';
import { OrderDetailsModal } from './OrderDetailsModal.tsx';
import { ClientOrderTrackerTab } from './ClientOrderTrackerTab.tsx';
import {
  Product, Category, Order, Supplier, Customer, PurchaseOrder,
  InventoryMovement, OverviewStats, AuditLog, Inquiry
} from '../../types/index.ts';
import { formatRWF, formatDate } from '../../utils/formatters.ts';
import {
  fetchVisitorAnalyticsSummary,
  generateWhatsAppCartAlertUrl,
  playCartAlertChime,
  VisitorAnalyticsSummary
} from '../../services/visitorTracking.ts';
import {
  saveProductToFirestore,
  saveOrderToFirestore,
  updateOrderStatusInFirestore,
  getFirestoreProducts,
  getFirestoreOrders,
  getFirestoreOrderById,
  getFirestoreInquiries,
  updateInquiryStatusInFirestore,
  getFirestoreAuditLogs,
  saveAuditLogToFirestore,
  subscribeToFirestoreProducts,
  subscribeToFirestoreOrders
} from '../../services/firestoreSync.ts';
import {
  fetchOrdersFromBrowserSupabase,
  syncCheckoutToBrowserSupabase,
  updateOrderStatusInBrowserSupabase,
  fetchProductsFromBrowserSupabase,
  syncProductToBrowserSupabase,
  subscribeToSupabaseRealtime,
  importProductsAndCategoriesFromSupabase,
  fetchProductMetadataFromSupabase,
  fetchProductImagesBatchFromSupabase
} from '../../services/supabaseClient.ts';

interface AdminDashboardProps {
  onBackToStore: () => void;
}

type AdminTab =
  | 'overview'
  | 'actions'
  | 'visitors'
  | 'products'
  | 'pos'
  | 'tracker'
  | 'orders'
  | 'purchases'
  | 'suppliers'
  | 'customers'
  | 'inquiries'
  | 'reports'
  | 'settings';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onBackToStore }) => {
  const {
    currentUser,
    authToken,
    logoutStaff,
    products: contextProducts,
    categories,
    settings,
    refreshData,
    setCompletedOrder,
    cartNotifications,
    unreadCartNotifCount,
    orderNotifications,
    unreadOrderNotifCount,
    requestedAdminTab,
    setRequestedAdminTab,
    setIsAddCategoryModalOpen,
    deleteProduct,
    updateOrderStatus
  } = useApp();

  const isVerifiedAdmin = Boolean(
    currentUser &&
      currentUser.role === 'admin' &&
      authToken
  );

  const [activeTab, setActiveTab] = useState<AdminTab>('products');
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [visitorStats, setVisitorStats] = useState<VisitorAnalyticsSummary | null>(null);
  const [visitorLoading, setVisitorLoading] = useState(false);
  const [productsList, setProductsList] = useState<Product[]>([]);
  const [ordersList, setOrdersList] = useState<Order[]>([]);
  const [suppliersList, setSuppliersList] = useState<Supplier[]>([]);
  const [purchasesList, setPurchasesList] = useState<PurchaseOrder[]>([]);
  const [customersList, setCustomersList] = useState<Customer[]>([]);
  const [inquiriesList, setInquiriesList] = useState<Inquiry[]>([]);
  const [movementsList, setMovementsList] = useState<InventoryMovement[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [importingSupabase, setImportingSupabase] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Modals state
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [viewingOrderId, setViewingOrderId] = useState<string | null>(null);
  const [isAdjustStockOpen, setIsAdjustStockOpen] = useState(false);
  const [adjustTargetProduct, setAdjustTargetProduct] = useState<Product | null>(null);
  const [isAddSupplierOpen, setIsAddSupplierOpen] = useState(false);
  const [isCreatePOOpen, setIsCreatePOOpen] = useState(false);
  const [isPaySupplierOpen, setIsPaySupplierOpen] = useState(false);
  const [payTargetSupplier, setPayTargetSupplier] = useState<Supplier | null>(null);
  const [barcodePrintProduct, setBarcodePrintProduct] = useState<Product | null>(null);

  // Forms / filters state
  const [searchProd, setSearchProd] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');

  const isCloudSession = Boolean(
    authToken && (authToken.startsWith('cloud-session-') || authToken.startsWith('cloud-staff-'))
  );

  // Load Dashboard Data (Express API with seamless Firestore + Supabase fallback for static hosting)
  const loadDashboardData = async () => {
    if (!authToken) return;
    try {
      setLoading(true);
      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      };

      const safeApiFetch = async (url: string): Promise<Response | null> => {
        if (isCloudSession) return null;
        try {
          const r = await fetch(url, { headers });
          return r.status === 404 ? null : r;
        } catch {
          return null;
        }
      };

      const [statsRes, prodsRes, fsProducts, sbProducts, ordRes, fsOrders, sbOrders, suppRes, purRes, custRes, inqRes, movRes, audRes] = await Promise.all([
        safeApiFetch('/api/reports/overview'),
        safeApiFetch('/api/products?activeOnly=false'),
        getFirestoreProducts().catch(() => [] as Product[]),
        fetchProductsFromBrowserSupabase(false).catch(() => [] as Product[]),
        safeApiFetch('/api/orders'),
        getFirestoreOrders().catch(() => [] as Order[]),
        fetchOrdersFromBrowserSupabase().catch(() => [] as Order[]),
        safeApiFetch('/api/suppliers'),
        safeApiFetch('/api/purchases'),
        safeApiFetch('/api/customers'),
        safeApiFetch('/api/inquiries'),
        safeApiFetch('/api/inventory/movements'),
        safeApiFetch('/api/reports/audit-logs')
      ]);

      let deletedProductIds = new Set<string>();
      try {
        const rawDel = localStorage.getItem('atlas_deleted_product_ids');
        const arr = rawDel ? JSON.parse(rawDel) : [];
        if (Array.isArray(arr)) deletedProductIds = new Set(arr.filter((x) => typeof x === 'string'));
      } catch {
        // Ignore storage error
      }

      const apiProducts: Product[] = prodsRes && prodsRes.ok ? await prodsRes.json().catch(() => []) : [];
      const prodMap = new Map<string, Product>();
      for (const sourceList of [sbProducts, fsProducts, apiProducts]) {
        if (!Array.isArray(sourceList)) continue;
        for (const p of sourceList) {
          if (!p?.id || deletedProductIds.has(p.id)) continue;
          const prev = prodMap.get(p.id);
          if (!prev) {
            prodMap.set(p.id, p);
          } else {
            const prevTime = new Date(prev.updated_at || prev.created_at || 0).getTime();
            const nextTime = new Date(p.updated_at || p.created_at || 0).getTime();
            prodMap.set(p.id, nextTime >= prevTime ? { ...prev, ...p } : { ...p, ...prev });
          }
        }
      }
      const resolvedProducts: Product[] = Array.from(prodMap.values()).sort(
        (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
      );
      setProductsList(resolvedProducts);

      const apiOrders: Order[] = ordRes && ordRes.ok ? await ordRes.json().catch(() => []) : [];
      const mergedOrdMap = new Map<string, Order>();
      for (const sourceList of [sbOrders, fsOrders, apiOrders]) {
        if (!Array.isArray(sourceList)) continue;
        for (const o of sourceList) {
          if (!o?.id) continue;
          const existing = mergedOrdMap.get(o.id);
          mergedOrdMap.set(o.id, existing ? { ...existing, ...o } : o);
        }
      }
      const resolvedOrders: Order[] = Array.from(mergedOrdMap.values()).sort(
        (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
      );
      setOrdersList(resolvedOrders);

      if (suppRes && suppRes.ok) setSuppliersList(await suppRes.json());
      if (purRes && purRes.ok) setPurchasesList(await purRes.json());

      if (custRes && custRes.ok) {
        setCustomersList(await custRes.json());
      } else {
        const custMap = new Map<string, Customer>();
        for (const o of resolvedOrders) {
          const key = (o.customer_phone || o.customer_email || o.customer_name || '').trim();
          if (!key) continue;
          const prev = custMap.get(key);
          const amt = o.order_status !== 'cancelled' && o.order_status !== 'returned' ? Number(o.total_amount || 0) : 0;
          if (prev) {
            prev.total_spent += amt;
            prev.order_count += 1;
          } else {
            custMap.set(key, {
              id: o.customer_id || `cust-${key.replace(/[^a-zA-Z0-9]/g, '')}`,
              name: o.customer_name || 'Customer',
              phone: o.customer_phone || '',
              email: o.customer_email,
              address: o.delivery_address,
              district: o.district,
              total_spent: amt,
              order_count: 1,
              loyalty_points: Math.floor(amt / 10000),
              created_at: o.created_at || new Date().toISOString()
            });
          }
        }
        setCustomersList(Array.from(custMap.values()));
      }

      if (inqRes && inqRes.ok) {
        setInquiriesList(await inqRes.json());
      } else {
        const fsInq = await getFirestoreInquiries();
        setInquiriesList(fsInq as Inquiry[]);
      }

      if (movRes && movRes.ok) setMovementsList(await movRes.json());

      if (audRes && audRes.ok) {
        setAuditLogs(await audRes.json());
      } else {
        const fsLogs = await getFirestoreAuditLogs();
        setAuditLogs(fsLogs);
      }

      if (statsRes && statsRes.ok) {
        setStats(await statsRes.json());
      } else {
        const validOrders = resolvedOrders.filter(
          (o) => o.order_status !== 'cancelled' && o.order_status !== 'returned'
        );
        const revenue = validOrders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
        const grossProfit = validOrders.reduce((sum, o) => {
          const itemsProfit = (o.items || []).reduce(
            (iSum, item) => iSum + (Number(item.unit_price || 0) - Number(item.unit_cost || 0)) * Number(item.quantity || 0),
            0
          );
          return sum + (itemsProfit > 0 ? itemsProfit : Math.round(Number(o.total_amount || 0) * 0.22));
        }, 0);
        const activeProds = resolvedProducts.filter((p) => p.is_active === 1);
        const lowStockProds = activeProds.filter((p) => p.stock_quantity <= p.min_stock_level);
        setStats({
          revenue,
          gross_profit: grossProfit,
          total_orders: resolvedOrders.length,
          pending_orders: resolvedOrders.filter((o) => o.order_status === 'pending' || o.order_status === 'processing').length,
          total_products: activeProds.length,
          total_units: activeProds.reduce((s, p) => s + Number(p.stock_quantity || 0), 0),
          inventory_asset_value: activeProds.reduce((s, p) => s + Number(p.stock_quantity || 0) * Number(p.purchase_cost || 0), 0),
          inventory_retail_value: activeProds.reduce((s, p) => s + Number(p.stock_quantity || 0) * Number(p.selling_price || 0), 0),
          low_stock_count: lowStockProds.length,
          total_supplier_owed: 0,
          recent_sales: resolvedOrders.slice(0, 6),
          low_stock_products: lowStockProds.slice(0, 10)
        });
      }
    } catch (err) {
      console.error('Error fetching admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadVisitorStats = async () => {
    try {
      setVisitorLoading(true);
      const data = await fetchVisitorAnalyticsSummary();
      if (data) setVisitorStats(data);
    } catch (e) {
      console.warn('Visitor stats error:', e);
    } finally {
      setVisitorLoading(false);
    }
  };

  useEffect(() => {
    if (!isVerifiedAdmin) return;
    loadDashboardData();
    loadVisitorStats();
    const interval = setInterval(loadVisitorStats, 10000);
    return () => clearInterval(interval);
  }, [authToken, isVerifiedAdmin]);

  useEffect(() => {
    if (requestedAdminTab) {
      setActiveTab(requestedAdminTab as AdminTab);
      setRequestedAdminTab(null);
    }
  }, [requestedAdminTab, setRequestedAdminTab]);

  useEffect(() => {
    if (!isVerifiedAdmin || orderNotifications.length === 0) return;
    loadDashboardData();
  }, [orderNotifications.length, isVerifiedAdmin]);

  // Real-time Firestore sync for Admin Products & Orders across all devices
  useEffect(() => {
    if (!isVerifiedAdmin) return;
    const unsubProducts = subscribeToFirestoreProducts((fsProducts) => {
      let deletedProductIds = new Set<string>();
      try {
        const rawDel = localStorage.getItem('atlas_deleted_product_ids');
        const arr = rawDel ? JSON.parse(rawDel) : [];
        if (Array.isArray(arr)) deletedProductIds = new Set(arr.filter((x) => typeof x === 'string'));
      } catch {
        // Ignore storage error
      }
      const clean = fsProducts.filter((p) => p?.id && !deletedProductIds.has(p.id));
      if (clean.length > 0) {
        setProductsList((prev) => {
          const map = new Map<string, Product>();
          for (const p of prev) {
            if (p?.id && !deletedProductIds.has(p.id)) map.set(p.id, p);
          }
          for (const p of clean) {
            const existing = map.get(p.id);
            if (!existing) {
              map.set(p.id, p);
            } else {
              const prevTime = new Date(existing.updated_at || existing.created_at || 0).getTime();
              const nextTime = new Date(p.updated_at || p.created_at || 0).getTime();
              map.set(p.id, nextTime >= prevTime ? { ...existing, ...p } : { ...p, ...existing });
            }
          }
          return Array.from(map.values()).sort(
            (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
          );
        });
      }
    });

    const unsubOrders = subscribeToFirestoreOrders((fsOrders) => {
      if (!fsOrders || fsOrders.length === 0) return;
      setOrdersList((prev) => {
        const map = new Map<string, Order>();
        for (const o of prev) if (o?.id) map.set(o.id, o);
        for (const o of fsOrders) {
          if (!o?.id) continue;
          const existing = map.get(o.id);
          map.set(o.id, existing ? { ...existing, ...o } : o);
        }
        return Array.from(map.values()).sort(
          (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
        );
      });
    });

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let inFlight = false;
    const adminImageCache = new Map<string, { updatedAt: string; imageUrl: string }>();

    const syncAdminSupabaseQuietly = async () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const [snapshot, sbOrders] = await Promise.all([
          fetchProductMetadataFromSupabase(),
          fetchOrdersFromBrowserSupabase().catch(() => [] as Order[])
        ]);
        if (cancelled) return;

        let deletedProductIds = new Set<string>();
        try {
          const rawDel = localStorage.getItem('atlas_deleted_product_ids');
          const arr = rawDel ? JSON.parse(rawDel) : [];
          if (Array.isArray(arr)) deletedProductIds = new Set(arr.filter((x) => typeof x === 'string'));
        } catch {
          // Ignore storage error
        }

        if (snapshot.ok) {
          const cleanMeta = snapshot.products
            .filter((p) => p?.id && !deletedProductIds.has(p.id))
            .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());

          const idsNeedingImage: string[] = [];
          const withCachedImages = cleanMeta.map((p) => {
            const cached = adminImageCache.get(p.id);
            const updatedAt = p.updated_at || '';
            if (cached && cached.updatedAt === updatedAt && cached.imageUrl) {
              return { ...p, image_url: cached.imageUrl };
            }
            if (p.image_url) {
              adminImageCache.set(p.id, { updatedAt, imageUrl: p.image_url });
              return p;
            }
            idsNeedingImage.push(p.id);
            return p;
          });

          setProductsList((prev) => {
            const prevById = new Map<string, Product>();
            for (const item of prev) if (item?.id) prevById.set(item.id, item);
            return withCachedImages.map((p) => {
              if (p.image_url) return p;
              const existing = prevById.get(p.id);
              return existing?.image_url ? { ...p, image_url: existing.image_url } : p;
            });
          });

          // Lazily hydrate missing/updated images in small batches of 8
          for (let i = 0; i < idsNeedingImage.length; i += 8) {
            if (cancelled) break;
            const batchIds = idsNeedingImage.slice(i, i + 8);
            const imgMap = await fetchProductImagesBatchFromSupabase(batchIds);
            if (cancelled || imgMap.size === 0) continue;

            for (const [id, url] of imgMap.entries()) {
              const metaItem = cleanMeta.find((p) => p.id === id);
              adminImageCache.set(id, { updatedAt: metaItem?.updated_at || '', imageUrl: url });
            }

            setProductsList((prev) =>
              prev.map((p) => {
                const img = imgMap.get(p.id);
                return img ? { ...p, image_url: img } : p;
              })
            );
          }
        }

        if (sbOrders.length > 0) {
          setOrdersList((prev) => {
            const map = new Map<string, Order>();
            for (const o of prev) if (o?.id) map.set(o.id, o);
            for (const o of sbOrders) {
              if (!o?.id) continue;
              const existing = map.get(o.id);
              map.set(o.id, existing ? { ...existing, ...o } : o);
            }
            return Array.from(map.values()).sort(
              (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
            );
          });
        }
      } finally {
        inFlight = false;
      }
    };

    const scheduleAdminRefresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        syncAdminSupabaseQuietly();
      }, 200);
    };

    const unsubSupabase = subscribeToSupabaseRealtime({
      onProductsChange: scheduleAdminRefresh,
      onOrdersChange: scheduleAdminRefresh,
      onCategoriesChange: scheduleAdminRefresh
    });

    const handleVisible = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        syncAdminSupabaseQuietly();
      }
    };

    const pollInterval = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        syncAdminSupabaseQuietly();
      }
    }, 5000);

    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleVisible);
      document.addEventListener('visibilitychange', handleVisible);
    }

    return () => {
      cancelled = true;
      unsubProducts();
      unsubOrders();
      if (timer) clearTimeout(timer);
      clearInterval(pollInterval);
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleVisible);
        document.removeEventListener('visibilitychange', handleVisible);
      }
      unsubSupabase();
    };
  }, [isVerifiedAdmin]);

  if (!isVerifiedAdmin) {
    return <AdminGmailGate onBackToStore={onBackToStore} />;
  }

  // Handle Return Order (Transactional Restock)
  const handleReturnOrder = async (orderId: string, orderNumber: string) => {
    const reason = prompt(`Enter return reason for Order ${orderNumber} (Restocks items to inventory):`);
    if (!reason) return;

    const restockCloudOrder = async () => {
      const target = ordersList.find((o) => o.id === orderId) || (await getFirestoreOrderById(orderId));
      await updateOrderStatusInFirestore(orderId, {
        order_status: 'returned',
        tracking_stage: 'cancelled',
        tracking_notes: `Returned: ${reason}`
      });
      await updateOrderStatusInBrowserSupabase(orderId, {
        order_status: 'returned',
        tracking_stage: 'cancelled',
        tracking_notes: `Returned: ${reason}`
      });
      if (target?.items) {
        for (const item of target.items) {
          const prod = productsList.find((p) => p.id === item.product_id);
          if (prod) {
            await saveProductToFirestore({
              ...prod,
              stock_quantity: prod.stock_quantity + Number(item.quantity || 0)
            });
          }
        }
      }
      await saveAuditLogToFirestore({
        id: `log-${Date.now()}`,
        user_id: currentUser?.id,
        user_name: currentUser?.fullName || 'Admin',
        action: 'ORDER_RETURNED',
        entity_type: 'orders',
        entity_id: orderId,
        details: `Order ${orderNumber} returned (${reason})`,
        created_at: new Date().toISOString()
      });
    };

    try {
      if (isCloudSession) {
        await restockCloudOrder();
      } else {
        const res = await fetch(`/api/orders/${orderId}/return`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`
          },
          body: JSON.stringify({ reason })
        });
        if (res.status === 404) {
          await restockCloudOrder();
        } else {
          const data = await res.json();
          if (!res.ok) throw new Error(data.error);
        }
      }

      setSuccessMsg(`Order ${orderNumber} returned and items restocked successfully!`);
      await loadDashboardData();
      await refreshData();
    } catch (e: any) {
      setErrorMsg(e.message || 'Failed to process return');
    }
  };

  // Handle Receive / Update Customer Order
  const handleOrderStatusUpdate = async (orderId: string, order_status?: string, payment_status?: string, label?: string) => {
    const res = await updateOrderStatus(orderId, { order_status, payment_status });
    if (!res.success) {
      setErrorMsg(res.error || 'Failed to update order status');
      return;
    }
    setSuccessMsg(label || 'Order status updated and synced.');
    await loadDashboardData();
  };

  // Handle Delete / Archive Product
  const handleDeleteProduct = async (product: Product) => {
    if (!confirm(`Remove "${product.name}"? If linked to past orders it will be archived; otherwise it will be permanently deleted.`)) {
      return;
    }
    const res = await deleteProduct(product.id);
    if (!res.success) {
      setErrorMsg(res.error || 'Failed to delete product');
      return;
    }
    setSuccessMsg(
      res.archived
        ? `"${product.name}" archived from public storefront (preserved for order history).`
        : `"${product.name}" permanently deleted.`
    );
    await loadDashboardData();
  };

  // Handle Receive PO Goods (Transactional Restock)
  const handleReceivePO = async (poId: string, poNumber: string) => {
    if (!confirm(`Confirm receipt of all goods for ${poNumber}? This will immediately increment active inventory and log warehouse intake.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/purchases/${poId}/receive`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setSuccessMsg(`Goods for ${poNumber} received and stock updated!`);
      await loadDashboardData();
      await refreshData();
    } catch (e: any) {
      setErrorMsg(e.message || 'Failed to receive goods');
    }
  };

  // Export CSV with authenticated request (or client-side fallback on static hosting)
  const handleExportCSV = async () => {
    const downloadCsvText = (csvContent: string) => {
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'atlas_inventory_export.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    };

    try {
      if (!isCloudSession) {
        const res = await fetch('/api/reports/export-inventory-csv', {
          headers: { Authorization: `Bearer ${authToken}` }
        });
        if (res.ok) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'atlas_inventory_export.csv';
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          return;
        }
      }

      const headers = ['ID', 'SKU', 'Barcode', 'Name', 'Brand', 'PurchaseCost', 'SellingPrice', 'StockQty', 'MinStock', 'Active'];
      const rows = productsList.map((p) =>
        [
          p.id,
          p.sku,
          p.barcode || '',
          `"${(p.name || '').replace(/"/g, '""')}"`,
          `"${(p.brand || '').replace(/"/g, '""')}"`,
          p.purchase_cost,
          p.selling_price,
          p.stock_quantity,
          p.min_stock_level,
          p.is_active
        ].join(',')
      );
      downloadCsvText([headers.join(','), ...rows].join('\n'));
    } catch (e: any) {
      setErrorMsg(e.message || 'CSV export failed');
    }
  };

  // Filtered Products
  const displayedProducts = productsList.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchProd.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchProd.toLowerCase()) ||
      p.brand.toLowerCase().includes(searchProd.toLowerCase());
    const matchesCat = filterCategory === 'all' || p.category_id === filterCategory;
    return matchesSearch && matchesCat;
  });

  // Filtered Orders
  const displayedOrders = ordersList.filter((ord) => {
    const matchesStatus = orderStatusFilter === 'all' || ord.order_status === orderStatusFilter;
    const q = orderSearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      ord.order_number.toLowerCase().includes(q) ||
      ord.customer_name.toLowerCase().includes(q) ||
      ord.customer_phone.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#070D18] text-slate-100 flex flex-col">
      {/* Top Bar for Admin */}
      <div className="bg-[#0B1320] border-b border-[#1E2E48] px-3 sm:px-6 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            onClick={onBackToStore}
            className="p-1.5 sm:px-2.5 rounded-lg bg-[#142033] hover:bg-[#1E2E48] text-slate-300 hover:text-white transition-colors flex items-center gap-1.5 text-xs font-semibold shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Storefront</span>
          </button>
          <span className="text-slate-500 font-light hidden sm:inline">/</span>
          <span className="font-bold text-white text-xs sm:text-sm tracking-tight flex items-center gap-1.5 sm:gap-2 min-w-0 truncate">
            <img
              src={settings.logo_url || '/assets/aistudio/image_6d7a2e61.jpg'}
              alt={settings.logo_text || 'Atlas Store Ltd'}
              className="w-6 h-6 rounded-md object-contain bg-white p-0.5 shrink-0"
            />
            <span className="truncate">Atlas Management</span>
            <span className="text-[10px] sm:text-[11px] font-mono px-1.5 sm:px-2 py-0.5 rounded bg-[#E5890A]/10 text-[#E5890A] border border-[#E5890A]/30 font-bold uppercase shrink-0">
              {currentUser?.role || 'admin'}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 text-xs shrink-0">
          <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-950/60 border border-emerald-800/60 text-emerald-300 text-[11px] font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>Supabase Realtime Sync</span>
          </div>

          <button
            onClick={() => loadDashboardData()}
            className="p-1.5 rounded-lg bg-[#142033] hover:bg-[#1E2E48] text-slate-300 hover:text-white transition-colors flex items-center gap-1"
            title="Refresh All Records"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <NotificationBell
            onOpenDashboard={(tab) => {
              if (tab) setActiveTab(tab as AdminTab);
            }}
          />
          <span className="text-slate-400 hidden sm:inline">
            Admin: <strong className="text-white">{currentUser?.username || currentUser?.fullName}</strong>
          </span>
          <button
            onClick={logoutStaff}
            className="p-1.5 rounded-lg bg-[#142033] hover:bg-rose-950/60 text-slate-300 hover:text-rose-300 border border-[#233554] transition-colors flex items-center gap-1 cursor-pointer"
            title="Sign Out"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Body with Sidebar Navigation */}
      <div className="flex-1 flex flex-col md:flex-row min-w-0 w-full">
        {/* Sidebar Nav */}
        <div className="w-full md:w-64 bg-[#091120] border-b md:border-b-0 md:border-r border-[#1E2E48] p-2.5 sm:p-3 grid grid-cols-2 sm:grid-cols-3 md:flex md:flex-col gap-1.5 md:gap-1 shrink-0">

          <button
            onClick={() => setActiveTab('products')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
              activeTab === 'products' ? 'bg-[#E5890A] text-slate-950 shadow-sm' : 'text-slate-300 hover:bg-[#121E33] hover:text-white'
            }`}
          >
            <div className="flex items-center gap-3">
              <Package className="w-4 h-4" />
              <span>Products & Stock</span>
            </div>
            {stats && stats.low_stock_count > 0 && (
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded font-bold ${
                activeTab === 'products' ? 'bg-slate-950 text-white' : 'bg-amber-950 text-amber-300 border border-amber-800'
              }`}>
                {stats.low_stock_count} low
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('pos')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
              activeTab === 'pos' ? 'bg-[#E5890A] text-slate-950 shadow-sm' : 'text-slate-300 hover:bg-[#121E33] hover:text-white'
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Point of Sale (POS)</span>
          </button>

          <button
            onClick={() => setActiveTab('tracker')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
              activeTab === 'tracker' ? 'bg-[#E5890A] text-slate-950 shadow-sm' : 'text-slate-300 hover:bg-[#121E33] hover:text-white'
            }`}
          >
            <div className="flex items-center gap-3">
              <Truck className="w-4 h-4" />
              <span>Client Order Tracker</span>
            </div>
            {(unreadOrderNotifCount > 0 || ordersList.filter((o) => o.order_status !== 'completed' && o.order_status !== 'cancelled' && o.order_status !== 'returned').length > 0) && (
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded font-bold ${
                unreadOrderNotifCount > 0
                  ? 'bg-emerald-500 text-slate-950 animate-pulse'
                  : activeTab === 'tracker'
                  ? 'bg-slate-950 text-white'
                  : 'bg-sky-950 text-sky-300 border border-sky-800'
              }`}>
                {unreadOrderNotifCount > 0
                  ? `${unreadOrderNotifCount} new`
                  : ordersList.filter((o) => o.order_status !== 'completed' && o.order_status !== 'cancelled' && o.order_status !== 'returned').length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
              activeTab === 'settings' ? 'bg-[#E5890A] text-slate-950 shadow-sm' : 'text-slate-300 hover:bg-[#121E33] hover:text-white'
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>Frontend, Logo & Address</span>
          </button>

          {['admin', 'manager'].includes(currentUser?.role || '') && (
            <button
              type="button"
              onClick={() => setIsAddProductOpen(true)}
              className="col-span-2 sm:col-span-3 md:col-span-1 md:mt-auto w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold bg-[#E5890A] hover:bg-[#F59E0B] text-slate-950 shadow-sm transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Product</span>
            </button>
          )}
        </div>

        {/* Content Pane */}
        <div className="flex-1 min-w-0 p-3 sm:p-6 lg:p-8 overflow-y-auto overflow-x-hidden space-y-6">
          {/* Notifications */}
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-200 text-xs flex items-center justify-between">
              <span>{errorMsg}</span>
              <button onClick={() => setErrorMsg('')}><X className="w-4 h-4" /></button>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-950/80 border border-emerald-800 text-emerald-200 text-xs flex items-center justify-between">
              <span>{successMsg}</span>
              <button onClick={() => setSuccessMsg('')}><X className="w-4 h-4" /></button>
            </div>
          )}

          {/* TAB 1.5: EVERY STORE ACTION & MANUAL LOGS */}
          {activeTab === 'actions' && (
            <ActionsLogTab
              auditLogs={auditLogs}
              onRefresh={loadDashboardData}
            />
          )}

          {/* TAB 1: OVERVIEW & ANALYTICS */}
          {activeTab === 'overview' && !stats && (
            <div className="p-8 rounded-2xl bg-[#0D1524] border border-[#1E2E48] text-center text-xs text-slate-400">
              Loading Admin overview & analytics...
            </div>
          )}

          {activeTab === 'overview' && stats && (
            <div className="space-y-6">
              {/* Stat Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-2">
                  <div className="text-xs text-slate-400 uppercase tracking-wider font-medium">Total Sales Revenue</div>
                  <div className="text-2xl font-extrabold text-white font-mono tabular-nums">
                    {formatRWF(stats.revenue)}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    From {stats.total_orders} completed sales
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-2">
                  <div className="text-xs text-slate-400 uppercase tracking-wider font-medium">Est. Gross Profit</div>
                  <div className="text-2xl font-extrabold text-emerald-400 font-mono tabular-nums">
                    {formatRWF(stats.gross_profit)}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Revenue minus stock purchase cost
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-2">
                  <div className="text-xs text-slate-400 uppercase tracking-wider font-medium">Warehouse Inventory Value</div>
                  <div className="text-2xl font-extrabold text-[#E5890A] font-mono tabular-nums">
                    {formatRWF(stats.inventory_asset_value)}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {stats.total_units} total physical units in stock
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-2">
                  <div className="text-xs text-slate-400 uppercase tracking-wider font-medium">Supplier Balance Owed</div>
                  <div className="text-2xl font-extrabold text-rose-400 font-mono tabular-nums">
                    {formatRWF(stats.total_supplier_owed)}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Across registered distributors
                  </div>
                </div>
              </div>

              {/* Low Stock Alerts + Recent Orders Split */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Low Stock Watch */}
                <div className="lg:col-span-5 p-5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                      <span>Low Stock Alert ({stats.low_stock_products.length})</span>
                    </h3>
                    <button
                      onClick={() => setActiveTab('products')}
                      className="text-xs text-[#E5890A] hover:underline"
                    >
                      Manage All →
                    </button>
                  </div>

                  {stats.low_stock_products.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      All products are currently above minimum threshold.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {stats.low_stock_products.map((p) => (
                        <div key={p.id} className="p-3 rounded-xl bg-[#080E1A] border border-[#19273D] flex items-center justify-between text-xs">
                          <div>
                            <div className="font-semibold text-white">{p.name}</div>
                            <div className="text-[11px] text-slate-400 font-mono">SKU: {p.sku}</div>
                          </div>
                          <div className="text-right">
                            <span className="font-mono font-bold text-rose-400 text-sm block">
                              {p.stock_quantity} left
                            </span>
                            <span className="text-[10px] text-slate-400">Min: {p.min_stock_level}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Recent Sales Stream */}
                <div className="lg:col-span-7 p-5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <ShoppingCart className="w-4 h-4 text-emerald-400" />
                      <span>Recent Sales Transactions</span>
                    </h3>
                    <button
                      onClick={() => setActiveTab('orders')}
                      className="text-xs text-[#E5890A] hover:underline"
                    >
                      View All Orders →
                    </button>
                  </div>

                  <div className="space-y-2">
                    {stats.recent_sales.map((order) => (
                      <div key={order.id} className="p-3 rounded-xl bg-[#080E1A] border border-[#19273D] flex items-center justify-between text-xs">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-white">{order.order_number}</span>
                            <span className="text-slate-400">· {order.customer_name}</span>
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {formatDate(order.created_at)}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="font-mono font-bold text-[#E5890A]">
                            {formatRWF(order.total_amount)}
                          </span>
                          <button
                            onClick={async () => {
                              if (!isCloudSession) {
                                const r = await fetch(`/api/orders/${order.id}`).catch(() => null);
                                if (r && r.ok) {
                                  setCompletedOrder(await r.json());
                                  return;
                                }
                              }
                              const localOrd = ordersList.find((o) => o.id === order.id) || (await getFirestoreOrderById(order.id));
                              if (localOrd) setCompletedOrder(localOrd);
                            }}
                            className="p-1 rounded bg-[#16233B] hover:bg-[#1E2E48] text-slate-300 hover:text-white"
                            title="Print / View Receipt"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Real-time Website Traffic & Visitors Card */}
                <div className="lg:col-span-12 p-5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                        <Eye className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-white flex items-center gap-2">
                          <span>Live Website Visitors & Traffic</span>
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                        </h3>
                        <p className="text-[11px] text-slate-400">Real-time visitor tracking on Atlas Store Kigali</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setActiveTab('visitors')}
                      className="text-xs font-bold text-[#E5890A] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span>Full Traffic Analytics & Visitor Rates →</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-xl bg-[#080E1A] border border-[#19273D]">
                      <span className="text-[11px] text-slate-400 block font-medium">Today's Visitors</span>
                      <span className="text-2xl font-black text-white font-mono mt-0.5 block">
                        {visitorStats?.today_visitors ?? 0}
                      </span>
                      <span className="text-[10px] text-emerald-400 font-semibold">Unique shoppers</span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#080E1A] border border-[#19273D]">
                      <span className="text-[11px] text-slate-400 block font-medium">Active Right Now</span>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-2xl font-black text-emerald-400 font-mono">
                          {visitorStats?.active_now ?? 1}
                        </span>
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      </div>
                      <span className="text-[10px] text-slate-400">Browsing online</span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#080E1A] border border-[#19273D]">
                      <span className="text-[11px] text-slate-400 block font-medium">Today's Page Views</span>
                      <span className="text-2xl font-black text-sky-400 font-mono mt-0.5 block">
                        {visitorStats?.today_views ?? 0}
                      </span>
                      <span className="text-[10px] text-slate-400">Catalog clicks</span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#080E1A] border border-[#19273D]">
                      <span className="text-[11px] text-slate-400 block font-medium">All-Time Total Views</span>
                      <span className="text-2xl font-black text-[#E5890A] font-mono mt-0.5 block">
                        {visitorStats?.total_views ?? 0}
                      </span>
                      <span className="text-[10px] text-slate-400">{visitorStats?.unique_visitors ?? 0} distinct people</span>
                    </div>
                  </div>
                </div>

                {/* Real-time Customer Add-to-Cart Activity Stream with WhatsApp Alerts */}
                <div className="lg:col-span-12 p-5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-orange-500/20 text-orange-400 flex items-center justify-center font-bold">
                        <ShoppingCart className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-white flex items-center gap-2">
                          <span>Live Customer Add-to-Cart Activity</span>
                          {unreadCartNotifCount > 0 && (
                            <span className="px-2 py-0.5 text-[10px] font-extrabold bg-red-600 text-white rounded-full animate-pulse">
                              {unreadCartNotifCount} new
                            </span>
                          )}
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          Instant web chime + 1-click WhatsApp alerts to store admin ({settings.whatsapp || settings.phone || '0784712373'})
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={generateWhatsAppCartAlertUrl(
                          'Commercial 4-Burner Gas Stove',
                          420000,
                          1,
                          420000,
                          'Test Customer Alert',
                          settings.whatsapp || settings.phone
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                        title={`Send Test Alert to Admin WhatsApp (${settings.whatsapp || settings.phone || '0784712373'})`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Test WhatsApp Alert</span>
                      </a>
                    </div>
                  </div>

                  {cartNotifications.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400">
                      No customer has added items to cart yet. When someone adds a product, you will hear a chime and receive live WhatsApp alerts here!
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {cartNotifications.slice(0, 10).map((n) => (
                        <div
                          key={n.id}
                          className={`p-3 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs transition-colors ${
                            n.is_read === 0
                              ? 'bg-orange-950/20 border-orange-800/60 text-white'
                              : 'bg-[#080E1A] border-[#19273D] text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-[#14233D] text-orange-400 flex items-center justify-center shrink-0 font-bold border border-slate-700">
                              <ShoppingCart className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="font-bold text-white text-xs flex items-center gap-2">
                                <span>{n.product_name}</span>
                                <span className="text-[10px] text-orange-400 font-mono font-semibold">({formatRWF(n.product_price)})</span>
                              </div>
                              <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                                <span>Qty: <strong>{n.quantity}</strong></span>
                                <span>·</span>
                                <span>Total: <strong className="text-emerald-400">{formatRWF(n.product_price * n.quantity)}</strong></span>
                                <span>·</span>
                                <span className="text-slate-500 font-mono">{new Date(n.created_at).toLocaleTimeString()}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 self-end sm:self-center">
                            <a
                              href={generateWhatsAppCartAlertUrl(
                                n.product_name,
                                n.product_price,
                                n.quantity,
                                n.product_price * n.quantity,
                                n.customer_session,
                                settings.whatsapp || settings.phone
                              )}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                              title={`Send or view on Admin WhatsApp (${settings.whatsapp || settings.phone || '0784712373'})`}
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>Notify WhatsApp</span>
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB: TRAFFIC & WEBSITE VISITORS ANALYTICS */}
          {activeTab === 'visitors' && (
            <div className="space-y-6">
              {/* Header Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[#0D1524] border border-[#1E2E48]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                    <Eye className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                      <span>Website Traffic & Visitor Analytics</span>
                      <span className="flex items-center gap-1 text-[11px] text-emerald-400 font-semibold bg-emerald-950/60 border border-emerald-800 px-2 py-0.5 rounded-full">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                        <span>Live Tracking Active</span>
                      </span>
                    </h2>
                    <p className="text-xs text-slate-400">
                      Live visitor rate, unique visitors, and customer browsing patterns in Kigali, Rwanda
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={loadVisitorStats}
                    disabled={visitorLoading}
                    className="px-3 py-1.5 rounded-xl bg-[#16233B] hover:bg-[#1E2E48] text-slate-200 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${visitorLoading ? 'animate-spin text-orange-400' : ''}`} />
                    <span>{visitorLoading ? 'Refreshing...' : 'Refresh Traffic'}</span>
                  </button>
                  <a
                    href={`https://wa.me/${(settings.whatsapp || settings.phone || '250784712373').startsWith('250') ? (settings.whatsapp || settings.phone || '250784712373').replace(/[^0-9]/g, '') : `250${(settings.whatsapp || settings.phone || '0784712373').replace(/^0/, '').replace(/[^0-9]/g, '')}`}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>WhatsApp ({settings.whatsapp || settings.phone || '0784712373'})</span>
                  </a>
                </div>
              </div>

              {/* 4 Main KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400 uppercase tracking-wider font-semibold">
                    <span>Total Page Views</span>
                    <Globe className="w-4 h-4 text-sky-400" />
                  </div>
                  <div className="text-3xl font-extrabold text-white font-mono tabular-nums">
                    {visitorStats?.total_views ?? 0}
                  </div>
                  <div className="text-xs text-slate-400 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Across all store catalog pages</span>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400 uppercase tracking-wider font-semibold">
                    <span>Unique People Visited</span>
                    <Users className="w-4 h-4 text-[#E5890A]" />
                  </div>
                  <div className="text-3xl font-extrabold text-[#E5890A] font-mono tabular-nums">
                    {visitorStats?.unique_visitors ?? 0}
                  </div>
                  <div className="text-xs text-slate-400">
                    Distinct visitors tracked by browser ID
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400 uppercase tracking-wider font-semibold">
                    <span>Today's Visitors</span>
                    <Clock className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="text-3xl font-extrabold text-emerald-400 font-mono tabular-nums">
                    {visitorStats?.today_visitors ?? 0}
                  </div>
                  <div className="text-xs text-slate-400">
                    {visitorStats?.today_views ?? 0} views today in Kigali
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-[#0D1524] border border-emerald-900/60 bg-gradient-to-br from-[#0D1524] to-[#0A1A1E] space-y-2">
                  <div className="flex items-center justify-between text-xs text-emerald-400 uppercase tracking-wider font-bold">
                    <span>Active on Site Now</span>
                    <Activity className="w-4 h-4 text-emerald-400 animate-pulse" />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-3xl font-black text-emerald-300 font-mono tabular-nums">
                      {visitorStats?.active_now ?? 1}
                    </span>
                    <span className="text-xs font-bold text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded-full border border-emerald-700 animate-pulse">
                      Live Shoppers
                    </span>
                  </div>
                  <div className="text-xs text-slate-400">
                    Activity in the last 15 minutes
                  </div>
                </div>
              </div>

              {/* Hourly Visitor Rate Chart for Today */}
              <div className="p-5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Activity className="w-4 h-4 text-[#E5890A]" />
                      <span>Today's Hourly Visitor Rate (Kigali Time)</span>
                    </h3>
                    <p className="text-[11px] text-slate-400">Viewing rate hour by hour from 00:00 to 23:00</p>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-xs bg-[#FF5000]" />
                      <span>Page Views</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-xs bg-emerald-500" />
                      <span>Visitors</span>
                    </span>
                  </div>
                </div>

                {/* 24-hour Bar Chart */}
                <div className="pt-2">
                  <div className="grid grid-cols-12 sm:grid-cols-24 gap-1 items-end h-40 pb-2 border-b border-[#1E2E48]">
                    {(visitorStats?.hourly_today || []).map((h, idx) => {
                      const maxViews = Math.max(1, ...(visitorStats?.hourly_today.map(item => item.views) || [1]));
                      const heightPercent = Math.min(100, Math.max(8, (h.views / maxViews) * 100));
                      const isPeak = h.views > 0 && h.views === maxViews;

                      return (
                        <div key={idx} className="flex flex-col items-center gap-1 h-full justify-end group relative">
                          {/* Tooltip */}
                          <div className="absolute -top-12 z-20 hidden group-hover:flex flex-col items-center bg-slate-900 border border-slate-700 text-white text-[10px] px-2 py-1 rounded shadow-lg pointer-events-none whitespace-nowrap">
                            <span className="font-bold">{h.hour}</span>
                            <span>{h.views} views ({h.visitors} visitors)</span>
                          </div>

                          <div
                            style={{ height: `${heightPercent}%` }}
                            className={`w-full rounded-t transition-all ${
                              isPeak
                                ? 'bg-gradient-to-t from-orange-600 to-[#FF5000] shadow-sm shadow-orange-500/50'
                                : h.views > 0
                                ? 'bg-[#FF5000]/70 group-hover:bg-[#FF5000]'
                                : 'bg-slate-800/40'
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>

                  {/* Hour Labels */}
                  <div className="flex justify-between text-[10px] text-slate-500 pt-2 font-mono">
                    <span>00:00 (Midnight)</span>
                    <span>06:00 (Morning)</span>
                    <span>12:00 (Noon)</span>
                    <span>18:00 (Evening)</span>
                    <span>23:00</span>
                  </div>
                </div>
              </div>

              {/* 2 Columns: Top Viewed Pages + Recent Visitors Stream */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Top Viewed Pages */}
                <div className="lg:col-span-5 p-5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-4">
                  <div className="pb-3 border-b border-[#1E2E48]">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-emerald-400" />
                      <span>Most Viewed Pages & Products</span>
                    </h3>
                    <p className="text-[11px] text-slate-400">Where visitors spend the most time</p>
                  </div>

                  <div className="space-y-2.5">
                    {(visitorStats?.top_pages || []).slice(0, 6).map((page, idx) => {
                      const totalViews = visitorStats?.total_views || 1;
                      const percent = Math.round((page.views / totalViews) * 100);

                      return (
                        <div key={idx} className="p-3 rounded-xl bg-[#080E1A] border border-[#19273D] space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-white truncate max-w-[200px]" title={page.page_title}>
                              {page.page_title || page.page_url}
                            </span>
                            <span className="font-mono text-orange-400 font-bold shrink-0">
                              {page.views} views
                            </span>
                          </div>
                          <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-[#FF5000] h-full rounded-full transition-all"
                              style={{ width: `${Math.max(8, percent)}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                            <span className="truncate">{page.page_url}</span>
                            <span>{page.visitors} visitors ({percent}%)</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Recent Visitor Stream */}
                <div className="lg:col-span-7 p-5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <Users className="w-4 h-4 text-sky-400" />
                        <span>Recent Visitors Stream</span>
                      </h3>
                      <p className="text-[11px] text-slate-400">Live feed of people viewing your website</p>
                    </div>
                    <span className="text-xs text-slate-400 font-mono">
                      Showing latest 15
                    </span>
                  </div>

                  <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                    {(visitorStats?.recent_views || []).slice(0, 15).map((view) => (
                      <div
                        key={view.id}
                        className="p-3 rounded-xl bg-[#080E1A] border border-[#19273D] flex items-center justify-between text-xs hover:border-[#2C4164] transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-slate-800 text-slate-300 flex items-center justify-center shrink-0">
                            {view.device_type === 'mobile' ? (
                              <Smartphone className="w-4 h-4 text-orange-400" />
                            ) : (
                              <Monitor className="w-4 h-4 text-sky-400" />
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-white flex items-center gap-2">
                              <span>{view.page_title || view.page_url}</span>
                              <span className="text-[10px] text-slate-400 font-mono bg-slate-800 px-1.5 py-0.2 rounded">
                                {view.device_type}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
                              <span>{view.visitor_id.replace('vis_', 'Visitor #')}</span>
                              <span>·</span>
                              <span className="text-emerald-400">Kigali, Rwanda</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="font-mono text-slate-400 text-[11px] block">
                            {new Date(view.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {new Date(view.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* WhatsApp Cart Notification & Alerts Configuration Center */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-[#0F1E33] to-[#0A1626] border border-[#23416B] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#23416B]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                      <MessageSquare className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <span>WhatsApp & Web Add-to-Cart Notification System</span>
                        <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800">
                          Active & Configured
                        </span>
                      </h3>
                      <p className="text-xs text-slate-300">
                        Whenever someone adds to cart, you get notified on the web with a sound chime and directly on WhatsApp
                      </p>
                    </div>
                  </div>

                  <a
                    href={`https://wa.me/${(settings.whatsapp || settings.phone || '250784712373').startsWith('250') ? (settings.whatsapp || settings.phone || '250784712373').replace(/[^0-9]/g, '') : `250${(settings.whatsapp || settings.phone || '0784712373').replace(/^0/, '').replace(/[^0-9]/g, '')}`}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs transition-colors flex items-center gap-2 shrink-0 shadow-md cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>Open Admin WhatsApp Chat</span>
                  </a>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="p-3.5 rounded-xl bg-[#081120] border border-[#1A2E4C] space-y-1.5">
                    <span className="text-slate-400 font-medium block">Admin WhatsApp & Contacts</span>
                    <div className="font-mono text-sm font-black text-emerald-400">
                      {settings.whatsapp || settings.phone || '0784712373'} / {settings.secondary_phone || '0787392648'}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Owner ({settings.owner_name || 'Mwizerwa Lambert'}) lines configured for instant cart alerts.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#081120] border border-[#1A2E4C] space-y-1.5">
                    <span className="text-slate-400 font-medium block">Web Audio Chime</span>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white flex items-center gap-1.5">
                        <Volume2 className="w-4 h-4 text-orange-400" />
                        <span>Enabled (Web Audio API)</span>
                      </span>
                      <button
                        type="button"
                        onClick={playCartAlertChime}
                        className="px-2 py-1 rounded bg-[#162947] hover:bg-[#203D6A] text-orange-400 font-bold text-[10px] transition-colors cursor-pointer"
                      >
                        Play Chime
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Plays a crisp alert chime whenever an item is added to cart.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#081120] border border-[#1A2E4C] space-y-1.5">
                    <span className="text-slate-400 font-medium block">Real-time Delivery</span>
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-emerald-400" />
                      <span>Firebase & Backend SSE</span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Instant sync across all open admin tabs and devices.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PRODUCTS & STOCK MANAGEMENT */}
          {activeTab === 'products' && (
            <div className="space-y-6">
              {/* Action Bar */}
              <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 max-w-xl">
                  <div className="relative flex-1 min-w-0">
                    <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      value={searchProd}
                      onChange={(e) => setSearchProd(e.target.value)}
                      placeholder="Search by name, SKU, or brand..."
                      className="w-full pl-9 pr-3 py-2 bg-[#0F1A2C] border border-[#233554] rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#E5890A]"
                    />
                  </div>

                  <select
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                    className="px-3 py-2 bg-[#0F1A2C] border border-[#233554] rounded-xl text-xs text-white focus:outline-none focus:border-[#E5890A]"
                  >
                    <option value="all">All Categories</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {['admin', 'manager'].includes(currentUser?.role || '') && (
                    <button
                      type="button"
                      disabled={importingSupabase}
                      onClick={async () => {
                        setErrorMsg('');
                        setSuccessMsg('');
                        setImportingSupabase(true);
                        try {
                          const res = await importProductsAndCategoriesFromSupabase();
                          if (!res.ok) {
                            setErrorMsg(res.error || 'Failed to import products from Supabase.');
                            return;
                          }
                          if (res.products.length === 0) {
                            setSuccessMsg('Connected to Supabase, but no products were found in the products table.');
                            return;
                          }
                          // Clear imported product IDs from local deleted list so they appear immediately
                          try {
                            const importedIds = new Set(res.products.map((p) => p.id));
                            const rawDel = localStorage.getItem('atlas_deleted_product_ids');
                            const arr: string[] = rawDel ? JSON.parse(rawDel) : [];
                            if (Array.isArray(arr)) {
                              localStorage.setItem(
                                'atlas_deleted_product_ids',
                                JSON.stringify(arr.filter((id) => !importedIds.has(id)))
                              );
                            }
                          } catch {
                            // Ignore storage error
                          }
                          // Sync imported products to local Express SQLite if available
                          if (!isCloudSession && authToken) {
                            await Promise.allSettled(
                              res.products.map((p) =>
                                fetch('/api/products', {
                                  method: 'POST',
                                  headers: {
                                    'Content-Type': 'application/json',
                                    Authorization: `Bearer ${authToken}`
                                  },
                                  body: JSON.stringify({
                                    ...p,
                                    initial_stock: p.stock_quantity
                                  })
                                })
                              )
                            );
                          }
                          setProductsList(res.products);
                          await refreshData();
                          setSuccessMsg(
                            `Imported ${res.products.length} product${res.products.length === 1 ? '' : 's'}${
                              res.categories.length > 0 ? ` and ${res.categories.length} categories` : ''
                            } from Supabase!`
                          );
                        } finally {
                          setImportingSupabase(false);
                        }
                      }}
                      className="px-3 py-2 rounded-xl bg-emerald-950/80 hover:bg-emerald-900 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 transition-colors border border-emerald-700 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${importingSupabase ? 'animate-spin' : ''}`} />
                      <span>{importingSupabase ? 'Importing...' : 'Import from Supabase'}</span>
                    </button>
                  )}

                  <button
                    onClick={handleExportCSV}
                    className="px-3 py-2 rounded-xl bg-[#142033] hover:bg-[#1E2E48] text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors border border-[#233554]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>

                  {['admin', 'manager'].includes(currentUser?.role || '') && (
                    <button
                      onClick={() => setIsAddCategoryModalOpen(true)}
                      className="px-3.5 py-2 rounded-xl bg-[#142033] hover:bg-[#1E2E48] text-orange-300 text-xs font-semibold flex items-center gap-1.5 transition-colors border border-[#233554] cursor-pointer"
                    >
                      <FolderPlus className="w-4 h-4" />
                      <span>New Category</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Categories Overview Strip */}
              <div className="p-3.5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] uppercase tracking-wider font-bold text-slate-400 mr-1">
                    Categories ({categories.length}):
                  </span>
                  {categories.map((c) => {
                    const count = productsList.filter((p) => p.category_id === c.id).length;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setFilterCategory(filterCategory === c.id ? 'all' : c.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer border ${
                          filterCategory === c.id
                            ? 'bg-[#E5890A] text-slate-950 border-[#E5890A]'
                            : 'bg-[#080E1A] text-slate-300 border-[#1E2E48] hover:border-[#2E456B]'
                        }`}
                      >
                        {c.name} ({count})
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddCategoryModalOpen(true)}
                  className="text-[11px] font-bold text-[#E5890A] hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add / Manage Categories</span>
                </button>
              </div>

              {/* Products List (Mobile Cards with direct Edit button + Desktop Table) */}
              <div className="space-y-2.5 md:hidden">
                {displayedProducts.map((p) => {
                  const isLow = p.stock_quantity <= p.min_stock_level;
                  return (
                    <div
                      key={p.id}
                      className="rounded-2xl bg-[#0D1524] border border-[#1E2E48] p-3 space-y-2.5"
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={p.image_url}
                          alt={p.name}
                          className="w-14 h-14 rounded-xl object-cover bg-[#050A14] border border-[#1E2E48] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-white text-xs leading-snug break-words">
                            {p.name}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono truncate mt-0.5">
                            {p.brand} · {p.category_name || 'Uncategorized'}
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-1.5">
                            <span className="font-mono font-bold text-xs text-[#E5890A]">
                              {formatRWF(p.selling_price)}
                            </span>
                            <span
                              className={`font-mono font-bold px-2 py-0.5 rounded text-[10px] ${
                                isLow
                                  ? 'bg-rose-950/80 text-rose-300 border border-rose-800'
                                  : 'bg-emerald-950/80 text-emerald-300 border border-emerald-800'
                              }`}
                            >
                              {p.stock_quantity} units
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 pt-2 border-t border-[#19273D]">
                        <button
                          type="button"
                          onClick={() => setEditingProduct(p)}
                          className="flex-1 py-2 rounded-xl bg-[#E5890A] hover:bg-[#F59E0B] text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit Product</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAdjustTargetProduct(p);
                            setIsAdjustStockOpen(true);
                          }}
                          className="px-3 py-2 rounded-xl bg-[#142033] hover:bg-[#1E2E48] text-slate-200 text-xs font-semibold border border-[#233554] cursor-pointer"
                        >
                          Stock
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p)}
                          className="p-2 rounded-xl bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-800/70 cursor-pointer"
                          title="Delete Product"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Products Table (Desktop) */}
              <div className="hidden md:block rounded-2xl bg-[#0D1524] border border-[#1E2E48] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#080E1A] text-slate-400 uppercase tracking-wider font-semibold border-b border-[#1E2E48]">
                      <tr>
                        <th className="py-3 px-4">Product & SKU</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4 text-right">Purchase Cost</th>
                        <th className="py-3 px-4 text-right">Selling Price</th>
                        <th className="py-3 px-4 text-center">Stock Level</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#19273D]">
                      {displayedProducts.map((p) => {
                        const isLow = p.stock_quantity <= p.min_stock_level;
                        return (
                          <tr key={p.id} className="hover:bg-[#111C2E] transition-colors">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <img
                                  src={p.image_url}
                                  alt=""
                                  className="w-10 h-10 rounded-lg object-cover bg-[#050A14] border border-[#1E2E48] shrink-0"
                                />
                                <div>
                                  <div className="font-semibold text-white">{p.name}</div>
                                  <div className="text-[11px] text-slate-400 font-mono">
                                    {p.brand} · SKU: {p.sku} {p.barcode ? `· ${p.barcode}` : ''}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-slate-300">
                              {p.category_name}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                              {formatRWF(p.purchase_cost)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-white">
                              {formatRWF(p.selling_price)}
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span className={`inline-block font-mono font-bold px-2 py-0.5 rounded text-xs ${
                                isLow
                                  ? 'bg-rose-950/80 text-rose-300 border border-rose-800'
                                  : 'bg-emerald-950/80 text-emerald-300 border border-emerald-800'
                              }`}>
                                {p.stock_quantity} units
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => setEditingProduct(p)}
                                  className="px-2.5 py-1 rounded-lg bg-[#16253E] hover:bg-[#203456] text-orange-300 text-[11px] font-semibold border border-[#2B436B] flex items-center gap-1 transition-colors cursor-pointer"
                                  title="Edit product details & image"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  onClick={() => {
                                    setAdjustTargetProduct(p);
                                    setIsAdjustStockOpen(true);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-[#142033] hover:bg-[#1E2E48] text-slate-200 text-[11px] font-medium border border-[#233554] transition-colors cursor-pointer"
                                  title="Audited stock adjustment"
                                >
                                  Stock
                                </button>
                                <button
                                  onClick={() => setBarcodePrintProduct(p)}
                                  className="p-1.5 rounded-lg bg-[#142033] hover:bg-[#1E2E48] text-slate-300 hover:text-white border border-[#233554] cursor-pointer"
                                  title="Print Barcode Label"
                                >
                                  <Barcode className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteProduct(p)}
                                  className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-800/70 cursor-pointer"
                                  title="Delete or Archive Product"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: POINT OF SALE (POS) CASHIER */}
          {activeTab === 'pos' && (
            <POSModule
              products={productsList}
              customers={customersList}
              onOrderCompleted={async (ord) => {
                setCompletedOrder(ord);
                await loadDashboardData();
                await refreshData();
              }}
            />
          )}

          {/* TAB 4A: CLIENT ORDER CHECKER & LIVE TRACKER */}
          {activeTab === 'tracker' && (
            <ClientOrderTrackerTab
              orders={ordersList}
              onRefreshOrders={loadDashboardData}
              onViewOrderDetails={(orderId) => setViewingOrderId(orderId)}
              onPrintReceipt={async (orderId) => {
                if (!isCloudSession) {
                  const headers: Record<string, string> = authToken
                    ? { Authorization: `Bearer ${authToken}` }
                    : {};
                  const r = await fetch(`/api/orders/${orderId}`, { headers }).catch(() => null);
                  if (r && r.ok) {
                    setCompletedOrder(await r.json());
                    return;
                  }
                }
                const localOrd = ordersList.find((o) => o.id === orderId) || (await getFirestoreOrderById(orderId));
                if (localOrd) setCompletedOrder(localOrd);
              }}
              onNotifySuccess={(msg) => setSuccessMsg(msg)}
              onNotifyError={(msg) => setErrorMsg(msg)}
            />
          )}

          {/* TAB 4: ORDERS & RECEIVE ORDERS */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#1E2E48]">
                <div>
                  <h3 className="text-base font-bold text-white">Sales & Receive Orders ({displayedOrders.length})</h3>
                  <span className="text-xs text-slate-400">Accept, receive, track payment, print receipts, or restock returned orders</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Order # or customer..."
                      className="pl-8 pr-3 py-1.5 bg-[#0D1524] border border-[#233554] rounded-xl text-xs text-white"
                    />
                  </div>
                  <select
                    value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value)}
                    className="px-3 py-1.5 bg-[#0D1524] border border-[#233554] rounded-xl text-xs text-white"
                  >
                    <option value="all">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="processing">Processing</option>
                    <option value="completed">Completed / Received</option>
                    <option value="cancelled">Cancelled</option>
                    <option value="returned">Returned</option>
                  </select>
                </div>
              </div>

              <div className="rounded-2xl bg-[#0D1524] border border-[#1E2E48] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#080E1A] text-slate-400 uppercase tracking-wider font-semibold border-b border-[#1E2E48]">
                      <tr>
                        <th className="py-3 px-4">Order Reference</th>
                        <th className="py-3 px-4">Customer & Phone</th>
                        <th className="py-3 px-4">Channel / Type</th>
                        <th className="py-3 px-4">Payment</th>
                        <th className="py-3 px-4 text-right">Total Amount</th>
                        <th className="py-3 px-4 text-center">Order Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#19273D]">
                      {displayedOrders.map((ord) => (
                        <tr key={ord.id} className="hover:bg-[#111C2E] transition-colors">
                          <td className="py-3 px-4">
                            <span className="font-mono font-bold text-white">{ord.order_number}</span>
                            <div className="text-[11px] text-slate-400">{formatDate(ord.created_at)}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-white">{ord.customer_name}</div>
                            <div className="text-slate-400 font-mono text-[11px]">{ord.customer_phone}</div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="capitalize text-slate-300">
                              {ord.order_type === 'in_store' ? 'In-Store POS' : `Online (${ord.district})`}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="uppercase font-medium text-slate-300">{ord.payment_method}</div>
                            <select
                              value={ord.payment_status}
                              onChange={(e) => handleOrderStatusUpdate(ord.id, undefined, e.target.value, `Updated ${ord.order_number} payment to ${e.target.value}`)}
                              className={`mt-1 bg-[#080E1A] border border-[#233554] rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                ord.payment_status === 'paid' ? 'text-emerald-400' : 'text-amber-400'
                              }`}
                            >
                              <option value="pending">pending</option>
                              <option value="partial">partial</option>
                              <option value="paid">paid</option>
                              <option value="refunded">refunded</option>
                            </select>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#E5890A]">
                            {formatRWF(ord.total_amount)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <select
                              value={ord.order_status}
                              disabled={ord.order_status === 'returned'}
                              onChange={(e) => handleOrderStatusUpdate(ord.id, e.target.value, undefined, `Order ${ord.order_number} marked as ${e.target.value}`)}
                              className={`px-2 py-1 rounded text-[11px] font-bold capitalize border cursor-pointer ${
                                ord.order_status === 'completed'
                                  ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                                  : ord.order_status === 'returned' || ord.order_status === 'cancelled'
                                  ? 'bg-rose-950 text-rose-300 border-rose-800'
                                  : 'bg-amber-950 text-amber-300 border-amber-800'
                              }`}
                            >
                              <option value="pending">pending</option>
                              <option value="processing">processing</option>
                              <option value="completed">completed</option>
                              <option value="cancelled">cancelled</option>
                              {ord.order_status === 'returned' && <option value="returned">returned</option>}
                            </select>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {ord.order_status !== 'completed' && ord.order_status !== 'returned' && ord.order_status !== 'cancelled' && (
                                <button
                                  onClick={() => handleOrderStatusUpdate(ord.id, 'completed', 'paid', `Order ${ord.order_number} received & completed!`)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                                  title="Receive & Complete Order"
                                >
                                  <PackageCheck className="w-3.5 h-3.5" />
                                  <span>Receive</span>
                                </button>
                              )}

                              <button
                                onClick={() => setViewingOrderId(ord.id)}
                                className="p-1.5 rounded-lg bg-[#142033] hover:bg-[#1E2E48] text-sky-300 border border-[#233554] cursor-pointer"
                                title="View Order Items"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={async () => {
                                  if (!isCloudSession) {
                                    const r = await fetch(`/api/orders/${ord.id}`).catch(() => null);
                                    if (r && r.ok) {
                                      setCompletedOrder(await r.json());
                                      return;
                                    }
                                  }
                                  const localOrd = ordersList.find((o) => o.id === ord.id) || (await getFirestoreOrderById(ord.id));
                                  if (localOrd) setCompletedOrder(localOrd);
                                }}
                                className="p-1.5 rounded-lg bg-[#142033] hover:bg-[#1E2E48] text-slate-300 hover:text-white border border-[#233554] cursor-pointer"
                                title="Print Receipt"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>

                              {ord.order_status !== 'returned' && (
                                <button
                                  onClick={() => handleReturnOrder(ord.id, ord.order_number)}
                                  className="px-2 py-1 rounded-lg bg-rose-950/80 hover:bg-rose-900 text-rose-200 border border-rose-800 text-[11px] cursor-pointer"
                                  title="Return items and restock inventory"
                                >
                                  Return
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: PURCHASES & RESTOCKING */}
          {activeTab === 'purchases' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
                <div>
                  <h3 className="text-base font-bold text-white">Purchase Orders & Warehouse Receiving</h3>
                  <p className="text-xs text-slate-400">Restock products directly from registered suppliers</p>
                </div>
                {['admin', 'manager', 'stockkeeper'].includes(currentUser?.role || '') && (
                  <button
                    onClick={() => setIsCreatePOOpen(true)}
                    className="px-4 py-2 rounded-xl bg-[#E5890A] hover:bg-[#F59E0B] text-slate-950 text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Purchase Order</span>
                  </button>
                )}
              </div>

              <div className="rounded-2xl bg-[#0D1524] border border-[#1E2E48] overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#080E1A] text-slate-400 uppercase tracking-wider font-semibold border-b border-[#1E2E48]">
                    <tr>
                      <th className="py-3 px-4">PO Number</th>
                      <th className="py-3 px-4">Supplier</th>
                      <th className="py-3 px-4 text-right">Total Cost</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4">Created Date</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#19273D]">
                    {purchasesList.map((po) => (
                      <tr key={po.id} className="hover:bg-[#111C2E] transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-white">{po.po_number}</td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-white">{po.supplier_name}</div>
                          <div className="text-[11px] text-slate-400 font-mono">{po.supplier_phone}</div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-200">
                          {formatRWF(po.total_amount)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`px-2 py-0.5 rounded text-[11px] font-medium capitalize ${
                            po.status === 'received' ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' :
                            'bg-amber-950 text-amber-300 border border-amber-800'
                          }`}>
                            {po.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-400">
                          {formatDate(po.created_at)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {po.status !== 'received' && (
                            <button
                              onClick={() => handleReceivePO(po.id, po.po_number)}
                              className="px-3 py-1 rounded-lg bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-800 font-semibold"
                            >
                              Receive Goods
                            </button>
                          )}
                          {po.status === 'received' && (
                            <span className="text-slate-400 text-[11px]">Stock incremented</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 6: SUPPLIERS DIRECTORY */}
          {activeTab === 'suppliers' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
                <div>
                  <h3 className="text-base font-bold text-white">Suppliers & Creditors ({suppliersList.length})</h3>
                  <p className="text-xs text-slate-400">Manage hardware distributors, contacts, and balances owed</p>
                </div>
                {['admin', 'manager'].includes(currentUser?.role || '') && (
                  <button
                    onClick={() => setIsAddSupplierOpen(true)}
                    className="px-4 py-2 rounded-xl bg-[#E5890A] hover:bg-[#F59E0B] text-slate-950 text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Register Supplier</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {suppliersList.map((sup) => (
                  <div key={sup.id} className="p-5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-3">
                    <div className="flex items-start justify-between">
                      <h4 className="font-bold text-white text-sm leading-snug">{sup.name}</h4>
                      <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-[#101C30] text-slate-300">
                        {sup.contact_person}
                      </span>
                    </div>

                    <div className="space-y-1 text-xs text-slate-300">
                      <div>Phone: <span className="font-mono text-white">{sup.phone}</span></div>
                      <div>Email: <span className="text-slate-400">{sup.email}</span></div>
                      <div>Address: <span className="text-slate-400">{sup.address}</span></div>
                    </div>

                    <div className="pt-3 border-t border-[#1C2C45] flex items-center justify-between">
                      <div>
                        <div className="text-[10px] text-slate-400 uppercase">Balance Owed</div>
                        <div className={`font-mono font-bold text-sm ${sup.balance_owed > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {formatRWF(sup.balance_owed)}
                        </div>
                      </div>

                      {sup.balance_owed > 0 && ['admin', 'manager'].includes(currentUser?.role || '') && (
                        <button
                          onClick={() => {
                            setPayTargetSupplier(sup);
                            setIsPaySupplierOpen(true);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#142033] hover:bg-[#1E2E48] text-white text-xs border border-[#233554]"
                        >
                          Record Payment
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 7: CUSTOMERS CRM */}
          {activeTab === 'customers' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
                <h3 className="text-base font-bold text-white">Customer Database ({customersList.length})</h3>
                <span className="text-xs text-slate-400">Tracks order history and loyalty points</span>
              </div>

              <div className="rounded-2xl bg-[#0D1524] border border-[#1E2E48] overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#080E1A] text-slate-400 uppercase tracking-wider font-semibold border-b border-[#1E2E48]">
                    <tr>
                      <th className="py-3 px-4">Customer Name</th>
                      <th className="py-3 px-4">Phone (MTN/Airtel)</th>
                      <th className="py-3 px-4">District</th>
                      <th className="py-3 px-4 text-center">Orders</th>
                      <th className="py-3 px-4 text-right">Total Spent</th>
                      <th className="py-3 px-4 text-center">Loyalty Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#19273D]">
                    {customersList.map((c) => (
                      <tr key={c.id} className="hover:bg-[#111C2E] transition-colors">
                        <td className="py-3 px-4 font-semibold text-white">{c.name}</td>
                        <td className="py-3 px-4 font-mono text-slate-300">{c.phone}</td>
                        <td className="py-3 px-4 text-slate-300">{c.district || 'Kigali'}</td>
                        <td className="py-3 px-4 text-center font-mono">{c.order_count}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-[#E5890A]">
                          {formatRWF(c.total_spent)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="font-mono text-emerald-400 font-semibold">{c.loyalty_points} pts</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 8: CUSTOMER INQUIRIES */}
          {activeTab === 'inquiries' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
                <h3 className="text-base font-bold text-white">Customer Inquiries & Leads ({inquiriesList.length})</h3>
                <span className="text-xs text-slate-400">Captured through public contact form</span>
              </div>

              <div className="space-y-3">
                {inquiriesList.map((inq) => (
                  <div key={inq.id} className="p-4 rounded-xl bg-[#0D1524] border border-[#1E2E48] space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white text-sm">{inq.name}</span>
                        <span className="text-slate-400 font-mono">({inq.email} {inq.phone ? `· ${inq.phone}` : ''})</span>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        inq.status === 'new' ? 'bg-amber-950 text-amber-300 border border-amber-800' : 'bg-emerald-950 text-emerald-300'
                      }`}>
                        {inq.status}
                      </span>
                    </div>

                    <div className="font-medium text-[#E5890A]">{inq.subject}</div>
                    <p className="text-slate-300 leading-relaxed bg-[#080E1A] p-3 rounded-lg border border-[#19273D]">
                      {inq.message}
                    </p>

                    <div className="flex items-center justify-between text-slate-400 text-[11px] pt-1">
                      <span>Submitted: {formatDate(inq.created_at)}</span>
                      {inq.status === 'new' && (
                        <button
                          onClick={async () => {
                            let handled = false;
                            if (!isCloudSession) {
                              const r = await fetch(`/api/inquiries/${inq.id}/status`, {
                                method: 'PUT',
                                headers: {
                                  'Content-Type': 'application/json',
                                  Authorization: `Bearer ${authToken}`
                                },
                                body: JSON.stringify({ status: 'resolved' })
                              }).catch(() => null);
                              if (r && r.ok) handled = true;
                            }
                            if (!handled) {
                              await updateInquiryStatusInFirestore(inq.id, 'resolved');
                            }
                            loadDashboardData();
                          }}
                          className="px-2.5 py-1 rounded bg-[#16233B] hover:bg-[#1E2E48] text-emerald-300 cursor-pointer"
                        >
                          Mark as Resolved
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 9: FINANCIALS & AUDIT LOGS */}
          {activeTab === 'reports' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
                <h3 className="text-base font-bold text-white">System Audit Trail & Stock Movement Ledger</h3>
                <span className="text-xs text-slate-400">Strict transactional audit history</span>
              </div>

              {/* Inventory Movement Ledger */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Recent Stock Movements (Audit Records)</h4>
                <div className="rounded-2xl bg-[#0D1524] border border-[#1E2E48] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#080E1A] text-slate-400 uppercase tracking-wider font-semibold border-b border-[#1E2E48]">
                        <tr>
                          <th className="py-3 px-4">Timestamp</th>
                          <th className="py-3 px-4">Product SKU</th>
                          <th className="py-3 px-4">Movement Type</th>
                          <th className="py-3 px-4 text-center">Change</th>
                          <th className="py-3 px-4 text-center">Prev → Next</th>
                          <th className="py-3 px-4">Reason / Reference</th>
                          <th className="py-3 px-4">Authorized By</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#19273D]">
                        {movementsList.slice(0, 20).map((m) => (
                          <tr key={m.id} className="hover:bg-[#111C2E] transition-colors">
                            <td className="py-3 px-4 font-mono text-slate-400">{formatDate(m.created_at)}</td>
                            <td className="py-3 px-4 font-mono font-semibold text-white">{m.product_sku}</td>
                            <td className="py-3 px-4">
                              <span className="capitalize text-slate-300 font-mono text-[11px]">{m.movement_type.replace('_', ' ')}</span>
                            </td>
                            <td className="py-3 px-4 text-center font-mono font-bold">
                              <span className={m.quantity_delta > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                                {m.quantity_delta > 0 ? `+${m.quantity_delta}` : m.quantity_delta}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center font-mono text-slate-400">
                              {m.previous_quantity} → {m.new_quantity}
                            </td>
                            <td className="py-3 px-4 text-slate-300 max-w-xs truncate">{m.reason || m.reference_id}</td>
                            <td className="py-3 px-4 text-slate-400">{m.user_name || 'System'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Security Audit Logs */}
              {['admin', 'manager'].includes(currentUser?.role || '') && (
                <div className="space-y-3 pt-4 border-t border-[#1E2E48]">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Administrative Security Logs</h4>
                  <div className="space-y-2">
                    {auditLogs.slice(0, 10).map((log) => (
                      <div key={log.id} className="p-3 rounded-xl bg-[#080E1A] border border-[#19273D] flex items-center justify-between text-xs">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-[#E5890A]">{log.action}</span>
                            <span className="text-slate-300">· {log.user_name}</span>
                          </div>
                          <div className="text-[11px] text-slate-400">{log.details}</div>
                        </div>
                        <span className="text-slate-500 font-mono text-[11px]">{formatDate(log.created_at)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 10: FRONTEND & BUSINESS SETTINGS */}
          {activeTab === 'settings' && (
            <FrontendSettingsTab
              settings={settings}
              onSaved={async () => {
                setSuccessMsg('Frontend & business settings published!');
                await refreshData();
              }}
            />
          )}

          {['admin', 'manager'].includes(currentUser?.role || '') && (
            <div className="pt-4 border-t border-[#1E2E48] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-400">
                Upload products directly with multiple pictures to your store catalog.
              </span>
              <button
                type="button"
                onClick={() => setIsAddProductOpen(true)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#E5890A] hover:bg-[#F59E0B] text-slate-950 text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Upload Product</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* MODAL 1: ADD NEW PRODUCT */}
      {isAddProductOpen && (
        <AddProductModal
          categories={categories}
          onClose={() => setIsAddProductOpen(false)}
          onAdded={async () => {
            setIsAddProductOpen(false);
            setSuccessMsg('Product registered successfully!');
            await loadDashboardData();
            await refreshData();
          }}
        />
      )}

      {/* MODAL 1B: EDIT PRODUCT */}
      {editingProduct && (
        <EditProductModal
          product={editingProduct}
          categories={categories}
          onClose={() => setEditingProduct(null)}
          onUpdated={async (updated) => {
            if (updated) {
              setProductsList((prev) =>
                prev.some((p) => p.id === updated.id)
                  ? prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p))
                  : [updated, ...prev]
              );
            }
            setEditingProduct(null);
            setSuccessMsg('Product updated successfully!');
            await loadDashboardData();
            await refreshData();
          }}
        />
      )}

      {/* MODAL 1C: ORDER DETAILS & RECEIVE */}
      {viewingOrderId && (
        <OrderDetailsModal
          orderId={viewingOrderId}
          onClose={() => setViewingOrderId(null)}
          onUpdated={async () => {
            setSuccessMsg('Order status updated!');
            await loadDashboardData();
          }}
          onPrintReceipt={(ord) => {
            setViewingOrderId(null);
            setCompletedOrder(ord);
          }}
        />
      )}

      {/* MODAL 2: ADJUST STOCK WITH REASON */}
      {isAdjustStockOpen && adjustTargetProduct && (
        <AdjustStockModal
          product={adjustTargetProduct}
          onClose={() => {
            setIsAdjustStockOpen(false);
            setAdjustTargetProduct(null);
          }}
          onAdjusted={async () => {
            setIsAdjustStockOpen(false);
            setAdjustTargetProduct(null);
            setSuccessMsg('Stock adjusted and recorded in movement ledger!');
            await loadDashboardData();
            await refreshData();
          }}
        />
      )}

      {/* MODAL 3: CREATE PURCHASE ORDER */}
      {isCreatePOOpen && (
        <CreatePOModal
          suppliers={suppliersList}
          products={productsList}
          onClose={() => setIsCreatePOOpen(false)}
          onCreated={async () => {
            setIsCreatePOOpen(false);
            setSuccessMsg('Purchase order generated successfully!');
            await loadDashboardData();
          }}
        />
      )}

      {/* MODAL 4: ADD SUPPLIER */}
      {isAddSupplierOpen && (
        <AddSupplierModal
          onClose={() => setIsAddSupplierOpen(false)}
          onAdded={async () => {
            setIsAddSupplierOpen(false);
            setSuccessMsg('Supplier registered successfully!');
            await loadDashboardData();
          }}
        />
      )}

      {/* MODAL 5: PAY SUPPLIER */}
      {isPaySupplierOpen && payTargetSupplier && (
        <PaySupplierModal
          supplier={payTargetSupplier}
          onClose={() => {
            setIsPaySupplierOpen(false);
            setPayTargetSupplier(null);
          }}
          onPaid={async () => {
            setIsPaySupplierOpen(false);
            setPayTargetSupplier(null);
            setSuccessMsg('Supplier payment recorded!');
            await loadDashboardData();
          }}
        />
      )}

      {/* MODAL 6: PRINT BARCODE LABEL */}
      {barcodePrintProduct && (
        <BarcodeLabelModal
          product={barcodePrintProduct}
          onClose={() => setBarcodePrintProduct(null)}
        />
      )}
    </div>
  );
};

// ----------------------------------------------------------------------
// SUB-COMPONENT: CASHIER POINT OF SALE (POS)
// ----------------------------------------------------------------------
const POSModule: React.FC<{
  products: Product[];
  customers: Customer[];
  onOrderCompleted: (order: Order) => void;
}> = ({ products, customers, onOrderCompleted }) => {
  const { authToken } = useApp();
  const [cart, setCart] = useState<{ product: Product; quantity: number }[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCustName, setSelectedCustName] = useState('Walk-in Customer');
  const [selectedCustPhone, setSelectedCustPhone] = useState('0788000000');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'momo' | 'card'>('cash');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [posError, setPosError] = useState('');

  const filtered = products.filter(
    (p) =>
      p.is_active === 1 &&
      p.stock_quantity > 0 &&
      (p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.barcode && p.barcode.includes(searchTerm)))
  );

  const addToPOS = (product: Product) => {
    setCart((prev) => {
      const ex = prev.find((i) => i.product.id === product.id);
      if (ex) {
        if (ex.quantity >= product.stock_quantity) return prev;
        return prev.map((i) => (i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateQty = (id: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.product.id !== id));
      return;
    }
    setCart((prev) =>
      prev.map((i) => (i.product.id === id ? { ...i, quantity: Math.min(i.product.stock_quantity, qty) } : i))
    );
  };

  const total = cart.reduce((sum, i) => sum + i.product.selling_price * i.quantity, 0);

  const handleCompleteSale = async () => {
    if (cart.length === 0) return;
    setPosError('');
    setIsSubmitting(true);

    const recordCloudPosSale = async () => {
      const now = new Date().toISOString();
      const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const orderNumber = `ATL-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const items = cart.map((c, idx) => ({
        id: `oi-${Date.now()}-${idx}`,
        order_id: orderId,
        product_id: c.product.id,
        product_name: c.product.name,
        product_sku: c.product.sku,
        quantity: c.quantity,
        unit_price: c.product.selling_price,
        unit_cost: c.product.purchase_cost,
        total_price: c.product.selling_price * c.quantity
      }));
      const newOrder: Order = {
        id: orderId,
        order_number: orderNumber,
        customer_name: selectedCustName.trim() || 'Walk-in Customer',
        customer_phone: selectedCustPhone.trim() || '0784712373',
        delivery_address: 'Atlas Store Kigali Showroom',
        district: 'Nyarugenge',
        order_type: 'in_store',
        payment_method: paymentMethod,
        payment_status: 'paid',
        order_status: 'completed',
        subtotal: total,
        discount_amount: 0,
        delivery_fee: 0,
        tax_amount: 0,
        total_amount: total,
        amount_paid: total,
        checkout_date: now,
        tracking_stage: 'delivered',
        tracking_updated_at: now,
        notes: 'In-store point of sale transaction',
        created_by: 'pos_admin',
        created_at: now,
        items
      };
      await saveOrderToFirestore(newOrder);
      await syncCheckoutToBrowserSupabase(newOrder).catch(() => {});
      for (const item of cart) {
        await saveProductToFirestore({
          ...item.product,
          stock_quantity: Math.max(0, item.product.stock_quantity - item.quantity)
        });
      }
      await saveAuditLogToFirestore({
        id: `log-${Date.now()}`,
        user_name: 'Admin',
        action: 'POS_ORDER_COMPLETED',
        entity_type: 'orders',
        entity_id: orderId,
        details: `POS Sale ${orderNumber} (${formatRWF(total)})`,
        created_at: now
      });
      onOrderCompleted(newOrder);
      setCart([]);
    };

    try {
      const isCloud = authToken?.startsWith('cloud-session-') || authToken?.startsWith('cloud-staff-');
      if (isCloud) {
        await recordCloudPosSale();
        return;
      }

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          customer_name: selectedCustName.trim(),
          customer_phone: selectedCustPhone.trim(),
          order_type: 'in_store',
          payment_method: paymentMethod,
          items: cart.map((i) => ({
            product_id: i.product.id,
            product_name: i.product.name,
            quantity: i.quantity
          })),
          notes: 'In-store point of sale transaction'
        })
      });

      if (res.status === 404) {
        await recordCloudPosSale();
        return;
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      const ordRes = await fetch(`/api/orders/${data.order.id}`, { headers });
      if (ordRes.ok) {
        onOrderCompleted(await ordRes.json());
      }
      setCart([]);
    } catch (err: any) {
      if (err?.message?.includes('Failed to fetch') || err?.message?.includes('Unexpected token')) {
        await recordCloudPosSale();
      } else {
        setPosError(err.message || 'Sale failed');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Product Selector Left */}
      <div className="lg:col-span-7 space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Scan barcode or type product name/SKU..."
            className="w-full pl-9 pr-3 py-2.5 bg-[#0D1524] border border-[#233554] rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#E5890A]"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[600px] overflow-y-auto pr-1">
          {filtered.map((p) => (
            <div
              key={p.id}
              onClick={() => addToPOS(p)}
              className="p-3 rounded-xl bg-[#0D1524] border border-[#1E2E48] hover:border-[#E5890A] cursor-pointer transition-all flex flex-col justify-between"
            >
              <div>
                <div className="text-[10px] text-slate-400 uppercase font-mono">{p.sku}</div>
                <h4 className="font-semibold text-xs text-white line-clamp-2 mt-0.5">{p.name}</h4>
              </div>
              <div className="mt-2 pt-2 border-t border-[#1C2C45] flex items-center justify-between">
                <span className="font-mono font-bold text-xs text-[#E5890A] tabular-nums">
                  {formatRWF(p.selling_price)}
                </span>
                <span className="text-[10px] text-slate-400 font-mono">{p.stock_quantity} left</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* POS Cart & Checkout Right */}
      <div className="lg:col-span-5 p-5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] flex flex-col justify-between space-y-4">
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
            <h3 className="font-bold text-sm text-white">Current POS Ticket</h3>
            <span className="text-xs font-mono text-slate-400">{cart.length} items</span>
          </div>

          {posError && (
            <div className="p-2.5 rounded-lg bg-rose-950/80 border border-rose-800 text-rose-200 text-xs">
              {posError}
            </div>
          )}

          {/* Customer select */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block text-slate-400 text-[10px] mb-1">Customer Name</label>
              <input
                type="text"
                value={selectedCustName}
                onChange={(e) => setSelectedCustName(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-[#080E1A] border border-[#233554] rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-[10px] mb-1">Phone Number</label>
              <input
                type="text"
                value={selectedCustPhone}
                onChange={(e) => setSelectedCustPhone(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-[#080E1A] border border-[#233554] rounded-lg text-white"
              />
            </div>
          </div>

          {/* Cart items list */}
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div key={item.product.id} className="p-2.5 rounded-xl bg-[#080E1A] border border-[#19273D] flex items-center justify-between text-xs">
                <div className="min-w-0 flex-1 mr-2">
                  <div className="font-semibold text-white truncate">{item.product.name}</div>
                  <div className="text-[11px] font-mono text-[#E5890A]">{formatRWF(item.product.selling_price)}</div>
                </div>

                <div className="flex items-center border border-[#233554] rounded-md bg-[#0D1524]">
                  <button onClick={() => updateQty(item.product.id, item.quantity - 1)} className="px-2 py-0.5 text-slate-400 hover:text-white">-</button>
                  <span className="px-2 font-mono font-bold text-white">{item.quantity}</span>
                  <button onClick={() => updateQty(item.product.id, item.quantity + 1)} className="px-2 py-0.5 text-slate-400 hover:text-white">+</button>
                </div>
              </div>
            ))}
          </div>

          {/* Payment Method */}
          <div className="space-y-1.5 text-xs">
            <span className="text-slate-400 text-[10px] uppercase font-semibold">Payment Option</span>
            <div className="grid grid-cols-3 gap-2">
              {(['cash', 'momo', 'card'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`py-2 rounded-lg font-semibold uppercase text-xs border transition-colors ${
                    paymentMethod === m ? 'border-[#E5890A] bg-[#16233B] text-white' : 'border-[#1E2E48] bg-[#080E1A] text-slate-400'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Total & Checkout */}
        <div className="pt-3 border-t border-[#1E2E48] space-y-3">
          <div className="flex items-center justify-between text-sm font-bold text-white">
            <span>Ticket Total</span>
            <span className="font-mono text-lg text-[#E5890A] tabular-nums">{formatRWF(total)}</span>
          </div>

          <button
            type="button"
            disabled={cart.length === 0 || isSubmitting}
            onClick={handleCompleteSale}
            className="w-full py-3 rounded-xl bg-[#E5890A] hover:bg-[#F59E0B] text-slate-950 font-bold text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm"
          >
            <CheckCircle className="w-4 h-4" />
            <span>{isSubmitting ? 'Recording Sale...' : `Charge ${formatRWF(total)}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------
// SUB-COMPONENT: ADD PRODUCT MODAL
// ----------------------------------------------------------------------
const AddProductModal: React.FC<{
  categories: Category[];
  onClose: () => void;
  onAdded: () => void;
}> = ({ categories, onClose, onAdded }) => {
  const { addCategory, authToken, uploadImage } = useApp();
  const [name, setName] = useState('');
  const [sku, setSku] = useState(`ATL-${Math.floor(100 + Math.random() * 900)}`);
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'cat-kitchen');
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [addingCat, setAddingCat] = useState(false);
  const [brand, setBrand] = useState('Atlas');
  const [description, setDescription] = useState('');
  const [purchaseCost, setPurchaseCost] = useState('');
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if ((!categoryId || !categories.some((c) => c.id === categoryId)) && categories[0]?.id) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  const handleUploadPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const oversized = files.find((f) => f.size > 5 * 1024 * 1024);
    if (oversized) {
      setError('Each image must be 5MB or smaller.');
      return;
    }

    const remainingSlots = Math.max(0, 8 - galleryImages.length);
    if (remainingSlots === 0) {
      setError('Maximum 8 photos allowed per product.');
      return;
    }

    const selectedFiles = files.slice(0, remainingSlots);
    setError('');
    setUploadingImage(true);

    try {
      const uploadedUrls: string[] = [];
      for (const file of selectedFiles) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        });
        if (!dataUrl) continue;
        const res = await uploadImage(dataUrl, 'products');
        if (res.success && res.url) {
          uploadedUrls.push(res.url);
        } else {
          setError(res.error || 'Failed to upload one or more images.');
        }
      }
      if (uploadedUrls.length > 0) {
        setGalleryImages((prev) => [...prev, ...uploadedUrls].slice(0, 8));
      }
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRemovePhoto = (indexToRemove: number) => {
    setGalleryImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleMakeMainPhoto = (indexToPromote: number) => {
    setGalleryImages((prev) => {
      if (indexToPromote <= 0 || indexToPromote >= prev.length) return prev;
      const chosen = prev[indexToPromote];
      return [chosen, ...prev.filter((_, idx) => idx !== indexToPromote)];
    });
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;

    if (galleryImages.length >= 8) {
      setError('Maximum 8 photos allowed per product.');
      return;
    }

    const isValidRelative = trimmed.startsWith('/');
    let isValidHttp = false;
    if (!isValidRelative) {
      try {
        const parsed = new URL(trimmed);
        isValidHttp = parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        isValidHttp = false;
      }
    }

    if (!isValidRelative && !isValidHttp) {
      setError('Please enter a valid image link starting with https:// or http://');
      return;
    }

    if (galleryImages.includes(trimmed)) {
      setImageUrlInput('');
      setError('');
      return;
    }

    setError('');
    setGalleryImages((prev) => [...prev, trimmed].slice(0, 8));
    setImageUrlInput('');
  };

  const handleCreateInlineCat = async () => {
    if (!newCatName.trim()) return;
    setError('');
    setAddingCat(true);
    const res = await addCategory({ name: newCatName.trim() });
    setAddingCat(false);
    if (res.success && res.category) {
      setCategoryId(res.category.id);
      setNewCatName('');
      setShowNewCat(false);
    } else {
      setError(res.error || 'Failed to add category');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      setError('Administrator authentication is required.');
      return;
    }
    if (galleryImages.length === 0) {
      setError('Please upload at least one product picture.');
      return;
    }
    setError('');
    setSubmitting(true);

    const resolvedCatId = categoryId || categories[0]?.id || 'cat-kitchen';
    const resolvedCatName = categories.find((c) => c.id === resolvedCatId)?.name || 'Kitchen Appliances';
    const nowIso = new Date().toISOString();
    const generatedId = `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const parsedPrice = Number(purchaseCost) || 0;
    const primaryImage = galleryImages[0];

    const buildLocalProduct = (idOverride?: string): Product => ({
      id: idOverride || generatedId,
      sku: sku.trim(),
      barcode: '',
      name: name.trim(),
      description: description.trim(),
      category_id: resolvedCatId,
      category_name: resolvedCatName,
      brand: brand.trim() || 'Atlas',
      purchase_cost: parsedPrice,
      selling_price: parsedPrice,
      stock_quantity: 10,
      min_stock_level: 3,
      image_url: primaryImage,
      gallery_images: galleryImages,
      is_featured: isFeatured ? 1 : 0,
      is_active: 1,
      created_at: nowIso,
      updated_at: nowIso
    });

    const saveCloudProduct = async (productOverride?: Product) => {
      const newProd = productOverride || buildLocalProduct();
      await saveProductToFirestore(newProd);
      syncProductToBrowserSupabase(newProd).catch(() => {});
      await saveAuditLogToFirestore({
        id: `log-${Date.now()}`,
        user_name: 'Admin',
        action: 'PRODUCT_CREATED',
        entity_type: 'products',
        entity_id: newProd.id,
        details: `Created product ${newProd.name} (SKU: ${newProd.sku})`,
        created_at: new Date().toISOString()
      }).catch(() => {});
    };

    try {
      const isCloud = authToken.startsWith('cloud-session-') || authToken.startsWith('cloud-staff-');
      if (isCloud) {
        await saveCloudProduct();
        onAdded();
        return;
      }

      const res = await fetch('/api/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          id: generatedId,
          name: name.trim(),
          sku: sku.trim(),
          barcode: '',
          category_id: resolvedCatId,
          category_name: resolvedCatName,
          brand: brand.trim(),
          description: description.trim(),
          purchase_cost: parsedPrice,
          selling_price: parsedPrice,
          initial_stock: 10,
          min_stock_level: 3,
          is_featured: isFeatured,
          image_url: primaryImage,
          gallery_images: galleryImages
        })
      });

      if (res.status === 404) {
        await saveCloudProduct();
        onAdded();
        return;
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      await saveCloudProduct(data.product || buildLocalProduct(data.id));
      onAdded();
    } catch (err: any) {
      if (err?.message?.includes('Failed to fetch') || err?.message?.includes('Unexpected token')) {
        await saveCloudProduct();
        onAdded();
      } else {
        setError(err.message || 'Failed to add product');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-[#0D1524] border border-[#233554] rounded-2xl shadow-2xl p-4 sm:p-6 text-white space-y-4 my-4 sm:my-8">
        <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
          <h3 className="font-bold text-base">Upload Product</h3>
          <button onClick={onClose}><X className="w-5 h-5 text-slate-400 hover:text-white" /></button>
        </div>

        {error && <div className="p-3 rounded-lg bg-rose-950/80 border border-rose-800 text-rose-200 text-xs">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Product Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Atlas Electric Cooker"
                className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Brand</label>
              <input
                type="text"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Atlas"
                className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-slate-300 font-medium mb-1">SKU Code *</label>
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white font-mono"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-slate-300 font-medium">Category *</label>
                <button
                  type="button"
                  onClick={() => setShowNewCat((v) => !v)}
                  className="text-[11px] font-bold text-[#E5890A] hover:underline cursor-pointer"
                >
                  {showNewCat ? 'Cancel' : '+ New Category'}
                </button>
              </div>
              {showNewCat ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="Category name..."
                    className="flex-1 min-w-0 px-2.5 py-2 bg-[#080E1A] border border-[#E5890A] rounded-lg text-white"
                  />
                  <button
                    type="button"
                    onClick={handleCreateInlineCat}
                    disabled={addingCat || !newCatName.trim()}
                    className="px-2.5 py-2 rounded-lg bg-[#E5890A] text-slate-950 font-bold text-[11px] cursor-pointer disabled:opacity-50"
                  >
                    {addingCat ? '...' : 'Add'}
                  </button>
                </div>
              ) : (
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Cost Price (RWF) *</label>
              <input
                type="number"
                required
                min={0}
                value={purchaseCost}
                onChange={(e) => setPurchaseCost(e.target.value)}
                placeholder="250000"
                className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white font-mono font-bold text-[#E5890A]"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-medium mb-1">Description & Specs *</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Full technical specifications and packaging details..."
              className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white"
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-slate-300 font-medium">
                Product Pictures * <span className="text-[11px] text-slate-400">({galleryImages.length}/8 uploaded)</span>
              </label>
              <label className="px-3.5 py-2 rounded-lg bg-[#16233B] hover:bg-[#1E2E48] border border-[#2B436B] text-white font-semibold text-[11px] flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#E5890A]" />
                <span>{uploadingImage ? 'Uploading...' : galleryImages.length > 0 ? '+ Add More Pictures' : 'Upload Pictures'}</span>
                <input
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleUploadPhotos}
                  disabled={uploadingImage || galleryImages.length >= 8}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="url"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddImageUrl();
                    }
                  }}
                  placeholder="Or paste image link (https://...)"
                  disabled={galleryImages.length >= 8}
                  className="w-full pl-8 pr-3 py-2 bg-[#080E1A] border border-[#233554] focus:border-[#E5890A] rounded-lg text-white placeholder:text-slate-500 text-xs focus:outline-none disabled:opacity-50"
                />
              </div>
              <button
                type="button"
                onClick={handleAddImageUrl}
                disabled={!imageUrlInput.trim() || galleryImages.length >= 8}
                className="px-3.5 py-2 rounded-lg bg-[#16233B] hover:bg-[#1E2E48] border border-[#2B436B] text-white font-semibold text-[11px] shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Add Link
              </button>
            </div>

            {galleryImages.length === 0 ? (
              <label className="flex flex-col items-center justify-center p-6 rounded-xl border-2 border-dashed border-[#2B436B] bg-[#080E1A] hover:border-[#E5890A] transition-colors cursor-pointer text-center">
                <Upload className="w-6 h-6 text-[#E5890A] mb-2" />
                <span className="text-slate-200 font-semibold">Click to upload one or multiple photos of this product</span>
                <span className="text-[11px] text-slate-400 mt-1">PNG, JPG or WEBP up to 5MB each (up to 8 photos)</span>
                <input
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleUploadPhotos}
                  disabled={uploadingImage}
                  className="hidden"
                />
              </label>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {galleryImages.map((img, idx) => (
                  <div
                    key={`${idx}-${img.slice(0, 24)}`}
                    className={`relative rounded-xl overflow-hidden border bg-[#080E1A] p-1.5 ${
                      idx === 0 ? 'border-[#E5890A]' : 'border-[#233554]'
                    }`}
                  >
                    <img src={img} alt={`Product ${idx + 1}`} className="w-full aspect-square object-cover rounded-lg bg-[#050A14]" />
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(idx)}
                      title="Remove picture"
                      className="absolute top-2 right-2 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center text-[10px] font-bold shadow cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                    {idx === 0 ? (
                      <span className="block mt-1 text-center text-[10px] font-bold text-[#E5890A]">
                        Main Photo
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleMakeMainPhoto(idx)}
                        className="w-full mt-1 text-center text-[10px] font-medium text-slate-300 hover:text-[#E5890A] cursor-pointer"
                      >
                        Set as Main
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="isFeatured"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="rounded text-[#E5890A]"
            />
            <label htmlFor="isFeatured" className="text-slate-300 cursor-pointer">
              Feature on Homepage Marketing Showcase
            </label>
          </div>

          <div className="pt-3 border-t border-[#1E2E48] flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#16233B] text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploadingImage}
              className="px-5 py-2 rounded-xl bg-[#E5890A] hover:bg-[#F59E0B] text-slate-950 font-bold disabled:opacity-50"
            >
              {submitting ? 'Uploading...' : 'Save Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------
// SUB-COMPONENT: ADJUST STOCK MODAL
// ----------------------------------------------------------------------
const AdjustStockModal: React.FC<{
  product: Product;
  onClose: () => void;
  onAdjusted: () => void;
}> = ({ product, onClose, onAdjusted }) => {
  const { authToken } = useApp();
  const [delta, setDelta] = useState('1');
  const [type, setType] = useState<'purchase_received' | 'damage_writeoff' | 'expired_writeoff' | 'manual_adjustment'>('manual_adjustment');
  const [reason, setReason] = useState('Monthly physical inventory count audit');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const numDelta = Number(delta);
  const newStock = product.stock_quantity + (type.includes('writeoff') ? -Math.abs(numDelta) : numDelta);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      setError('Administrator authentication is required.');
      return;
    }
    setError('');
    setSubmitting(true);

    const actualDelta = type.includes('writeoff') ? -Math.abs(numDelta) : numDelta;

    const adjustCloudStock = async () => {
      const updatedStock = Math.max(0, product.stock_quantity + actualDelta);
      const updatedProd = {
        ...product,
        stock_quantity: updatedStock,
        updated_at: new Date().toISOString()
      };
      await saveProductToFirestore(updatedProd);
      syncProductToBrowserSupabase(updatedProd).catch(() => {});
      await saveAuditLogToFirestore({
        id: `log-${Date.now()}`,
        user_name: 'Admin',
        action: 'INVENTORY_ADJUSTED',
        entity_type: 'products',
        entity_id: product.id,
        details: `Adjusted ${product.name} stock by ${actualDelta} (${reason}) -> ${updatedStock}`,
        created_at: new Date().toISOString()
      });
    };

    try {
      const isCloud = authToken.startsWith('cloud-session-') || authToken.startsWith('cloud-staff-');
      if (isCloud) {
        await adjustCloudStock();
        onAdjusted();
        return;
      }

      const res = await fetch('/api/inventory/adjust', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          product_id: product.id,
          quantity_delta: actualDelta,
          movement_type: type,
          reason,
          notes
        })
      });

      if (res.status === 404) {
        await adjustCloudStock();
        onAdjusted();
        return;
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      await adjustCloudStock();
      onAdjusted();
    } catch (err: any) {
      if (err?.message?.includes('Failed to fetch') || err?.message?.includes('Unexpected token')) {
        await adjustCloudStock();
        onAdjusted();
      } else {
        setError(err.message || 'Adjustment failed');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="relative w-full max-w-md bg-[#0D1524] border border-[#233554] rounded-2xl p-6 text-white space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
          <h3 className="font-bold text-sm">Audited Inventory Adjustment</h3>
          <button onClick={onClose}><X className="w-5 h-5 text-slate-400 hover:text-white" /></button>
        </div>

        <div className="p-3 rounded-xl bg-[#080E1A] border border-[#19273D] text-xs space-y-1">
          <div className="font-semibold text-white">{product.name}</div>
          <div className="text-slate-400 font-mono">Current Recorded Stock: <strong className="text-emerald-400">{product.stock_quantity} units</strong></div>
        </div>

        {error && <div className="p-2.5 rounded-lg bg-rose-950/80 border border-rose-800 text-rose-200 text-xs">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block text-slate-300 font-medium mb-1">Adjustment Type *</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as any)}
              className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white"
            >
              <option value="manual_adjustment">Physical Audit Correction (+ / -)</option>
              <option value="damage_writeoff">Damaged Goods Deduction (-)</option>
              <option value="expired_writeoff">Expired / Obsolescence Write-off (-)</option>
              <option value="purchase_received">Emergency Supplier Restock (+)</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-300 font-medium mb-1">Quantity *</label>
            <input
              type="number"
              required
              value={delta}
              onChange={(e) => setDelta(e.target.value)}
              className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white font-mono font-bold text-sm"
            />
            <div className="text-[11px] text-slate-400 mt-1">
              Resulting Stock Level: <strong className={newStock < 0 ? 'text-rose-400' : 'text-[#E5890A]'}>{newStock} units</strong>
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-medium mb-1">Reason for Audit Log *</label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. End of month shelf audit / damaged in transit"
              className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-medium mb-1">Additional Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Inspector remarks..."
              className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white"
            />
          </div>

          <div className="pt-3 border-t border-[#1E2E48] flex justify-end gap-3">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-[#16233B] text-slate-300">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || newStock < 0}
              className="px-5 py-2 rounded-xl bg-[#E5890A] hover:bg-[#F59E0B] text-slate-950 font-bold disabled:opacity-50"
            >
              {submitting ? 'Updating...' : 'Commit Adjustment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------
// SUB-COMPONENT: CREATE PURCHASE ORDER
// ----------------------------------------------------------------------
const CreatePOModal: React.FC<{
  suppliers: Supplier[];
  products: Product[];
  onClose: () => void;
  onCreated: () => void;
}> = ({ suppliers, products, onClose, onCreated }) => {
  const { authToken } = useApp();
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || '');
  const [selectedProdId, setSelectedProdId] = useState(products[0]?.id || '');
  const [qty, setQty] = useState('10');
  const [cost, setCost] = useState(String(products[0]?.purchase_cost || '100000'));
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/purchases', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          supplier_id: supplierId,
          notes,
          items: [
            {
              product_id: selectedProdId,
              quantity: Number(qty),
              unit_cost: Number(cost)
            }
          ]
        })
      });
      if (res.ok) onCreated();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="relative w-full max-w-md bg-[#0D1524] border border-[#233554] rounded-2xl p-6 text-white space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
          <h3 className="font-bold text-sm">Create Supplier Purchase Order</h3>
          <button onClick={onClose}><X className="w-5 h-5 text-slate-400 hover:text-white" /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block text-slate-300 mb-1">Select Supplier *</label>
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white"
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-300 mb-1">Product to Order *</label>
            <select
              value={selectedProdId}
              onChange={(e) => {
                setSelectedProdId(e.target.value);
                const p = products.find((x) => x.id === e.target.value);
                if (p) setCost(String(p.purchase_cost));
              }}
              className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-300 mb-1">Quantity *</label>
              <input
                type="number"
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Unit Cost (RWF) *</label>
              <input
                type="number"
                required
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 mb-1">Notes / Terms</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Delivery schedule..."
              className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white"
            />
          </div>

          <div className="pt-3 border-t border-[#1E2E48] flex justify-end gap-3">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-[#16233B]">Cancel</button>
            <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl bg-[#E5890A] text-slate-950 font-bold">
              {submitting ? 'Generating...' : 'Issue PO'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------
// SUB-COMPONENT: ADD SUPPLIER MODAL
// ----------------------------------------------------------------------
const AddSupplierModal: React.FC<{
  onClose: () => void;
  onAdded: () => void;
}> = ({ onClose, onAdded }) => {
  const { authToken } = useApp();
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    const res = await fetch('/api/suppliers', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ name, contact_person: contact, phone, email, address })
    });
    if (res.ok) onAdded();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="relative w-full max-w-md bg-[#0D1524] border border-[#233554] rounded-2xl p-6 text-white space-y-4 text-xs">
        <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
          <h3 className="font-bold text-sm">Register Hardware Supplier</h3>
          <button onClick={onClose}><X className="w-5 h-5 text-slate-400 hover:text-white" /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-slate-300 mb-1">Company / Supplier Name *</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white" />
          </div>
          <div>
            <label className="block text-slate-300 mb-1">Contact Person</label>
            <input type="text" value={contact} onChange={(e) => setContact(e.target.value)} className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Phone *</label>
              <input type="text" required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white" />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white" />
            </div>
          </div>
          <div>
            <label className="block text-slate-300 mb-1">Address / Warehouse Location</label>
            <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="e.g. Gikondo Industrial Zone" className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white" />
          </div>
          <div className="pt-3 border-t border-[#1E2E48] flex justify-end gap-3">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-[#16233B]">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#E5890A] text-slate-950 font-bold">Register</button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------
// SUB-COMPONENT: RECORD SUPPLIER PAYMENT
// ----------------------------------------------------------------------
const PaySupplierModal: React.FC<{
  supplier: Supplier;
  onClose: () => void;
  onPaid: () => void;
}> = ({ supplier, onClose, onPaid }) => {
  const { authToken } = useApp();
  const [amount, setAmount] = useState(String(supplier.balance_owed));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    const res = await fetch(`/api/suppliers/${supplier.id}/pay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ amount: Number(amount) })
    });
    if (res.ok) onPaid();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="relative w-full max-w-sm bg-[#0D1524] border border-[#233554] rounded-2xl p-6 text-white space-y-4 text-xs">
        <h3 className="font-bold text-sm">Record Payment to {supplier.name}</h3>
        <p className="text-slate-400">Current Balance Owed: <strong className="text-rose-400 font-mono">{formatRWF(supplier.balance_owed)}</strong></p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-slate-300 mb-1">Payment Amount (RWF) *</label>
            <input type="number" required value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white font-mono font-bold" />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-[#16233B]">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold">Confirm Payment</button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------
// SUB-COMPONENT: PRINTABLE BARCODE LABEL MODAL
// ----------------------------------------------------------------------
const BarcodeLabelModal: React.FC<{
  product: Product;
  onClose: () => void;
}> = ({ product, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="relative w-full max-w-sm bg-white text-black p-6 rounded-2xl space-y-4 text-center">
        <div className="flex justify-between items-center no-print">
          <span className="text-xs font-bold text-slate-500">Official Shelf Barcode</span>
          <button onClick={onClose}><X className="w-5 h-5 text-slate-500" /></button>
        </div>

        <div className="border-2 border-dashed border-slate-300 p-6 rounded-xl space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-700">ATLAS STORE RWANDA</div>
          <div className="font-bold text-sm line-clamp-1">{product.name}</div>
          <div className="font-mono text-xs text-slate-600">SKU: {product.sku}</div>

          {/* SVG Barcode Representation */}
          <div className="py-2 flex justify-center">
            <div className="flex items-center gap-0.5 h-12 bg-black px-4 py-2 rounded">
              {[1, 2, 1, 3, 1, 2, 4, 1, 3, 2, 1, 3, 1, 2, 1, 4, 2].map((w, i) => (
                <div key={i} className="bg-white h-full" style={{ width: `${w * 2}px` }} />
              ))}
            </div>
          </div>
          <div className="font-mono text-xs tracking-widest">{product.barcode || product.sku}</div>
          <div className="text-base font-extrabold font-mono pt-1">{formatRWF(product.selling_price)}</div>
        </div>

        <div className="no-print pt-2 flex gap-2">
          <button onClick={() => window.print()} className="flex-1 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold">
            Print Label
          </button>
          <button onClick={onClose} className="px-4 py-2 border rounded-lg text-xs">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
