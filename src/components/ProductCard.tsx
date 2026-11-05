import React, { useState } from 'react';
import { ShoppingBag, MessageCircle, Star, Check, CheckCircle2, Zap } from 'lucide-react';
import { Product } from '../types/index.ts';
import { formatRWF } from '../utils/formatters.ts';
import { useApp } from '../context/AppContext.tsx';

interface ProductCardProps {
  product: Product;
  onViewDetails: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onViewDetails }) => {
  const { addToCart, settings } = useApp();
  const [imageError, setImageError] = useState(false);
  const [addedAnimation, setAddedAnimation] = useState(false);

  const isOutOfStock = product.stock_quantity <= 0;
  const isLowStock = !isOutOfStock && product.stock_quantity <= product.min_stock_level;

  // Realistic discounted reference price
  const originalPrice = Math.round(product.selling_price * 1.18);
  const discountPercent = Math.round(((originalPrice - product.selling_price) / originalPrice) * 100);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOutOfStock) return;
    addToCart(product, 1);
    setAddedAnimation(true);
    setTimeout(() => setAddedAnimation(false), 1200);
  };

  const handleWhatsAppOrder = (e: React.MouseEvent) => {
    e.stopPropagation();
    const phone = (settings.whatsapp || '250780679799').startsWith('250')
      ? (settings.whatsapp || '250780679799').replace(/[^0-9]/g, '')
      : `250${(settings.whatsapp || '0780679799').replace(/^0/, '')}`;
    const message = encodeURIComponent(
      `Hello Atlas Store, I want to order "${product.name}" (SKU: ${product.sku}) priced at ${formatRWF(product.selling_price)}. Please confirm availability for Kigali delivery.`
    );
    window.open(`https://wa.me/${phone}?text=${message}`, '_blank');
  };

  return (
    <div
      onClick={() => onViewDetails(product)}
      className="group relative bg-white rounded-xl border border-slate-200 hover:border-[#FF5000] hover:shadow-xl transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden bg-white"
    >
      {/* 1. Image Stage with KiKUU Badges */}
      <div className="relative aspect-square w-full bg-[#F9FAFB] overflow-hidden flex items-center justify-center p-3 border-b border-slate-100">
        {!imageError && product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            onError={(e) => {
              if (product.image_url.startsWith('/src/assets/')) {
                e.currentTarget.src = product.image_url.replace('/src/assets/', '/assets/');
              } else if (product.image_url.startsWith('/assets/')) {
                e.currentTarget.src = product.image_url.replace('/assets/', '/src/assets/');
              } else {
                setImageError(true);
              }
            }}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-center p-2">
            <span className="text-lg font-bold text-slate-400">{product.brand}</span>
            <span className="text-xs text-slate-500 mt-1 line-clamp-1">{product.name}</span>
          </div>
        )}

        {/* Top-Left: KiKUU Discount Promo Badge */}
        <div className="absolute top-2 left-2 flex flex-col gap-1 z-10">
          <span className="text-[10px] font-black uppercase tracking-tight bg-[#FF5000] text-white px-2 py-0.5 rounded shadow-xs flex items-center gap-0.5">
            <Zap className="w-2.5 h-2.5 fill-white" />
            <span>-{discountPercent}%</span>
          </span>
          {product.is_featured === 1 && (
            <span className="text-[9px] font-extrabold uppercase bg-[#111827] text-amber-300 px-1.5 py-0.5 rounded shadow-2xs">
              HOT SALE
            </span>
          )}
        </div>

        {/* Top-Right: Stock Indicator Badge */}
        <div className="absolute top-2 right-2 z-10">
          {isOutOfStock ? (
            <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
              Out of stock
            </span>
          ) : isLowStock ? (
            <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
              Only {product.stock_quantity} left
            </span>
          ) : (
            <span className="text-[9px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>In Stock</span>
            </span>
          )}
        </div>
      </div>

      {/* 2. Product Information Area (Clean KiKUU style: Title, Price, Sold count, Actions — No Description word) */}
      <div className="p-3.5 flex-1 flex flex-col justify-between">
        <div>
          {/* Brand & SKU Header */}
          <div className="flex items-center justify-between text-[11px] text-slate-400 uppercase font-semibold mb-1">
            <span className="text-[#FF5000] truncate max-w-[120px]">{product.brand}</span>
            <span className="font-mono text-[10px] text-slate-400">{product.sku}</span>
          </div>

          {/* Wholesale Store Badge if uploaded by wholesale partner */}
          {product.store_name && (
            <div className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded w-fit mb-1.5">
              🏪 {product.store_name}
            </div>
          )}

          {/* Product Name */}
          <h3 className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-[#FF5000] transition-colors line-clamp-2 leading-snug mb-1.5">
            {product.name}
          </h3>

          {/* KiKUU Social Proof: Rating & Sold Count */}
          <div className="flex items-center gap-1.5 mb-2">
            <div className="flex items-center text-amber-400">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-3 h-3 fill-amber-400 text-amber-400" />
              ))}
            </div>
            <span className="text-[11px] font-bold text-slate-700">4.9</span>
            <span className="text-[11px] text-slate-400">· 140+ sold</span>
          </div>
        </div>

        {/* 3. Pricing & Call to Actions */}
        <div className="pt-2.5 border-t border-slate-100">
          {/* Price Block */}
          <div className="flex items-baseline justify-between mb-2">
            <div>
              <div className="text-base sm:text-lg font-black text-[#FF5000] font-mono tabular-nums leading-tight">
                {formatRWF(product.selling_price)}
              </div>
              <div className="text-[11px] text-slate-400 line-through font-mono">
                {formatRWF(originalPrice)}
              </div>
            </div>
            <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
              Kigali Delivery
            </span>
          </div>

          {/* Action Buttons: Add to Cart + WhatsApp Buy */}
          <div className="grid grid-cols-2 gap-1.5" onClick={(e) => e.stopPropagation()}>
            <button
              disabled={isOutOfStock}
              onClick={handleAddToCart}
              className={`py-2 px-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                addedAnimation
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#FF5000] hover:bg-[#E04700] text-white shadow-xs'
              }`}
            >
              {addedAnimation ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Added!</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-3.5 h-3.5 text-white" />
                  <span>Add to Cart</span>
                </>
              )}
            </button>

            <button
              onClick={handleWhatsAppOrder}
              className="py-2 px-2 text-xs font-semibold rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 transition-colors flex items-center justify-center gap-1 cursor-pointer"
              title="Order directly via WhatsApp"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
              <span>WhatsApp</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
