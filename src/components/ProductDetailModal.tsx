import React, { useState, useMemo, useEffect } from 'react';
import { X, ShoppingBag, MessageCircle, ShieldCheck, Truck, CheckCircle2, Star, Check } from 'lucide-react';
import { Product } from '../types/index.ts';
import { formatRWF } from '../utils/formatters.ts';
import { useApp } from '../context/AppContext.tsx';
import { fetchProductGalleryById } from '../services/supabaseData.ts';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({ product, onClose }) => {
  const { addToCart, setIsCartOpen, settings, t } = useApp();
  const [quantity, setQuantity] = useState(1);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [imageError, setImageError] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [lazyGallery, setLazyGallery] = useState<string[]>([]);

  useEffect(() => {
    setActiveImageIdx(0);
    setImageError(false);
    setQuantity(1);
    setLazyGallery([]);

    if (!product?.id) return;
    if (product.gallery_images && product.gallery_images.length > 0) {
      setLazyGallery(product.gallery_images);
      return;
    }

    let cancelled = false;
    fetchProductGalleryById(product.id)
      .then((urls) => {
        if (!cancelled && urls.length > 0) {
          setLazyGallery(urls);
        }
      })
      .catch(() => {
        // Leave primary image visible if gallery fetch fails
      });

    return () => {
      cancelled = true;
    };
  }, [product?.id]);

  const images = useMemo(() => {
    if (!product) return [];
    const list = [
      product.image_url,
      ...(product.gallery_images || []),
      ...lazyGallery
    ].filter(Boolean);
    return Array.from(new Set(list));
  }, [product, lazyGallery]);

  if (!product) return null;

  const activeImageUrl = images[activeImageIdx] || product.image_url || '';

  const isOutOfStock = product.stock_quantity <= 0;
  const originalPrice = Math.round(product.selling_price * 1.15);

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addToCart(product, quantity);
    setJustAdded(true);
    setTimeout(() => {
      setJustAdded(false);
      onClose();
    }, 800);
  };

  const handleInstantBuy = () => {
    if (isOutOfStock) return;
    addToCart(product, quantity);
    onClose();
    setIsCartOpen(true);
  };

  const handleWhatsApp = () => {
    const phone = (settings.whatsapp || settings.phone || '250784712373').startsWith('250')
      ? (settings.whatsapp || settings.phone || '250784712373').replace(/[^0-9]/g, '')
      : `250${(settings.whatsapp || settings.phone || '0784712373').replace(/^0/, '').replace(/[^0-9]/g, '')}`;
    const message = encodeURIComponent(
      `Hello Atlas Store Ltd, I want to purchase ${quantity}x "${product.name}" (SKU: ${product.sku}) for ${formatRWF(product.selling_price * quantity)}. Please confirm Kigali delivery.`
    );
    window.open(`https://wa.me/${phone}?text=${message}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-6 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden my-4 sm:my-8">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 p-2 text-slate-500 hover:text-slate-900 rounded-full bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Left Column: Product Image & Badges */}
          <div className="bg-slate-50 p-4 sm:p-8 flex flex-col justify-between items-center relative border-b md:border-b-0 md:border-r border-slate-200 min-w-0">
            <div className="w-full">
              <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-white border border-slate-200 p-4 flex items-center justify-center shadow-xs">
                {!imageError && activeImageUrl ? (
                  <img
                    src={activeImageUrl}
                    alt={product.name}
                    onError={(e) => {
                      if (activeImageUrl.startsWith('/src/assets/')) {
                        e.currentTarget.src = activeImageUrl.replace('/src/assets/', '/assets/');
                      } else if (activeImageUrl.startsWith('/assets/')) {
                        e.currentTarget.src = activeImageUrl.replace('/assets/', '/src/assets/');
                      } else {
                        setImageError(true);
                      }
                    }}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400 font-bold text-xl">
                    {product.brand}
                  </div>
                )}
              </div>

              {images.length > 1 && (
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 mt-3 w-full">
                  {images.map((imgUrl, idx) => (
                    <button
                      key={`${idx}-${imgUrl.slice(0, 24)}`}
                      type="button"
                      onClick={() => {
                        setActiveImageIdx(idx);
                        setImageError(false);
                      }}
                      className={`aspect-square rounded-lg overflow-hidden border bg-white p-1 transition-all cursor-pointer ${
                        activeImageIdx === idx
                          ? 'border-orange-600 ring-2 ring-orange-200'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <img
                        src={imgUrl}
                        alt={`${product.name} ${idx + 1}`}
                        className="w-full h-full object-cover rounded"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Proof Badges below image */}
            <div className="w-full grid grid-cols-2 gap-3 mt-4 text-xs text-slate-600">
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
                <ShieldCheck className="w-4 h-4 text-orange-600 shrink-0" />
                <span className="font-medium">{t.warrantyNotice}</span>
              </div>
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
                <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-medium">{t.freeDeliveryThreshold}</span>
              </div>
            </div>
          </div>

          {/* Right Column: E-Commerce Purchase Module */}
          <div className="p-4 sm:p-8 flex flex-col justify-between space-y-4 sm:space-y-5 min-w-0">
            <div>
              {/* Brand and SKU */}
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                <span className="uppercase tracking-wider font-bold text-orange-600">{product.brand}</span>
                <span className="font-mono text-slate-400">SKU: {product.sku}</span>
              </div>

              {/* Title */}
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-snug mb-2">
                {product.name}
              </h2>

              {/* Rating */}
              <div className="flex items-center gap-2 mb-3">
                <div className="flex items-center text-amber-400">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <span className="text-xs font-bold text-slate-700">4.9 / 5.0</span>
                <span className="text-xs text-slate-400">· {t.customerReviews}</span>
              </div>

              {/* Price Banner */}
              <div className="p-3.5 rounded-xl bg-orange-50/70 border border-orange-100 flex items-baseline justify-between mb-4">
                <div>
                  <div className="text-2xl sm:text-3xl font-black text-orange-600 font-mono tabular-nums leading-none">
                    {formatRWF(product.selling_price)}
                  </div>
                  <div className="text-xs text-slate-400 line-through font-mono mt-1">
                    {t.regularPrice} {formatRWF(originalPrice)} ({t.save15})
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-orange-800 bg-orange-100 px-2 py-0.5 rounded">
                  {t.vatIncluded}
                </span>
              </div>

              {/* Stock Verification Bar */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 mb-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-700 flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    {t.verifiedStock}
                  </span>
                  <span className={`font-bold font-mono ${isOutOfStock ? 'text-rose-600' : 'text-emerald-700'}`}>
                    {isOutOfStock ? t.outOfStock : `${product.stock_quantity} ${t.unitsReadyKigali}`}
                  </span>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">{t.specsOverview}</h4>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {product.description}
                </p>
              </div>
            </div>

            {/* Purchase Controls */}
            <div className="space-y-3.5 pt-4 border-t border-slate-200">
              {/* Quantity Stepper */}
              {!isOutOfStock && (
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">{t.selectQuantity}</span>
                  <div className="flex items-center border border-slate-300 rounded-xl bg-white shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="px-3 py-1.5 text-slate-600 hover:text-slate-900 font-bold transition-colors cursor-pointer"
                      disabled={quantity <= 1}
                    >
                      -
                    </button>
                    <span className="px-4 py-1.5 text-xs font-mono font-bold text-slate-900 min-w-[2.5rem] text-center">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(product.stock_quantity, q + 1))}
                      className="px-3 py-1.5 text-slate-600 hover:text-slate-900 font-bold transition-colors cursor-pointer"
                      disabled={quantity >= product.stock_quantity}
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              {/* Add to Cart & Instant Checkout */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                <button
                  disabled={isOutOfStock}
                  onClick={handleAddToCart}
                  className="w-full py-3 px-4 rounded-xl font-bold text-xs text-white bg-slate-900 hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 disabled:opacity-40 shadow-xs cursor-pointer"
                >
                  {justAdded ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span>{t.addedToBag}</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4 text-orange-400" />
                      <span>{t.addToCart}</span>
                    </>
                  )}
                </button>

                <button
                  disabled={isOutOfStock}
                  onClick={handleInstantBuy}
                  className="w-full py-3 px-4 rounded-xl font-bold text-xs text-white bg-orange-600 hover:bg-orange-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-40 shadow-md cursor-pointer"
                >
                  <span>{t.buyNow} ({formatRWF(product.selling_price * quantity)})</span>
                </button>
              </div>

              {/* Direct WhatsApp Ordering */}
              <button
                onClick={handleWhatsApp}
                className="w-full py-2.5 px-4 rounded-xl font-bold text-xs text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
              >
                <MessageCircle className="w-4 h-4 text-emerald-600" />
                <span>{t.orderWhatsApp} ({settings.whatsapp || settings.phone || '0784712373'})</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
