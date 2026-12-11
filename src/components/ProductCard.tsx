import React, { useState } from 'react';
import { Star, Zap } from 'lucide-react';
import { Product } from '../types/index.ts';
import { formatRWF } from '../utils/formatters.ts';
import { useApp } from '../context/AppContext.tsx';

interface ProductCardProps {
  product: Product;
  onViewDetails: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onViewDetails }) => {
  const { t } = useApp();
  const [imageError, setImageError] = useState(false);

  const isOutOfStock = product.stock_quantity <= 0;
  const isLowStock = !isOutOfStock && product.stock_quantity <= product.min_stock_level;

  // Discounted reference price
  const originalPrice = Math.round(product.selling_price * 1.18);
  const discountPercent = Math.round(((originalPrice - product.selling_price) / originalPrice) * 100);

  return (
    <div
      onClick={() => onViewDetails(product)}
      className="min-w-0 w-full group relative bg-white rounded-xl border border-slate-200 hover:border-[#FF5000] hover:shadow-xl transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
    >
      {/* 1. Image Stage with Atlas Store Badges */}
      <div className="relative aspect-square w-full bg-[#F9FAFB] overflow-hidden flex items-center justify-center p-2 sm:p-3 border-b border-slate-100">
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

        {/* Top-Left: Atlas Store Discount Promo Badge */}
        <div className="absolute top-2 left-2 flex flex-col gap-1 z-10">
          <span className="text-[10px] font-black uppercase tracking-tight bg-[#FF5000] text-white px-2 py-0.5 rounded shadow-xs flex items-center gap-0.5">
            <Zap className="w-2.5 h-2.5 fill-white" />
            <span>-{discountPercent}%</span>
          </span>
          {product.is_featured === 1 && (
            <span className="text-[9px] font-extrabold uppercase bg-[#111827] text-amber-300 px-1.5 py-0.5 rounded shadow-2xs">
              {t.hotSale}
            </span>
          )}
        </div>

        {/* Top-Right: Stock Indicator Badge */}
        <div className="absolute top-2 right-2 z-10">
          {isOutOfStock ? (
            <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
              {t.outOfStock}
            </span>
          ) : isLowStock ? (
            <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
              {t.onlyLeftPrefix} {product.stock_quantity} {t.onlyLeftSuffix}
            </span>
          ) : (
            <span className="text-[9px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>{t.inStock}</span>
            </span>
          )}
        </div>
      </div>

      {/* 2. Product Information Area (Clean Atlas Store style: Title & Price only on Home Page) */}
      <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between min-w-0">
        <div className="min-w-0">
          {/* Brand Header */}
          <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] text-slate-400 uppercase font-semibold mb-1 min-w-0">
            <span className="text-[#FF5000] truncate">{product.brand}</span>
            <span className="font-mono text-[9px] sm:text-[10px] text-slate-400 truncate shrink-0 max-w-[45%]">{product.sku}</span>
          </div>

          {/* Wholesale Store Badge if uploaded by wholesale partner */}
          {product.store_name && (
            <div className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded w-fit mb-1.5">
              {product.store_name}
            </div>
          )}

          {/* Product Name */}
          <h3 className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-[#FF5000] transition-colors line-clamp-2 leading-snug mb-1.5">
            {product.name}
          </h3>

          {/* Rating */}
          <div className="flex items-center gap-1.5 mb-2">
            <div className="flex items-center text-amber-400">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-3 h-3 fill-amber-400 text-amber-400" />
              ))}
            </div>
            <span className="text-[11px] font-bold text-slate-700">4.9</span>
          </div>
        </div>

        {/* 3. Price Only on Home Page (Cart & WhatsApp actions appear inside the small Product Detail modal view) */}
        <div className="pt-2 border-t border-slate-100 flex items-baseline justify-between gap-1.5 min-w-0">
          <div className="min-w-0">
            <div className="text-sm sm:text-lg font-black text-[#FF5000] font-mono tabular-nums leading-tight truncate">
              {formatRWF(product.selling_price)}
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-400 line-through font-mono truncate">
              {formatRWF(originalPrice)}
            </div>
          </div>
          <span className="text-[10px] font-semibold text-slate-400 group-hover:text-[#FF5000] transition-colors shrink-0">
            {t.viewLabel}
          </span>
        </div>
      </div>
    </div>
  );
};
