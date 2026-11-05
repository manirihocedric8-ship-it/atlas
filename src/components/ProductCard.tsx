import React, { useState } from 'react';
import { ShoppingBag, MessageCircle, Star, Check, CheckCircle2 } from 'lucide-react';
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
  const originalPrice = Math.round(product.selling_price * 1.15);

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
      className="group relative bg-white rounded-2xl border border-slate-200 hover:border-orange-400 hover:shadow-xl transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
    >
      {/* 1. Image Stage with Badges */}
      <div className="relative aspect-[4/3] w-full bg-slate-50 overflow-hidden flex items-center justify-center p-4 border-b border-slate-100">
        {!imageError && product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            onError={(e) => {
              const currentSrc = e.currentTarget.src;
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
          <div className="w-full h-full flex flex-col items-center justify-center text-center">
            <span className="text-xl font-bold text-slate-400">{product.brand}</span>
            <span className="text-xs text-slate-500 mt-1 line-clamp-1">{product.name}</span>
          </div>
        )}

        {/* Top-Left: Discount Promo Badge */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
          {product.is_featured === 1 && (
            <span className="text-[10px] font-extrabold uppercase tracking-wider bg-orange-600 text-white px-2 py-0.5 rounded-md shadow-xs">
              TOP DEAL
            </span>
          )}
          <span className="text-[10px] font-bold bg-slate-900 text-white px-2 py-0.5 rounded-md shadow-xs">
            -15% OFF
          </span>
        </div>

        {/* Top-Right: Stock Indicator Badge */}
        <div className="absolute top-2.5 right-2.5">
          {isOutOfStock ? (
            <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
              Out of stock
            </span>
          ) : isLowStock ? (
            <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
              Only {product.stock_quantity} left!
            </span>
          ) : (
            <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              <span>In Stock</span>
            </span>
          )}
        </div>
      </div>

      {/* 2. Product Information Area */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          {/* Brand & SKU */}
          <div className="flex items-center justify-between text-[11px] text-slate-400 uppercase font-medium mb-1">
            <span className="text-slate-500 font-semibold">{product.brand}</span>
            <span className="font-mono text-[10px] text-slate-400">{product.sku}</span>
          </div>

          {/* Wholesale Store tag if partner store product */}
          {product.store_name && (
            <div className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-md w-fit mb-1.5 flex items-center gap-1">
              <span>🏪 {product.store_name}</span>
            </div>
          )}

          {/* Product Name */}
          <h3 className="text-sm font-bold text-slate-900 group-hover:text-orange-600 transition-colors line-clamp-2 leading-snug mb-2">
            {product.name}
          </h3>

          {/* Customer Rating Stars */}
          <div className="flex items-center gap-1.5 mb-3">
            <div className="flex items-center text-amber-400">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              ))}
            </div>
            <span className="text-[11px] font-bold text-slate-700">4.9</span>
            <span className="text-[11px] text-slate-400">(28 reviews)</span>
          </div>

          {/* Description Excerpt */}
          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed mb-3">
            {product.description}
          </p>
        </div>

        {/* 3. Pricing & Call to Actions */}
        <div className="pt-3 border-t border-slate-100">
          <div className="flex items-baseline justify-between mb-3">
            <div>
              <div className="text-lg font-extrabold text-orange-600 font-mono tabular-nums leading-tight">
                {formatRWF(product.selling_price)}
              </div>
              <div className="text-[11px] text-slate-400 line-through font-mono">
                {formatRWF(originalPrice)}
              </div>
            </div>
            <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
              Local Warranty
            </span>
          </div>

          {/* Action Buttons: Add to Cart + WhatsApp */}
          <div className="grid grid-cols-2 gap-2" onClick={(e) => e.stopPropagation()}>
            <button
              disabled={isOutOfStock}
              onClick={handleAddToCart}
              className={`py-2 px-3 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                addedAnimation
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-900 hover:bg-orange-600 text-white shadow-2xs hover:shadow-md'
              }`}
            >
              {addedAnimation ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Added!</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-3.5 h-3.5 text-orange-400" />
                  <span>Add to Cart</span>
                </>
              )}
            </button>

            <button
              onClick={handleWhatsAppOrder}
              className="py-2 px-3 text-xs font-semibold rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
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
