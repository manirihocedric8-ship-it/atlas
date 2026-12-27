import React, { useState } from 'react';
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
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
          />
        ) : !product.image_url ? (
          <div className="w-full h-full bg-slate-100 animate-pulse rounded-lg" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-center p-2">
            <span className="text-lg font-bold text-slate-400">{product.brand}</span>
            <span className="text-xs text-slate-500 mt-1 line-clamp-1">{product.name}</span>
          </div>
        )}
      </div>

      {/* 2. Product Information Area (Clean Atlas Store style: Title & Price only on Home Page) */}
      <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between min-w-0 gap-2 sm:gap-0">
        <div className="min-w-0">
          {/* Brand & SKU Header */}
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] text-slate-500 sm:text-slate-400 uppercase font-semibold mb-1.5 sm:mb-1 min-w-0">
            <span className="text-[#FF5000] break-words">{product.brand}</span>
            <span className="font-mono text-[11px] sm:text-[10px] text-slate-500 sm:text-slate-400 break-all">{product.sku}</span>
          </div>

          {/* Wholesale Store Badge if uploaded by wholesale partner */}
          {product.store_name && (
            <div className="text-[11px] sm:text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded w-fit mb-1.5">
              {product.store_name}
            </div>
          )}

          {/* Product Name */}
          <h3 className="text-[14px] sm:text-sm font-bold text-slate-900 group-hover:text-[#FF5000] transition-colors line-clamp-2 leading-snug mb-1.5">
            {product.name}
          </h3>
        </div>

        {/* 3. Price Only on Home Page (Cart & WhatsApp actions appear inside the small Product Detail modal view) */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-baseline justify-between gap-1.5 min-w-0">
          <div className="min-w-0">
            <div className="text-[17px] sm:text-lg font-black text-[#FF5000] font-mono tabular-nums leading-tight break-words">
              {formatRWF(product.selling_price)}
            </div>
          </div>
          <span className="text-[12px] sm:text-[10px] font-semibold text-slate-500 sm:text-slate-400 group-hover:text-[#FF5000] transition-colors shrink-0">
            {t.viewLabel}
          </span>
        </div>
      </div>
    </div>
  );
};
