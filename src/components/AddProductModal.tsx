import React, { useState } from 'react';
import { X, Plus, Package, Image as ImageIcon, Sparkles, CheckCircle2, FolderPlus, Upload, Lock, Link2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { resolveAssetUrl } from '../utils/assetUrl.ts';
import { saveProductToSupabase, saveAuditLogToSupabase } from '../services/supabaseData.ts';

interface AddProductModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AddProductModal: React.FC<AddProductModalProps> = ({ isOpen, onClose }) => {
  const {
    categories,
    wholesaleStores,
    currentUser,
    authToken,
    refreshData,
    addCategory,
    uploadImage,
    setIsStaffModalOpen
  } = useApp();

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [brand, setBrand] = useState('Atlas Hardware');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'cat-kitchen');
  const [storeId, setStoreId] = useState<string>(currentUser?.store_id || wholesaleStores[0]?.id || '');
  const [purchaseCost, setPurchaseCost] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [initialStock, setInitialStock] = useState('10');
  const [minStockLevel, setMinStockLevel] = useState('3');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('/assets/images/prod_electric_cooker_1792663327882.jpg');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [weightKg, setWeightKg] = useState('1');
  const [deliveryCategory, setDeliveryCategory] = useState<'auto' | 'light' | 'medium' | 'heavy' | 'very_heavy'>('auto');
  const [vehicleOverride, setVehicleOverride] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [showInlineCategory, setShowInlineCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Image must be 5MB or smaller.');
      return;
    }
    setErrorMsg('');
    setUploadingImage(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        setUploadingImage(false);
        return;
      }
      const res = await uploadImage(dataUrl, 'products');
      setUploadingImage(false);
      if (res.success && res.url) {
        setImageUrl(res.url);
      } else {
        setErrorMsg(res.error || 'Failed to upload product image');
      }
    };
    reader.onerror = () => {
      setUploadingImage(false);
      setErrorMsg('Failed to read image file');
    };
    reader.readAsDataURL(file);
  };

  const handleQuickAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    setErrorMsg('');
    setAddingCategory(true);
    const res = await addCategory({ name: newCategoryName.trim() });
    setAddingCategory(false);
    if (res.success && res.category) {
      setCategoryId(res.category.id);
      setNewCategoryName('');
      setShowInlineCategory(false);
    } else {
      setErrorMsg(res.error || 'Failed to add category');
    }
  };

  const sampleImages = [
    { label: 'Electric Cooker', url: '/assets/images/prod_electric_cooker_1792663327882.jpg' },
    { label: 'Gas Cylinder', url: '/assets/images/prod_gas_cylinder_1792663326617.jpg' },
    { label: 'Espresso Machine', url: '/assets/images/prod_espresso_machine_1792663328711.jpg' },
    { label: 'Heavy Blender', url: '/assets/images/prod_heavy_blender_1792663343470.jpg' },
    { label: 'Digital Balance', url: '/assets/images/prod_digital_balance_1792663343618.jpg' },
    { label: 'Steam Iron', url: '/assets/images/prod_steam_iron_1792663361824.jpg' },
    { label: 'Carwash Spray Gun', url: '/assets/images/prod_carwash_gun_1792663362618.jpg' },
    { label: 'Refrigeration', url: '/assets/images/prod_double_door_fridge_1792663342712.jpg' },
    { label: 'Ironing Table', url: '/assets/images/prod_iron_table_1793085091239.jpg' },
    { label: 'Armchairs', url: '/assets/images/prod_plastic_chairs_1793085069918.jpg' },
    { label: 'TV Stand', url: '/assets/images/prod_tv_stand_1793085007414.jpg' },
    { label: 'Extension Surge', url: '/assets/images/prod_extension_cable_1793085018608.jpg' },
    { label: 'Security Camera', url: '/assets/images/prod_cctv_camera_1793085030526.jpg' },
    { label: 'Party Speaker', url: '/assets/images/prod_party_speaker_1793085054051.jpg' }
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!authToken) {
      setErrorMsg('Please sign in with your Admin Gmail first before publishing a product.');
      return;
    }
    if (!name.trim()) {
      setErrorMsg('Product name is required');
      return;
    }
    if (!sku.trim()) {
      setErrorMsg('SKU code is required (e.g. ATL-APP-101)');
      return;
    }
    if (!sellingPrice || Number(sellingPrice) <= 0) {
      setErrorMsg('Please enter a valid selling price in RWF');
      return;
    }

    try {
      setSubmitting(true);
      const prodPayload = {
        name: name.trim(),
        sku: sku.trim().toUpperCase(),
        barcode: barcode.trim() || undefined,
        brand: brand.trim(),
        category_id: categoryId,
        store_id: storeId || undefined,
        purchase_cost: Number(purchaseCost) || Math.round(Number(sellingPrice) * 0.75),
        selling_price: Number(sellingPrice),
        initial_stock: Number(initialStock) || 0,
        min_stock_level: Number(minStockLevel) || 3,
        description: description.trim() || `${name.trim()} - genuine quality equipment with warranty and immediate Kigali dispatch.`,
        image_url: imageUrl,
        is_featured: isFeatured ? 1 : 0,
        weight_kg: Math.max(0.1, Number(weightKg) || 1),
        delivery_category: deliveryCategory,
        delivery_vehicle_override: vehicleOverride.trim() || null
      };

      const now = new Date().toISOString();
      const catObj = categories.find((c) => c.id === categoryId);
      const saved = await saveProductToSupabase({
        id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: prodPayload.name,
        sku: prodPayload.sku,
        barcode: prodPayload.barcode,
        brand: prodPayload.brand,
        category_id: categoryId,
        category_name: catObj?.name || 'Appliances',
        store_id: prodPayload.store_id,
        purchase_cost: prodPayload.purchase_cost,
        selling_price: prodPayload.selling_price,
        stock_quantity: prodPayload.initial_stock,
        min_stock_level: prodPayload.min_stock_level,
        description: prodPayload.description,
        image_url: prodPayload.image_url,
        gallery_images: prodPayload.image_url ? [prodPayload.image_url] : [],
        is_featured: prodPayload.is_featured,
        is_active: 1,
        weight_kg: prodPayload.weight_kg,
        delivery_category: prodPayload.delivery_category,
        delivery_vehicle_override: prodPayload.delivery_vehicle_override,
        created_at: now,
        updated_at: now
      });

      saveAuditLogToSupabase({
        id: `aud-${Date.now()}`,
        user_id: currentUser?.id || 'admin',
        user_name: currentUser?.fullName || 'Admin',
        action: 'CREATE_PRODUCT',
        entity_type: 'products',
        entity_id: saved.id,
        details: `Added product: ${saved.name} (${saved.sku})`,
        created_at: now
      }).catch(() => {});

      await refreshData();
      setIsSuccess(true);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to register product');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-8">
        {/* Modal Header */}
        <div className="bg-slate-900 p-6 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-600/20 border border-orange-500/40 text-orange-400 flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold">Add New Product to Store Catalog</h2>
              <p className="text-xs text-slate-300">Add products directly as Administrator or Wholesale Partner</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isSuccess ? (
          <div className="p-8 text-center space-y-4">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto shadow-sm">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900">Product Added Successfully!</h3>
              <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
                <strong>{name}</strong> is now live on the homepage product catalog with instant Kigali delivery availability.
              </p>
            </div>

            <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={() => {
                  setIsSuccess(false);
                  setName('');
                  setSku('');
                  setBarcode('');
                  setSellingPrice('');
                  setDescription('');
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Add Another Product</span>
              </button>
              <button
                onClick={() => {
                  setIsSuccess(false);
                  onClose();
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors"
              >
                Close & View on Homepage
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
            {!authToken && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Admin Gmail sign-in is required to upload photos and publish products.</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsStaffModalOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-[#FF5000] text-white font-bold text-[11px] shrink-0 cursor-pointer"
                >
                  Gmail Sign In
                </button>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Product Name <span className="text-orange-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. MasterChef Double Induction Electric Cooker 2200W"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Brand <span className="text-orange-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g. MasterChef / SafeGas / Quantum"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  SKU Code <span className="text-orange-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="ATL-APP-099"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 font-mono uppercase"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-slate-700 font-bold">
                    Category <span className="text-orange-600">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowInlineCategory((v) => !v)}
                    className="text-[11px] font-bold text-[#FF5000] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <FolderPlus className="w-3 h-3" />
                    <span>{showInlineCategory ? 'Cancel' : '+ New Category'}</span>
                  </button>
                </div>

                {showInlineCategory ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="New category name..."
                      className="flex-1 min-w-0 px-2.5 py-2 rounded-xl border border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-500 text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={handleQuickAddCategory}
                      disabled={addingCategory || !newCategoryName.trim()}
                      className="px-2.5 py-2 rounded-xl bg-[#FF5000] hover:bg-[#E04700] text-white font-bold text-[11px] shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {addingCategory ? '...' : 'Add'}
                    </button>
                  </div>
                ) : (
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Wholesale Store / Source
                </label>
                <select
                  value={storeId}
                  onChange={(e) => setStoreId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                >
                  <option value="">Atlas Store Flagship Depot</option>
                  {wholesaleStores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.store_name} ({s.district})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Selling Price (RWF) <span className="text-orange-600">*</span>
                </label>
                <input
                  type="number"
                  required
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  placeholder="95000"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 font-mono font-bold text-orange-600"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Wholesale Cost (RWF)
                </label>
                <input
                  type="number"
                  value={purchaseCost}
                  onChange={(e) => setPurchaseCost(e.target.value)}
                  placeholder="68000"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 font-mono text-slate-600"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Initial Stock Units
                </label>
                <input
                  type="number"
                  value={initialStock}
                  onChange={(e) => setInitialStock(e.target.value)}
                  placeholder="15"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Min Stock Alert
                </label>
                <input
                  type="number"
                  value={minStockLevel}
                  onChange={(e) => setMinStockLevel(e.target.value)}
                  placeholder="3"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Product Weight (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Delivery Size Tier
                </label>
                <select
                  value={deliveryCategory}
                  onChange={(e) => setDeliveryCategory(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="auto">Auto (By Weight kg)</option>
                  <option value="light">Light (0–5 kg · Motorcycle)</option>
                  <option value="medium">Medium (&gt;5–20 kg · Motorcycle)</option>
                  <option value="heavy">Heavy (&gt;20–100 kg · Pickup 3-Wheeler)</option>
                  <option value="very_heavy">Very Heavy (&gt;100 kg · 2x Pickup)</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Vehicle Override (Optional)
                </label>
                <select
                  value={vehicleOverride}
                  onChange={(e) => setVehicleOverride(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="">Automatic Vehicle Assignment</option>
                  <option value="Motorcycle">Motorcycle (Light/Medium only)</option>
                  <option value="Pickup Three-Wheeler + 2 Helpers">Pickup Three-Wheeler + 2 Helpers</option>
                  <option value="2x Pickup Three-Wheeler + 3 Helpers">2x Pickup Three-Wheeler + 3 Helpers</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1">
                Description & Specifications
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Product technical details, warranty, wattage, capacity, and usage instructions..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            {/* Choose or Upload Image */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-slate-700 font-bold flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-orange-600" />
                  <span>Product Image (Upload Photo or Choose Preset)</span>
                </label>
                <label className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-orange-400" />
                  <span>{uploadingImage ? 'Uploading...' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleFileUpload}
                    disabled={uploadingImage}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                {sampleImages.map((img) => (
                  <button
                    type="button"
                    key={img.label}
                    onClick={() => setImageUrl(img.url)}
                    className={`p-1 rounded-xl border text-left transition-all ${
                      imageUrl === img.url
                        ? 'border-orange-500 ring-2 ring-orange-200 bg-orange-50/50'
                        : 'border-slate-200 hover:border-slate-300 bg-slate-50'
                    }`}
                  >
                    <img src={img.url} alt="" className="w-full aspect-square object-contain rounded-lg" />
                    <div className="text-[9px] text-center mt-1 text-slate-700 font-medium truncate">
                      {img.label}
                    </div>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <img src={resolveAssetUrl(imageUrl)} alt="Preview" className="w-10 h-10 rounded-lg object-cover border border-slate-200 bg-slate-50 shrink-0" />
                <div className="relative flex-1">
                  <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="Paste image link (https://...)"
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 font-mono text-[11px] text-slate-700"
                  />
                </div>
              </div>
            </div>

            {/* Feature checkbox */}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="isFeaturedProduct"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500"
              />
              <label htmlFor="isFeaturedProduct" className="text-slate-700 font-bold cursor-pointer flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-orange-600" />
                <span>Highlight in Homepage "Top Deals" showcase</span>
              </label>
            </div>

            {/* Action buttons */}
            <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold flex items-center gap-1.5 shadow-sm transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>{submitting ? 'Adding...' : 'Save & Publish Product'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
