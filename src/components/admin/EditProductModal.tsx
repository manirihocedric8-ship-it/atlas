import React, { useState, useEffect } from 'react';
import { X, Save, Upload, Image as ImageIcon, Sparkles, Link2 } from 'lucide-react';
import { Product, Category } from '../../types/index.ts';
import { useApp } from '../../context/AppContext.tsx';
import { fetchProductGalleryById } from '../../services/supabaseData.ts';

interface EditProductModalProps {
  product: Product;
  categories: Category[];
  onClose: () => void;
  onUpdated: (updated?: Product) => void;
}

export const EditProductModal: React.FC<EditProductModalProps> = ({
  product,
  categories,
  onClose,
  onUpdated
}) => {
  const { updateProduct, uploadImage } = useApp();

  const [name, setName] = useState(product.name);
  const [sku, setSku] = useState(product.sku);
  const [barcode, setBarcode] = useState(product.barcode || '');
  const brand = product.brand || 'Atlas';
  const [categoryId, setCategoryId] = useState(product.category_id);
  const [purchaseCost, setPurchaseCost] = useState(String(product.purchase_cost));
  const [sellingPrice, setSellingPrice] = useState(String(product.selling_price));
  const [stockQuantity, setStockQuantity] = useState(String(product.stock_quantity));
  const [minStockLevel, setMinStockLevel] = useState(String(product.min_stock_level));
  const [description, setDescription] = useState(product.description || '');
  const [galleryImages, setGalleryImages] = useState<string[]>(() => {
    const combined = [product.image_url, ...(product.gallery_images || [])].filter(Boolean);
    return Array.from(new Set(combined));
  });
  const [isFeatured, setIsFeatured] = useState(product.is_featured === 1);
  const [isActive, setIsActive] = useState(product.is_active === 1);
  const [weightKg, setWeightKg] = useState(String(product.weight_kg ?? 1));
  const [deliveryCategory, setDeliveryCategory] = useState<'auto' | 'light' | 'medium' | 'heavy' | 'very_heavy'>(
    product.delivery_category || 'auto'
  );
  const [vehicleOverride, setVehicleOverride] = useState(product.delivery_vehicle_override || '');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!product.id || (product.gallery_images && product.gallery_images.length > 0)) return;
    let cancelled = false;
    fetchProductGalleryById(product.id)
      .then((urls) => {
        if (!cancelled && urls.length > 0) {
          setGalleryImages((prev) => Array.from(new Set([...prev, ...urls])).slice(0, 8));
        }
      })
      .catch(() => {
        // Keep current gallery list if lazy fetch fails
      });
    return () => {
      cancelled = true;
    };
  }, [product.id]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
    setUploading(true);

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
          setError(res.error || 'Image upload failed');
        }
      }
      if (uploadedUrls.length > 0) {
        setGalleryImages((prev) => [...prev, ...uploadedUrls].slice(0, 8));
      }
    } finally {
      setUploading(false);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !sku.trim()) {
      setError('Product name and SKU are required.');
      return;
    }
    if (galleryImages.length === 0) {
      setError('Please upload at least one product picture.');
      return;
    }
    setSaving(true);
    const selectedCategoryObj = categories.find((c) => c.id === categoryId);
    const res = await updateProduct(product.id, {
      name: name.trim(),
      sku: sku.trim().toUpperCase(),
      barcode: barcode.trim() || undefined,
      brand: brand.trim(),
      category_id: categoryId,
      category_name: selectedCategoryObj?.name || product.category_name,
      purchase_cost: Number(purchaseCost) || 0,
      selling_price: Number(sellingPrice) || 0,
      stock_quantity: Number(stockQuantity) || 0,
      min_stock_level: Number(minStockLevel) || 3,
      description: description.trim(),
      image_url: galleryImages[0],
      gallery_images: galleryImages,
      is_featured: isFeatured ? 1 : 0,
      is_active: isActive ? 1 : 0,
      weight_kg: Math.max(0.1, Number(weightKg) || 1),
      delivery_category: deliveryCategory,
      delivery_vehicle_override: vehicleOverride.trim() || null,
      created_at: product.created_at
    });
    setSaving(false);

    if (!res.success) {
      setError(res.error || 'Failed to update product');
      return;
    }
    onUpdated(res.product);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-[#0D1524] border border-[#233554] rounded-2xl shadow-2xl p-4 sm:p-6 text-white space-y-4 my-4 sm:my-8">
        <div className="flex items-center justify-between pb-3 border-b border-[#1E2E48]">
          <div>
            <h3 className="font-bold text-base">Edit Product Details</h3>
            <p className="text-[11px] text-slate-400 font-mono">ID: {product.id}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-950/80 border border-rose-800 text-rose-200 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block text-slate-300 font-medium mb-1">Product Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-slate-300 font-medium mb-1">SKU *</label>
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Barcode</label>
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Category *</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Cost Price (RWF)</label>
              <input
                type="number"
                value={purchaseCost}
                onChange={(e) => setPurchaseCost(e.target.value)}
                className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Selling Price (RWF) *</label>
              <input
                type="number"
                required
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-[#E5890A] font-mono font-bold"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Stock Units</label>
              <input
                type="number"
                value={stockQuantity}
                onChange={(e) => setStockQuantity(e.target.value)}
                className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Min Stock Alert</label>
              <input
                type="number"
                value={minStockLevel}
                onChange={(e) => setMinStockLevel(e.target.value)}
                className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-[#080E1A] border border-[#1E2E48]">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Weight (kg)</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full px-3 py-2 bg-[#0D1524] border border-[#233554] rounded-lg text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Delivery Category</label>
              <select
                value={deliveryCategory}
                onChange={(e) => setDeliveryCategory(e.target.value as any)}
                className="w-full px-3 py-2 bg-[#0D1524] border border-[#233554] rounded-lg text-white"
              >
                <option value="auto">Auto (By Weight)</option>
                <option value="light">Light (0–5 kg)</option>
                <option value="medium">Medium (&gt;5–20 kg)</option>
                <option value="heavy">Heavy (&gt;20–100 kg)</option>
                <option value="very_heavy">Very Heavy (&gt;100 kg)</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Vehicle Override</label>
              <select
                value={vehicleOverride}
                onChange={(e) => setVehicleOverride(e.target.value)}
                className="w-full px-3 py-2 bg-[#0D1524] border border-[#233554] rounded-lg text-white"
              >
                <option value="">Auto by Category</option>
                <option value="Motorcycle">Motorcycle</option>
                <option value="Pickup Three-Wheeler + 2 Helpers">Pickup Three-Wheeler + 2 Helpers</option>
                <option value="2x Pickup Three-Wheeler + 3 Helpers">2x Pickup Three-Wheeler + 3 Helpers</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-medium mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white"
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-slate-300 font-medium flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-[#E5890A]" />
                <span>Product Pictures * ({galleryImages.length}/8)</span>
              </label>
              <label className="px-3 py-1.5 rounded-lg bg-[#16233B] hover:bg-[#1E2E48] border border-[#2B436B] text-white font-semibold text-[11px] flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#E5890A]" />
                <span>{uploading ? 'Uploading...' : galleryImages.length > 0 ? '+ Add More Pictures' : 'Upload Pictures'}</span>
                <input
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleImageUpload}
                  disabled={uploading || galleryImages.length >= 8}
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
              <label className="flex flex-col items-center justify-center p-5 rounded-xl border-2 border-dashed border-[#2B436B] bg-[#080E1A] hover:border-[#E5890A] transition-colors cursor-pointer text-center">
                <Upload className="w-5 h-5 text-[#E5890A] mb-1.5" />
                <span className="text-slate-200 font-semibold">Click to upload one or multiple photos</span>
                <input
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleImageUpload}
                  disabled={uploading}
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
                    <img
                      src={img}
                      alt={`Product ${idx + 1}`}
                      className="w-full aspect-square object-cover rounded-lg bg-[#050A14]"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(idx)}
                      title="Remove picture"
                      className="absolute top-2 right-2 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow cursor-pointer"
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

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <label className="flex items-center gap-2 cursor-pointer text-slate-200">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="rounded text-[#E5890A]"
              />
              <Sparkles className="w-3.5 h-3.5 text-[#E5890A]" />
              <span>Featured in Top Deals</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer text-slate-200">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="rounded text-emerald-500"
              />
              <span>Visible on Public Storefront</span>
            </label>
          </div>

          <div className="pt-3 border-t border-[#1E2E48] flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#16233B] text-slate-300 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#E5890A] hover:bg-[#F59E0B] text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
