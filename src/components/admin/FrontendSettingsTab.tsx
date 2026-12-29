import React, { useState, useEffect, useRef } from 'react';
import {
  Save,
  Upload,
  Palette,
  MapPin,
  Layout,
  Image as ImageIcon,
  Shield,
  Sparkles,
  Trash2,
  Link2
} from 'lucide-react';
import { BusinessSettings } from '../../types/index.ts';
import { useApp } from '../../context/AppContext.tsx';
import { resolveAssetUrl, resolveLogoUrl } from '../../utils/assetUrl.ts';

interface FrontendSettingsTabProps {
  settings: BusinessSettings;
  onSaved: () => void;
}

export const FrontendSettingsTab: React.FC<FrontendSettingsTabProps> = ({ settings, onSaved }) => {
  const { saveSettings, uploadImage } = useApp();
  const isDirtyRef = useRef(false);

  const [formData, setFormDataState] = useState<BusinessSettings>({
    business_name: settings.business_name || 'Atlas Store Ltd',
    owner_name: settings.owner_name || 'Mwizerwa Lambert (Chez Lambert Wamamaye ku Kiranguzo)',
    logo_text: settings.logo_text || 'ATLAS STORE LTD',
    logo_subtext: settings.logo_subtext || 'CHEZ LAMBERT WAMAMAYE KU KIRANGUZO',
    logo_url: resolveLogoUrl(settings.logo_url),
    tagline: settings.tagline || 'Home Living, Kitchen & Commercial Equipment in Kigali',
    tin_number: settings.tin_number || '108922340',
    phone: settings.phone || '0784712373',
    secondary_phone: settings.secondary_phone || '0787392648',
    whatsapp: settings.whatsapp || '0784712373',
    email: settings.email || 'atlasstoreltd@gmail.com',
    secondary_email: settings.secondary_email || 'lambertmwizerwa95@gmail.com',
    instagram: settings.instagram || 'atlas store ltd',
    x_handle: settings.x_handle || 'altlas store ltd',
    address: settings.address || 'Kigali - Nyarugenge / Cartier Mateus, Honest Alcade Legacy Mateus Building, F1 Room 04',
    opening_hours: settings.opening_hours || 'Mon – Sat: 08:00 – 20:30 | Sun: 10:00 – 17:00',
    momo_merchant_code: settings.momo_merchant_code || '*182*8*1*0784712373#',
    momo_number: settings.momo_number || '0784712373',
    momo_name: settings.momo_name || 'Mwizerwa Lambert / Atlas Store Ltd',
    airtel_number: settings.airtel_number || '0784712373',
    airtel_name: settings.airtel_name || 'Mwizerwa Lambert',
    bank_account_info: settings.bank_account_info || 'Bank of Kigali (BK) - Atlas Store Ltd - A/C: 00045-09887766-12',
    delivery_fee_kigali: settings.delivery_fee_kigali || '2500',
    delivery_fee_upcountry: settings.delivery_fee_upcountry || '6000',
    theme_preset: settings.theme_preset || 'red',
    show_announcement: settings.show_announcement || 'false',
    announcement_text: settings.announcement_text || 'Same-day Kigali delivery · MTN MoMo & Airtel Money accepted',
    catalog_badge: settings.catalog_badge || 'Store Catalog & Products',
    catalog_title: settings.catalog_title || 'All Appliances & Equipment',
    catalog_subtitle: settings.catalog_subtitle || '12-month warranty & same-day Kigali delivery',
    show_deals_section: settings.show_deals_section || 'true',
    deals_badge: settings.deals_badge || 'Atlas Store Super Deals of the Week',
    deals_title: settings.deals_title || 'Top Rated Appliances on Special Flash Promotion',
    deals_right_badge: settings.deals_right_badge || 'Same-day dispatch in Kigali',
    show_features_banner: settings.show_features_banner || 'true',
    feature_1_title: settings.feature_1_title || 'Same-Day Kigali Dispatch',
    feature_1_sub: settings.feature_1_sub || '(2-Hour Express Delivery)',
    feature_2_title: settings.feature_2_title || 'Pay on Delivery',
    feature_2_sub: settings.feature_2_sub || '(MTN MoMo: 0784712373 / 0787392648)',
    feature_3_title: settings.feature_3_title || '100% Genuine Equipment',
    feature_3_sub: settings.feature_3_sub || '(12-Month Official Warranty)',
    feature_4_title: settings.feature_4_title || 'Mateus Showroom Kigali',
    feature_4_sub: settings.feature_4_sub || '(Cartier Mateus · Legacy Mateus Bldg F1 Room 04)',
    showroom_image_url: settings.showroom_image_url || '/assets/images/hero_storefront_1792661874567.jpg',
    about_mission:
      settings.about_mission ||
      'Atlas Store Ltd (Chez Lambert Wamamaye ku Kiranguzo) is your trusted retail destination in Kigali - Nyarugenge / Cartier Mateus for kitchen appliances, cooking gas cylinders, weighing scales, and home utility equipment.',
    footer_description:
      settings.footer_description ||
      'Rwanda’s premier home, kitchen & commercial equipment retailer. Dedicated to supplying durable appliances, cooking gas, balances, and home essentials with verified warranty support.',
    admin_emails: settings.admin_emails || 'atlasstoreltd@gmail.com, lambertmwizerwa95@gmail.com, xedrixhuzo@gmail.com'
  });

  const setFormData: React.Dispatch<React.SetStateAction<BusinessSettings>> = (updater) => {
    isDirtyRef.current = true;
    setFormDataState(updater);
  };

  useEffect(() => {
    if (!isDirtyRef.current) {
      setFormDataState((prev) => ({ ...prev, ...settings }));
    }
  }, [settings]);

  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [error, setError] = useState('');

  const handleUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    folder: 'logos' | 'banners',
    targetKey: 'logo_url' | 'showroom_image_url'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be 5MB or smaller.');
      return;
    }
    setError('');
    if (folder === 'logos') setUploadingLogo(true);
    else setUploadingBanner(true);

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const res = await uploadImage(dataUrl, folder);
      if (folder === 'logos') setUploadingLogo(false);
      else setUploadingBanner(false);

      if (res.success && res.url) {
        isDirtyRef.current = true;
        if (targetKey === 'logo_url') {
          try {
            localStorage.removeItem('atlas_custom_logo_cleared');
          } catch {
            // Ignore storage failure
          }
        }
        setFormData((prev) => ({ ...prev, [targetKey]: res.url }));
      } else {
        setError(res.error || 'Upload failed');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    const res = await saveSettings(formData);
    setSaving(false);
    if (!res.success) {
      setError(res.error || 'Failed to save changes');
      return;
    }
    isDirtyRef.current = false;
    onSaved();
  };

  const themes = [
    { id: 'red', label: 'Black, Red & White', swatch: 'bg-[#DC2626]' },
    { id: 'emerald', label: 'Kigali Emerald', swatch: 'bg-emerald-600' },
    { id: 'indigo', label: 'Royal Indigo', swatch: 'bg-indigo-600' },
    { id: 'slate', label: 'Charcoal Black', swatch: 'bg-neutral-900' }
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-6 text-xs">
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-200 font-medium">
          {error}
        </div>
      )}

      {/* 1. Store Identity & Logo Upload */}
      <div className="p-6 rounded-2xl bg-[#111111] border border-[#262626] space-y-5">
        <div className="pb-3 border-b border-[#262626] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ImageIcon className="w-5 h-5 text-[#DC2626]" />
            <div>
              <h3 className="text-base font-bold text-white">Store Identity & Logo Upload</h3>
              <p className="text-[11px] text-slate-400">Upload your custom Store Logo, brand wordmark, and TIN details</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-4 p-4 rounded-xl bg-[#0A0A0A] border border-[#2A2A2A] flex flex-col items-center gap-3 text-center">
            {formData.logo_url ? (
              <img
                src={resolveLogoUrl(formData.logo_url)}
                alt="Store Logo"
                className="h-20 w-auto max-w-[180px] object-contain rounded-lg bg-black border border-neutral-800"
              />
            ) : (
              <div className="h-16 w-16 rounded-xl bg-gradient-to-tr from-[#DC2626] to-[#EF4444] flex items-center justify-center text-white font-black text-lg">
                AS
              </div>
            )}
            <div className="flex items-center gap-2">
              <label className="px-3 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingLogo ? 'Uploading...' : 'Upload Logo'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => handleUpload(e, 'logos', 'logo_url')}
                  className="hidden"
                />
              </label>
              {formData.logo_url && (
                <button
                  type="button"
                  onClick={() => {
                    try {
                      localStorage.setItem('atlas_custom_logo_cleared', '1');
                    } catch {
                      // Ignore storage failure
                    }
                    setFormData({ ...formData, logo_url: '' });
                  }}
                  className="p-1.5 rounded-lg bg-rose-950 text-rose-300 hover:bg-rose-900 cursor-pointer"
                  title="Remove custom logo"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="relative w-full">
              <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="url"
                value={formData.logo_url || ''}
                onChange={(e) => {
                  try {
                    localStorage.removeItem('atlas_custom_logo_cleared');
                  } catch {
                    // Ignore storage failure
                  }
                  setFormData({ ...formData, logo_url: e.target.value });
                }}
                placeholder="Or paste logo link (https://...)"
                className="w-full pl-8 pr-2.5 py-1.5 bg-[#111111] border border-[#2A2A2A] focus:border-[#DC2626] rounded-lg text-white placeholder:text-slate-500 text-[11px] focus:outline-none"
              />
            </div>
          </div>

          <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Business Legal Name</label>
              <input
                type="text"
                value={formData.business_name || ''}
                onChange={(e) => setFormData({ ...formData, business_name: e.target.value })}
                className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Owner Name & Brand Title</label>
              <input
                type="text"
                value={formData.owner_name || ''}
                onChange={(e) => setFormData({ ...formData, owner_name: e.target.value })}
                className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Header Brand Title</label>
              <input
                type="text"
                value={formData.logo_text || ''}
                onChange={(e) => setFormData({ ...formData, logo_text: e.target.value })}
                className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white font-bold"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Header Subtitle</label>
              <input
                type="text"
                value={formData.logo_subtext || ''}
                onChange={(e) => setFormData({ ...formData, logo_subtext: e.target.value })}
                className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-300 font-medium mb-1">RRA TIN Number</label>
              <input
                type="text"
                value={formData.tin_number || ''}
                onChange={(e) => setFormData({ ...formData, tin_number: e.target.value })}
                className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white font-mono"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. Store Address, Contacts & Payments */}
      <div className="p-6 rounded-2xl bg-[#111111] border border-[#262626] space-y-4">
        <div className="pb-3 border-b border-[#262626] flex items-center gap-2.5">
          <MapPin className="w-5 h-5 text-emerald-400" />
          <div>
            <h3 className="text-base font-bold text-white">Address, Showroom Hours & Payments</h3>
            <p className="text-[11px] text-slate-400">Updates footer, contact page, receipts, and WhatsApp order links live</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-slate-300 font-medium mb-1">Physical Address (Showroom & Warehouse)</label>
            <input
              type="text"
              value={formData.address || ''}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-medium mb-1">Opening Hours</label>
            <input
              type="text"
              value={formData.opening_hours || ''}
              onChange={(e) => setFormData({ ...formData, opening_hours: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-slate-300 font-medium mb-1">Primary Contact Phone</label>
            <input
              type="text"
              value={formData.phone || ''}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-medium mb-1">Secondary Contact Phone</label>
            <input
              type="text"
              value={formData.secondary_phone || ''}
              onChange={(e) => setFormData({ ...formData, secondary_phone: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-medium mb-1">WhatsApp Alert Number</label>
            <input
              type="text"
              value={formData.whatsapp || ''}
              onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-slate-300 font-medium mb-1">Primary Email</label>
            <input
              type="email"
              value={formData.email || ''}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-medium mb-1">Secondary Email</label>
            <input
              type="email"
              value={formData.secondary_email || ''}
              onChange={(e) => setFormData({ ...formData, secondary_email: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-medium mb-1">Instagram</label>
            <input
              type="text"
              value={formData.instagram || ''}
              onChange={(e) => setFormData({ ...formData, instagram: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-medium mb-1">X (Twitter)</label>
            <input
              type="text"
              value={formData.x_handle || ''}
              onChange={(e) => setFormData({ ...formData, x_handle: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-slate-300 font-medium mb-1">MTN MoMo Number</label>
            <input
              type="text"
              value={formData.momo_number || ''}
              onChange={(e) => setFormData({ ...formData, momo_number: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-medium mb-1">MoMo Account Name</label>
            <input
              type="text"
              value={formData.momo_name || ''}
              onChange={(e) => setFormData({ ...formData, momo_name: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-medium mb-1">Airtel Money Number</label>
            <input
              type="text"
              value={formData.airtel_number || ''}
              onChange={(e) => setFormData({ ...formData, airtel_number: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-slate-300 font-medium mb-1">Bank Account Details</label>
            <input
              type="text"
              value={formData.bank_account_info || ''}
              onChange={(e) => setFormData({ ...formData, bank_account_info: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-medium mb-1">Kigali Delivery Fee (RWF)</label>
            <input
              type="number"
              value={formData.delivery_fee_kigali || '2500'}
              onChange={(e) => setFormData({ ...formData, delivery_fee_kigali: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-medium mb-1">Upcountry Delivery Fee (RWF)</label>
            <input
              type="number"
              value={formData.delivery_fee_upcountry || '6000'}
              onChange={(e) => setFormData({ ...formData, delivery_fee_upcountry: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white font-mono"
            />
          </div>
        </div>
      </div>

      {/* 3. Frontend Appearance, Announcement & Sections */}
      <div className="p-6 rounded-2xl bg-[#111111] border border-[#262626] space-y-5">
        <div className="pb-3 border-b border-[#262626] flex items-center gap-2.5">
          <Palette className="w-5 h-5 text-sky-400" />
          <div>
            <h3 className="text-base font-bold text-white">Frontend Theme & Homepage Sections</h3>
            <p className="text-[11px] text-slate-400">Customize colors, top announcement bar, catalog titles, Deals section, and bottom features</p>
          </div>
        </div>

        {/* Theme Swatch */}
        <div className="space-y-2">
          <label className="block text-slate-300 font-medium">Storefront Accent Theme</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {themes.map((th) => (
              <button
                key={th.id}
                type="button"
                onClick={() => setFormData({ ...formData, theme_preset: th.id })}
                className={`p-3 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                  formData.theme_preset === th.id
                    ? 'border-[#DC2626] bg-[#1C1C1C] text-white'
                    : 'border-[#262626] bg-[#0A0A0A] text-slate-400 hover:text-white'
                }`}
              >
                <span className={`w-4 h-4 rounded-full shrink-0 ${th.swatch}`} />
                <span className="font-bold">{th.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Top Announcement Strip */}
        <div className="p-4 rounded-xl bg-[#0A0A0A] border border-[#262626] space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#DC2626]" />
              <span>Top Announcement Bar</span>
            </span>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.show_announcement === 'true'}
                onChange={(e) => setFormData({ ...formData, show_announcement: e.target.checked ? 'true' : 'false' })}
              />
              <span className="text-slate-300 font-semibold">Show above header</span>
            </label>
          </div>
          <input
            type="text"
            value={formData.announcement_text || ''}
            onChange={(e) => setFormData({ ...formData, announcement_text: e.target.value })}
            placeholder="Announcement banner text..."
            className="w-full px-3 py-2 bg-[#111111] border border-[#2A2A2A] rounded-lg text-white"
          />
        </div>

        {/* Catalog & Deals Copy */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-slate-300 font-medium mb-1">Catalog Badge</label>
            <input
              type="text"
              value={formData.catalog_badge || ''}
              onChange={(e) => setFormData({ ...formData, catalog_badge: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-medium mb-1">Catalog Heading</label>
            <input
              type="text"
              value={formData.catalog_title || ''}
              onChange={(e) => setFormData({ ...formData, catalog_title: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-medium mb-1">Catalog Subtitle</label>
            <input
              type="text"
              value={formData.catalog_subtitle || ''}
              onChange={(e) => setFormData({ ...formData, catalog_subtitle: e.target.value })}
              className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white"
            />
          </div>
        </div>

        {/* Deals of the Week Toggle & Text */}
        <div className="p-4 rounded-xl bg-[#0A0A0A] border border-[#262626] space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white flex items-center gap-1.5">
              <Layout className="w-4 h-4 text-[#DC2626]" />
              <span>Featured Deals Section</span>
            </span>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.show_deals_section !== 'false'}
                onChange={(e) => setFormData({ ...formData, show_deals_section: e.target.checked ? 'true' : 'false' })}
              />
              <span className="text-slate-300 font-semibold">Show on Homepage</span>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={formData.deals_badge || ''}
              onChange={(e) => setFormData({ ...formData, deals_badge: e.target.value })}
              placeholder="Deals badge text"
              className="px-3 py-2 bg-[#111111] border border-[#2A2A2A] rounded-lg text-white"
            />
            <input
              type="text"
              value={formData.deals_title || ''}
              onChange={(e) => setFormData({ ...formData, deals_title: e.target.value })}
              placeholder="Deals section title"
              className="px-3 py-2 bg-[#111111] border border-[#2A2A2A] rounded-lg text-white"
            />
            <input
              type="text"
              value={formData.deals_right_badge || ''}
              onChange={(e) => setFormData({ ...formData, deals_right_badge: e.target.value })}
              placeholder="Right badge text"
              className="px-3 py-2 bg-[#111111] border border-[#2A2A2A] rounded-lg text-white"
            />
          </div>
        </div>

        {/* Bottom 4 Features Banner */}
        <div className="p-4 rounded-xl bg-[#0A0A0A] border border-[#262626] space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white">Bottom Store Features Banner</span>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.show_features_banner !== 'false'}
                onChange={(e) => setFormData({ ...formData, show_features_banner: e.target.checked ? 'true' : 'false' })}
              />
              <span className="text-slate-300 font-semibold">Show on Homepage</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[1, 2, 3, 4].map((num) => (
              <div key={num} className="p-2.5 rounded-lg bg-[#111111] border border-[#262626] grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={formData[`feature_${num}_title`] || ''}
                  onChange={(e) => setFormData({ ...formData, [`feature_${num}_title`]: e.target.value })}
                  placeholder={`Feature ${num} title`}
                  className="px-2.5 py-1.5 bg-[#0A0A0A] border border-[#2A2A2A] rounded text-white font-semibold"
                />
                <input
                  type="text"
                  value={formData[`feature_${num}_sub`] || ''}
                  onChange={(e) => setFormData({ ...formData, [`feature_${num}_sub`]: e.target.value })}
                  placeholder={`Feature ${num} subtext`}
                  className="px-2.5 py-1.5 bg-[#0A0A0A] border border-[#2A2A2A] rounded text-slate-300"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Showroom Photo, About Text, Footer & Authorized Admin Gmails */}
      <div className="p-6 rounded-2xl bg-[#111111] border border-[#262626] space-y-4">
        <div className="pb-3 border-b border-[#262626] flex items-center gap-2.5">
          <Shield className="w-5 h-5 text-purple-400" />
          <div>
            <h3 className="text-base font-bold text-white">Showroom Page, Footer & Admin Gmail Access</h3>
            <p className="text-[11px] text-slate-400">Edit About Showroom photo/copy, Footer description, and authorized Admin @gmail.com emails</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-4 space-y-2">
            <img
              src={resolveAssetUrl(formData.showroom_image_url || '/assets/images/hero_storefront_1792661874567.jpg')}
              alt="Showroom"
              className="w-full h-28 object-cover rounded-xl border border-[#2A2A2A]"
            />
            <label className="w-full py-1.5 px-3 rounded-lg bg-[#1C1C1C] hover:bg-[#262626] border border-[#2B436B] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>{uploadingBanner ? 'Uploading...' : 'Upload Showroom Photo'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => handleUpload(e, 'banners', 'showroom_image_url')}
                className="hidden"
              />
            </label>
            <div className="relative">
              <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="url"
                value={formData.showroom_image_url || ''}
                onChange={(e) => setFormData({ ...formData, showroom_image_url: e.target.value })}
                placeholder="Or paste image link (https://...)"
                className="w-full pl-8 pr-2.5 py-1.5 bg-[#0A0A0A] border border-[#2A2A2A] focus:border-[#DC2626] rounded-lg text-white placeholder:text-slate-500 text-[11px] focus:outline-none"
              />
            </div>
          </div>

          <div className="md:col-span-8 space-y-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1">About Showroom Mission Text</label>
              <textarea
                rows={2}
                value={formData.about_mission || ''}
                onChange={(e) => setFormData({ ...formData, about_mission: e.target.value })}
                className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Footer Brand Summary</label>
              <textarea
                rows={2}
                value={formData.footer_description || ''}
                onChange={(e) => setFormData({ ...formData, footer_description: e.target.value })}
                className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Authorized Admin Gmail Accounts (comma-separated)</label>
              <input
                type="text"
                value={formData.admin_emails || ''}
                onChange={(e) => setFormData({ ...formData, admin_emails: e.target.value })}
                className="w-full px-3 py-2 bg-[#0A0A0A] border border-[#2A2A2A] rounded-lg text-white font-mono"
              />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-[#262626] flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-extrabold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Publishing Frontend Changes...' : 'Save & Publish All Settings'}</span>
          </button>
        </div>
      </div>
    </form>
  );
};
