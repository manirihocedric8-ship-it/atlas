import React, { useState } from 'react';
import { X, ShoppingBag, MessageCircle, ShieldCheck, Truck, RefreshCw, CheckCircle2 } from 'lucide-react';
import { Product } from '../types/index.ts';
import { formatRWF } from '../utils/formatters.ts';
import { useApp } from '../context/AppContext.tsx';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({ product, onClose }) => {
  const { addToCart, setIsCartOpen, settings } = useApp();
  const [quantity, setQuantity] = useState(1);
  const [imageError, setImageError] = useState(false);

  if (!product) return null;

  const isOutOfStock = product.stock_quantity <= 0;
  const maxQty = Math.max(1, product.stock_quantity);

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addToCart(product, quantity);
    onClose();
  };

  const handleInstantBuy = () => {
    if (isOutOfStock) return;
    addToCart(product, quantity);
    onClose();
    setIsCartOpen(true);
  };

  const handleWhatsApp = () => {
    const phone = (settings.whatsapp || '250788900100').replace(/[^0-9]/g, '');
    const message = encodeURIComponent(
      `Hello Atlas Store, I want to purchase ${quantity}x "${product.name}" (SKU: ${product.sku}) for ${formatRWF(product.selling_price * quantity)}. Please reserve and confirm Kigali delivery.`
    );
    window.open(`https://wa.me/${phone}?text=${message}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-[#0D1524] border border-[#233554] rounded-2xl shadow-2xl overflow-hidden my-8">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 p-2 text-slate-400 hover:text-white rounded-lg bg-[#142033]/80 hover:bg-[#1C2C45] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Left Column: Visual Showcase */}
          <div className="bg-[#080E1A] p-8 flex flex-col justify-center items-center relative border-b md:border-b-0 md:border-r border-[#1E2E48]">
            <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-[#0A1220] border border-[#19273D]">
              {!imageError && product.image_url ? (
                <img
                  src={product.image_url}
                  alt={product.name}
                  onError={() => setImageError(true)}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-600 font-bold text-xl">
                  {product.brand}
                </div>
              )}
            </div>

            {/* Micro badges below image */}
            <div className="w-full grid grid-cols-2 gap-3 mt-4 text-xs text-slate-400">
              <div className="flex items-center gap-2 p-2 rounded-lg bg-[#0E182A] border border-[#1C2C45]">
                <ShieldCheck className="w-4 h-4 text-[#E5890A]" />
                <span>12M Official Warranty</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-lg bg-[#0E182A] border border-[#1C2C45]">
                <Truck className="w-4 h-4 text-emerald-400" />
                <span>Kigali Same-Day</span>
              </div>
            </div>
          </div>

          {/* Right Column: Contiguous Purchase Module */}
          <div className="p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div>
              {/* Brand and SKU */}
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span className="uppercase tracking-wider font-semibold text-[#E5890A]">{product.brand}</span>
                <span className="font-mono">SKU: {product.sku}</span>
              </div>

              {/* Title */}
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight leading-snug mb-3">
                {product.name}
              </h2>

              {/* Price and Stock Status */}
              <div className="flex items-baseline gap-3 mb-4">
                <span className="text-2xl sm:text-3xl font-extrabold text-white font-mono tabular-nums">
                  {formatRWF(product.selling_price)}
                </span>
                <span className="text-xs text-slate-400">RWF (TTC / Tax Included)</span>
              </div>

              {/* Inventory Status Bar */}
              <div className="p-3 rounded-xl bg-[#101A2C] border border-[#1E2E48] mb-5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Verified Warehouse Stock
                  </span>
                  <span className={`font-semibold font-mono ${isOutOfStock ? 'text-rose-400' : 'text-emerald-300'}`}>
                    {isOutOfStock ? 'Out of stock' : `${product.stock_quantity} units ready in Kigali`}
                  </span>
                </div>
              </div>

              {/* Product Specifications & Description */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Product Overview</h4>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {product.description}
                </p>
              </div>
            </div>

            {/* Purchase Controls */}
            <div className="space-y-4 pt-4 border-t border-[#1E2E48]">
              {/* Quantity Stepper */}
              {!isOutOfStock && (
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-300">Quantity</span>
                  <div className="flex items-center border border-[#233554] rounded-lg bg-[#0A1220]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="px-3 py-1.5 text-slate-300 hover:text-white transition-colors"
                      disabled={quantity <= 1}
                    >
                      -
                    </button>
                    <span className="px-4 py-1.5 text-xs font-mono font-bold text-white min-w-[2.5rem] text-center">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(product.stock_quantity, q + 1))}
                      className="px-3 py-1.5 text-slate-300 hover:text-white transition-colors"
                      disabled={quantity >= product.stock_quantity}
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              {/* Primary Actions */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  disabled={isOutOfStock}
                  onClick={handleAddToCart}
                  className="w-full py-3 px-4 rounded-xl font-semibold text-xs text-white bg-[#16233B] hover:bg-[#1E2E48] border border-[#2B3E60] transition-colors flex items-center justify-center gap-2 disabled:opacity-40"
                >
                  <ShoppingBag className="w-4 h-4 text-[#E5890A]" />
                  <span>Add to Cart</span>
                </button>

                <button
                  disabled={isOutOfStock}
                  onClick={handleInstantBuy}
                  className="w-full py-3 px-4 rounded-xl font-semibold text-xs text-slate-950 bg-[#E5890A] hover:bg-[#F59E0B] transition-colors flex items-center justify-center gap-2 disabled:opacity-40 shadow-sm"
                >
                  <span>Checkout Now</span>
                </button>
              </div>

              {/* Direct WhatsApp Ordering */}
              <button
                onClick={handleWhatsApp}
                className="w-full py-2.5 px-4 rounded-xl font-medium text-xs text-emerald-300 bg-[#0E281E] hover:bg-[#143B2C] border border-emerald-900/60 transition-colors flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Order via WhatsApp Direct (+250 788 900 100)</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
