import React, { useState } from 'react';
import { X, Save, Upload, Image as ImageIcon, Sparkles } from 'lucide-react';
import { Product, Category } from '../../types/index.ts';
import { useApp } from '../../context/AppContext.tsx';

interface EditProductModalProps {
  product: Product;
  categories: Category[];
  onClose: () => void;
  onUpdated: () => void;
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
  const [brand, setBrand] = useState(product.brand || 'Atlas');
  const [categoryId, setCategoryId] = useState(product.category_id);
  const [purchaseCost, setPurchaseCost] = useState(String(product.purchase_cost));
  const [sellingPrice, setSellingPrice] = useState(String(product.selling_price));
  const [stockQuantity, setStockQuantity] = useState(String(product.stock_quantity));
  const [minStockLevel, setMinStockLevel] = useState(String(product.min_stock_level));
  const [description, setDescription] = useState(product.description || '');
  const [imageUrl, setImageUrl] = useState(product.image_url);
  const [isFeatured, setIsFeatured] = useState(product.is_featured === 1);
  const [isActive, setIsActive] = useState(product.is_active === 1);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be 5MB or smaller.');
      return;
    }
    setError('');
    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        setUploading(false);
        return;
      }
      const res = await uploadImage(dataUrl, 'products');
      setUploading(false);
      if (res.success && res.url) {
        setImageUrl(res.url);
      } else {
        setError(res.error || 'Image upload failed');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !sku.trim()) {
      setError('Product name and SKU are required.');
      return;
    }
    setSaving(true);
    const res = await updateProduct(product.id, {
      name: name.trim(),
      sku: sku.trim().toUpperCase(),
      barcode: barcode.trim() || undefined,
      brand: brand.trim(),
      category_id: categoryId,
      purchase_cost: Number(purchaseCost) || 0,
      selling_price: Number(sellingPrice) || 0,
      stock_quantity: Number(stockQuantity) || 0,
      min_stock_level: Number(minStockLevel) || 3,
      description: description.trim(),
      image_url: imageUrl.trim(),
      is_featured: isFeatured ? 1 : 0,
      is_active: isActive ? 1 : 0
    });
    setSaving(false);

    if (!res.success) {
      setError(res.error || 'Failed to update product');
      return;
    }
    onUpdated();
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <div>
              <label className="block text-slate-300 font-medium mb-1">Brand</label>
              <input
                type="text"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white"
              />
            </div>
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

          <div>
            <label className="block text-slate-300 font-medium mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-slate-300 font-medium flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-[#E5890A]" />
                <span>Product Image</span>
              </label>
              <label className="px-3 py-1.5 rounded-lg bg-[#16233B] hover:bg-[#1E2E48] border border-[#2B436B] text-white font-semibold text-[11px] flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#E5890A]" />
                <span>{uploading ? 'Uploading...' : 'Upload New Photo'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleImageUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>
            <div className="flex items-center gap-3">
              <img
                src={imageUrl}
                alt=""
                className="w-12 h-12 rounded-lg object-cover bg-[#050A14] border border-[#233554] shrink-0"
              />
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="flex-1 px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-lg text-white font-mono text-[11px]"
              />
            </div>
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
