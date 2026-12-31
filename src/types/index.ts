export type Role = 'admin' | 'manager' | 'salesperson' | 'stockkeeper' | 'wholesaler' | 'customer';

export interface User {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: Role;
  phone?: string;
  isActive?: boolean;
  store_id?: string;
  createdAt?: string;
  created_at?: string;
}

export interface WholesaleStore {
  id: string;
  store_name: string;
  owner_name: string;
  phone: string;
  email: string;
  tin_number?: string;
  district: string;
  address: string;
  store_type: 'importer' | 'distributor' | 'factory_rep' | 'retail_chain';
  description?: string;
  is_verified: number;
  product_count?: number;
  created_at: string;
}

export interface CartNotification {
  id: string;
  product_id: string;
  product_name: string;
  product_sku: string;
  product_price: number;
  quantity: number;
  customer_session: string;
  created_at: string;
  is_read: number;
  customer_name?: string;
  customer_phone?: string;
  items_summary?: string;
  item_count?: number;
  total_amount?: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  parent_id?: string;
  product_count?: number;
  created_at?: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  barcode?: string;
  category_id: string;
  category_name?: string;
  store_id?: string;
  store_name?: string;
  brand: string;
  description: string;
  purchase_cost: number;
  selling_price: number;
  stock_quantity: number;
  min_stock_level: number;
  is_featured: number;
  is_active: number;
  image_url: string;
  gallery_images?: string[];
  weight_kg?: number;
  delivery_category?: DeliveryCategoryMode;
  delivery_vehicle_override?: string | null;
  created_at: string;
  updated_at: string;
}

export type DeliveryCategoryKey = 'light' | 'medium' | 'heavy' | 'very_heavy';
export type DeliveryCategoryMode = 'auto' | DeliveryCategoryKey;
export type DeliveryMethod = 'pickup' | 'delivery';
export type DeliveryFeeStatus = 'free_pickup' | 'free_delivery' | 'no_fee' | 'calculated' | 'to_confirm';

export interface ShipmentPlanItem {
  shipmentIndex: number;
  vehicle: string;
  category: DeliveryCategoryKey;
  totalWeightKg: number;
  items: Array<{
    product_id: string;
    product_name: string;
    quantity: number;
    weight_kg: number;
    category: DeliveryCategoryKey;
  }>;
  note: string;
}

export interface DeliveryCalculationResult {
  deliveryMethod: DeliveryMethod;
  deliveryFeeStatus: DeliveryFeeStatus;
  freeDeliveryApplied?: boolean;
  locationProvided?: boolean;
  isOutsideKigali: boolean;
  outsideKigaliReason?: string;
  district: string;
  sector: string;
  baseFee: number;
  weightFee: number;
  totalDeliveryFee: number;
  totalWeightKg: number;
  category: DeliveryCategoryKey;
  assignedVehicle: string;
  deliveryMessage: string;
  requiresDateBooking: boolean;
  showDateCalendar: boolean;
  isSameDay: boolean;
  shipments: ShipmentPlanItem[];
  splitRequired: boolean;
}

export interface DeliveryTierRule {
  maxWeightKg?: number;
  additionalFee: number;
  vehicle: string;
  message: string;
}

export interface CheckoutDeliveryConfig {
  freeDeliveryEnabled?: boolean;
  chargeDeliveryFees?: boolean;
  pickupAddress?: string;
  pickupInstructions?: string;
  baseFees: {
    Nyarugenge: number;
    Gasabo: number;
    Kicukiro: number;
    [district: string]: number;
  };
  tiers: {
    light: DeliveryTierRule & { maxWeightKg: number };
    medium: DeliveryTierRule & { maxWeightKg: number };
    heavy: DeliveryTierRule & { maxWeightKg: number };
    very_heavy: DeliveryTierRule;
  };
  locations: {
    Nyarugenge: string[];
    Gasabo: string[];
    Kicukiro: string[];
    'Outside Kigali': string[];
    [district: string]: string[];
  };
  codEnabled: boolean;
  manualMomoNumber: string;
  ussdPrefix: string;
  whatsappNumber: string;
  availableDates: string[];
  blockedDates: string[];
}

export interface InventoryMovement {
  id: string;
  product_id: string;
  product_name?: string;
  product_sku?: string;
  movement_type: 'purchase_received' | 'sale_deduction' | 'return_restock' | 'manual_adjustment' | 'damage_writeoff' | 'expired_writeoff';
  quantity_delta: number;
  previous_quantity: number;
  new_quantity: number;
  unit_cost?: number;
  reference_id?: string;
  reason?: string;
  notes?: string;
  user_id?: string;
  user_name?: string;
  created_at: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  product_sku: string;
  quantity: number;
  unit_price: number;
  unit_cost: number;
  total_price: number;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id?: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  delivery_address: string;
  district: string;
  sector?: string;
  cell?: string;
  village?: string;
  delivery_lat?: number;
  delivery_lng?: number;
  latitude?: number | null;
  longitude?: number | null;
  maps_link?: string | null;
  street?: string;
  landmark?: string;
  address?: string;
  city?: string;
  full_name?: string;
  phone?: string;
  distance_km?: number;
  order_type: 'in_store' | 'online_delivery';
  delivery_method?: DeliveryMethod;
  delivery_fee_status?: DeliveryFeeStatus;
  payment_method: 'cash' | 'momo' | 'airtel' | 'bank_transfer' | 'card';
  payment_mode?: 'gateway' | 'manual' | 'cod' | 'whatsapp_quote' | string;
  payment_phone?: string | null;
  transaction_id?: string | null;
  payment_message?: string | null;
  payment_screenshot_url?: string | null;
  payment_reference?: string | null;
  payment_status: 'pending' | 'partial' | 'paid' | 'refunded';
  order_status: 'pending' | 'processing' | 'completed' | 'cancelled' | 'returned';
  status?: string;
  delivery_status?: string;
  subtotal: number;
  discount_amount: number;
  delivery_fee: number;
  heavy_fee?: number;
  tax_amount: number;
  total_amount: number;
  amount_paid: number;
  delivery_vehicle?: string;
  delivery_date?: string | null;
  shipment_plan?: ShipmentPlanItem[];
  idempotency_key?: string | null;
  notes?: string;
  tracking_stage?: 'order_placed' | 'pending' | 'confirmed' | 'preparing' | 'out_for_delivery' | 'delivered' | 'cancelled';
  tracking_notes?: string;
  tracking_updated_at?: string;
  created_by?: string;
  checkout_date?: string;
  created_at: string;
  items?: OrderItem[];
}

export interface OrderNotification {
  id: string;
  order_id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  delivery_address?: string;
  district?: string;
  product_summary: string;
  total_amount: number;
  payment_method: string;
  order_status: string;
  created_at: string;
  is_read: number;
}

export interface Supplier {
  id: string;
  name: string;
  contact_person: string;
  phone: string;
  email: string;
  address: string;
  balance_owed: number;
  notes?: string;
  created_at: string;
}

export interface PurchaseOrderItem {
  id: string;
  purchase_order_id: string;
  product_id: string;
  product_name?: string;
  product_sku?: string;
  quantity: number;
  unit_cost: number;
  total_cost: number;
  quantity_received: number;
}

export interface PurchaseOrder {
  id: string;
  po_number: string;
  supplier_id: string;
  supplier_name?: string;
  supplier_phone?: string;
  supplier_email?: string;
  status: 'draft' | 'ordered' | 'received' | 'cancelled';
  total_amount: number;
  amount_paid: number;
  payment_status: 'unpaid' | 'partial' | 'paid';
  notes?: string;
  created_by: string;
  created_at: string;
  received_at?: string;
  items?: PurchaseOrderItem[];
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  district?: string;
  total_spent: number;
  order_count: number;
  loyalty_points: number;
  notes?: string;
  created_at: string;
}

export interface Promotion {
  id: string;
  title: string;
  subtitle?: string;
  promo_code?: string;
  discount_percent: number;
  badge_text?: string;
  banner_image?: string;
  is_active: number;
  start_date?: string;
  end_date?: string;
  created_at: string;
}

export interface Inquiry {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  status: 'new' | 'in_progress' | 'resolved';
  notes?: string;
  created_at: string;
}

export interface BusinessSettings {
  business_name?: string;
  owner_name?: string;
  tagline?: string;
  phone?: string;
  secondary_phone?: string;
  whatsapp?: string;
  email?: string;
  secondary_email?: string;
  instagram?: string;
  x_handle?: string;
  address?: string;
  opening_hours?: string;
  currency?: string;
  tax_rate_percent?: string;
  delivery_fee_kigali?: string;
  delivery_fee_upcountry?: string;
  delivery_per_km_rate?: string;
  delivery_free_radius_km?: string;
  delivery_zone_fees_json?: string;
  logo_text?: string;
  logo_subtext?: string;
  logo_url?: string;
  tin_number?: string;
  momo_merchant_code?: string;
  momo_number?: string;
  momo_name?: string;
  airtel_number?: string;
  airtel_name?: string;
  callhelp?: string;
  bank_account_info?: string;
  allow_negative_stock?: string;
  low_stock_threshold_default?: string;
  about_mission?: string;
  about_founded?: string;
  showroom_image_url?: string;
  footer_description?: string;
  theme_preset?: string;
  show_announcement?: string;
  announcement_text?: string;
  catalog_badge?: string;
  catalog_title?: string;
  catalog_subtitle?: string;
  show_deals_section?: string;
  deals_badge?: string;
  deals_title?: string;
  deals_right_badge?: string;
  show_features_banner?: string;
  feature_1_title?: string;
  feature_1_sub?: string;
  feature_2_title?: string;
  feature_2_sub?: string;
  feature_3_title?: string;
  feature_3_sub?: string;
  feature_4_title?: string;
  feature_4_sub?: string;
  admin_emails?: string;
  cod_enabled?: string;
  checkout_delivery_config_json?: string;
  checkout_locations_json?: string;
  ussd_prefix?: string;
  available_delivery_dates_json?: string;
  blocked_delivery_dates_json?: string;
  [key: string]: string | undefined;
}

export interface OverviewStats {
  revenue: number;
  gross_profit: number;
  total_orders: number;
  pending_orders: number;
  total_products: number;
  total_units: number;
  inventory_asset_value: number;
  inventory_retail_value: number;
  low_stock_count: number;
  total_supplier_owed: number;
  recent_sales: Order[];
  low_stock_products: Product[];
}

export interface AuditLog {
  id: string;
  user_id?: string;
  user_name?: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  details?: string;
  created_at: string;
}
