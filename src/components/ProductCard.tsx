import React, { useState } from 'react';
import { ShoppingBag, MessageCircle, Eye } from 'lucide-react';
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

  const isOutOfStock = product.stock_quantity <= 0;
  const isLowStock = !isOutOfStock && product.stock_quantity <= product.min_stock_level;

  const handleWhatsAppOrder = (e: React.MouseEvent) => {
    e.stopPropagation();
    const phone = (settings.whatsapp || '250788900100').replace(/[^0-9]/g, '');
    const message = encodeURIComponent(
      `Hello Atlas Store, I want to order "${product.name}" (SKU: ${product.sku}) priced at ${formatRWF(product.selling_price)}. Please confirm availability for Kigali delivery.`
    );
    window.open(`https://wa.me/${phone}?text=${message}`, '_blank');
  };

  return (
    <div
      onClick={() => onViewDetails(product)}
      className="group relative bg-[#0D1524] rounded-xl border border-[#1E2E48] hover:border-[#324B75] transition-all duration-200 cursor-pointer flex flex-col overflow-hidden hover:-translate-y-0.5 hover:shadow-lg"
    >
      {/* Product Image Stage */}
      <div className="relative aspect-[4/3] w-full bg-[#080E1A] overflow-hidden">
        {!imageError && product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            onError={() => setImageError(true)}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#101C30] to-[#0A1220]">
            <span className="text-2xl font-bold text-slate-600 mb-1">{product.brand}</span>
            <span className="text-xs text-slate-400 line-clamp-1">{product.name}</span>
          </div>
        )}

        {/* Quiet stock state line in image overlay */}
        <div className="absolute top-3 right-3">
          {isOutOfStock ? (
            <span className="text-[11px] font-medium text-rose-400 bg-rose-950/80 px-2 py-0.5 rounded backdrop-blur">
              Out of stock
            </span>
          ) : isLowStock ? (
            <span className="text-[11px] font-medium text-amber-300 bg-amber-950/80 px-2 py-0.5 rounded backdrop-blur">
              Only {product.stock_quantity} left
            </span>
          ) : (
            <span className="text-[11px] font-medium text-emerald-300 bg-emerald-950/80 px-2 py-0.5 rounded backdrop-blur">
              {product.stock_quantity} available
            </span>
          )}
        </div>
      </div>

      {/* Card Content Area */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          {/* Brand & Category */}
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-medium mb-1 flex items-center justify-between">
            <span>{product.brand}</span>
            <span className="text-slate-500 font-mono text-[10px]">{product.sku}</span>
          </div>

          {/* Product Title */}
          <h3 className="text-sm font-semibold text-white group-hover:text-[#E5890A] transition-colors line-clamp-2 leading-snug mb-2">
            {product.name}
          </h3>

          {/* Clean Description excerpt */}
          <p className="text-xs text-slate-400 line-clamp-2 mb-3">
            {product.description}
          </p>
        </div>

        {/* Pricing & Actions */}
        <div className="pt-3 border-t border-[#19273D] mt-2">
          <div className="flex items-baseline justify-between mb-3">
            <span className="text-base font-bold text-white font-mono tabular-nums">
              {formatRWF(product.selling_price)}
            </span>
            <span className="text-[10px] text-slate-400">VAT Included</span>
          </div>

          <div className="grid grid-cols-2 gap-2" onClick={(e) => e.stopPropagation()}>
            <button
              disabled={isOutOfStock}
              onClick={() => addToCart(product, 1)}
              className="px-3 py-2 text-xs font-semibold rounded-lg bg-[#16233B] hover:bg-[#1E2E48] text-white border border-[#2B3E60] transition-colors flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#E5890A]" />
              <span>Cart</span>
            </button>

            <button
              onClick={handleWhatsAppOrder}
              className="px-3 py-2 text-xs font-semibold rounded-lg bg-[#0E281E] hover:bg-[#143B2C] text-emerald-300 border border-emerald-900/60 transition-colors flex items-center justify-center gap-1.5"
              title="Order directly via WhatsApp"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
