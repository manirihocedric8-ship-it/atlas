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
    <div className="fixed inset-0 z-50 flex items-start md:items-center justify-center p-0 md:p-6 bg-black/60 backdrop-blur-xs overflow-y-auto overflow-x-hidden">
      <div className="relative w-full min-h-screen md:min-h-0 md:max-w-4xl bg-white md:border md:border-slate-200 md:rounded-2xl shadow-2xl overflow-x-hidden md:overflow-hidden md:my-8">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="fixed md:absolute top-3 right-3 sm:top-4 sm:right-4 z-20 w-10 h-10 md:w-auto md:h-auto md:p-2 flex items-center justify-center text-slate-700 md:text-slate-500 hover:text-slate-900 rounded-full bg-white/95 md:bg-slate-100 hover:bg-slate-200 border border-slate-200 md:border-0 shadow-sm md:shadow-none transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2 w-full">
          {/* Left Column: Product Image & Badges */}
          <div className="bg-slate-50 px-4 pt-14 pb-5 md:p-8 flex flex-col justify-between items-center relative border-b md:border-b-0 md:border-r border-slate-200 min-w-0 w-full">
            <div className="w-full">
              <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-white border border-slate-200 p-2 sm:p-4 flex items-center justify-center shadow-xs">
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
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5 mt-3.5 w-full">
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
            <div className="w-full grid grid-cols-1 min-[420px]:grid-cols-2 gap-3 mt-5 text-[13.5px] sm:text-xs text-slate-700 sm:text-slate-600">
              <div className="flex items-start gap-2.5 p-3.5 md:p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs min-w-0">
                <ShieldCheck className="w-5 h-5 md:w-4 md:h-4 text-orange-600 shrink-0 mt-0.5 md:mt-0" />
                <span className="font-semibold md:font-medium leading-snug break-words">{t.warrantyNotice}</span>
              </div>
              <div className="flex items-start gap-2.5 p-3.5 md:p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs min-w-0">
                <Truck className="w-5 h-5 md:w-4 md:h-4 text-emerald-600 shrink-0 mt-0.5 md:mt-0" />
                <span className="font-semibold md:font-medium leading-snug break-words">{t.freeDeliveryThreshold}</span>
              </div>
            </div>
          </div>

          {/* Right Column: E-Commerce Purchase Module */}
          <div className="px-4 py-6 md:p-8 flex flex-col justify-between space-y-6 md:space-y-5 min-w-0 w-full pb-8 md:pb-8">
            <div className="space-y-4 md:space-y-0">
              {/* Brand and SKU */}
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[13px] sm:text-xs text-slate-500 sm:text-slate-400 md:mb-1.5 min-w-0">
                <span className="uppercase tracking-wider font-bold text-orange-600 break-words">{product.brand}</span>
                <span className="font-mono text-slate-500 sm:text-slate-400 break-all">SKU: {product.sku}</span>
              </div>

              {/* Title */}
              <h2 className="text-[23px] sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-snug md:mb-2 break-words">
                {product.name}
              </h2>

              {/* Rating */}
              <div className="flex flex-wrap items-center gap-2 md:mb-3">
                <div className="flex items-center text-amber-400 shrink-0">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <span className="text-[14px] sm:text-xs font-bold text-slate-700">4.9 / 5.0</span>
                <span className="text-[13px] sm:text-xs text-slate-500 sm:text-slate-400">· {t.customerReviews}</span>
              </div>

              {/* Price Banner */}
              <div className="p-4 sm:p-3.5 rounded-xl bg-orange-50/70 border border-orange-100 flex flex-wrap items-center justify-between gap-2 md:mb-4">
                <div className="min-w-0">
                  <div className="text-[28px] sm:text-3xl font-black text-orange-600 font-mono tabular-nums leading-tight break-words">
                    {formatRWF(product.selling_price)}
                  </div>
                  <div className="text-[13px] sm:text-xs text-slate-500 sm:text-slate-400 line-through font-mono mt-1.5 break-words">
                    {t.regularPrice} {formatRWF(originalPrice)} ({t.save15})
                  </div>
                </div>
                <span className="text-[13px] sm:text-[11px] font-semibold text-orange-800 bg-orange-100 px-2.5 py-1 sm:px-2 sm:py-0.5 rounded shrink-0">
                  {t.vatIncluded}
                </span>
              </div>

              {/* Stock Verification Bar */}
              <div className="p-3.5 sm:p-3 rounded-xl bg-slate-50 border border-slate-200 md:mb-4">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-[14px] sm:text-xs">
                  <span className="text-slate-700 flex items-center gap-2 font-medium min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="break-words">{t.verifiedStock}</span>
                  </span>
                  <span className={`font-bold font-mono shrink-0 ${isOutOfStock ? 'text-rose-600' : 'text-emerald-700'}`}>
                    {isOutOfStock ? t.outOfStock : `${product.stock_quantity} ${t.unitsReadyKigali}`}
                  </span>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <h4 className="text-[15px] sm:text-xs font-bold text-slate-800 uppercase tracking-wider">{t.specsOverview}</h4>
                <p className="text-[15px] sm:text-sm text-slate-600 leading-relaxed break-words">
                  {product.description}
                </p>
              </div>
            </div>

            {/* Purchase Controls */}
            <div className="space-y-4 sm:space-y-3.5 pt-5 sm:pt-4 border-t border-slate-200">
              {/* Quantity Stepper */}
              {!isOutOfStock && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[15px] sm:text-xs font-bold text-slate-800 sm:text-slate-700">{t.selectQuantity}</span>
                  <div className="flex items-center border border-slate-300 rounded-xl bg-white shadow-2xs overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="w-11 h-11 sm:w-auto sm:h-auto sm:px-3 sm:py-1.5 flex items-center justify-center text-lg sm:text-base text-slate-700 sm:text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-bold transition-colors cursor-pointer disabled:opacity-40"
                      disabled={quantity <= 1}
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <span className="px-4 py-2 sm:py-1.5 text-[16px] sm:text-xs font-mono font-bold text-slate-900 min-w-[3rem] sm:min-w-[2.5rem] text-center tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(product.stock_quantity, q + 1))}
                      className="w-11 h-11 sm:w-auto sm:h-auto sm:px-3 sm:py-1.5 flex items-center justify-center text-lg sm:text-base text-slate-700 sm:text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-bold transition-colors cursor-pointer disabled:opacity-40"
                      disabled={quantity >= product.stock_quantity}
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              {/* Add to Cart & Instant Checkout */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={handleAddToCart}
                  className="w-full min-h-[48px] sm:min-h-0 py-3.5 sm:py-3 px-4 rounded-xl font-bold text-[15px] sm:text-xs text-white bg-slate-900 hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 disabled:opacity-40 shadow-xs cursor-pointer"
                >
                  {justAdded ? (
                    <>
                      <Check className="w-5 h-5 sm:w-4 sm:h-4 text-emerald-400 shrink-0" />
                      <span>{t.addedToBag}</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-5 h-5 sm:w-4 sm:h-4 text-orange-400 shrink-0" />
                      <span>{t.addToCart}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={handleInstantBuy}
                  className="w-full min-h-[48px] sm:min-h-0 py-3.5 sm:py-3 px-4 rounded-xl font-bold text-[15px] sm:text-xs text-white bg-orange-600 hover:bg-orange-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-40 shadow-md cursor-pointer"
                >
                  <span className="truncate">{t.buyNow} ({formatRWF(product.selling_price * quantity)})</span>
                </button>
              </div>

              {/* Direct WhatsApp Ordering */}
              <button
                type="button"
                onClick={handleWhatsApp}
                className="w-full min-h-[46px] sm:min-h-0 py-3 sm:py-2.5 px-4 rounded-xl font-bold text-[14px] sm:text-xs text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
              >
                <MessageCircle className="w-5 h-5 sm:w-4 sm:h-4 text-emerald-600 shrink-0" />
                <span className="break-words text-center">{t.orderWhatsApp} ({settings.whatsapp || settings.phone || '0784712373'})</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
