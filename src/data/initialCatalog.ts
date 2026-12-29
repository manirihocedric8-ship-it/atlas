import { Product, Category, BusinessSettings } from '../types/index.ts';

export const initialCategories: Category[] = [
  {
    id: 'cat-kitchen',
    name: 'Kitchen & Cooking',
    slug: 'kitchen-cooking',
    description: 'Electric induction cookers, espresso machines, blenders, egg pans, and refrigeration',
    created_at: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'cat-commercial',
    name: 'Gas & Commercial Equipment',
    slug: 'gas-commercial',
    description: '12kg LPG gas cylinders, 40kg digital balances, precision scales, and cordless carwash sprayers',
    created_at: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'cat-home',
    name: 'Home Living & Utility',
    slug: 'home-utility',
    description: 'Steam irons, folding ironing boards, durable plastic armchairs, and TV stand consoles',
    created_at: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'cat-electronics',
    name: 'Electronics & Lighting',
    slug: 'electronics-lighting',
    description: 'Surge extension cables, smart LED bulbs, 360° WiFi PTZ CCTV cameras, and boombox speakers',
    created_at: '2026-01-01T00:00:00.000Z'
  }
];

export const initialProducts: Product[] = [];

export const initialSettings: BusinessSettings = {
  business_name: 'Atlas Store Ltd',
  store_name: 'Atlas Store Ltd',
  owner_name: 'Mwizerwa Lambert (Chez Lambert Wamamaye ku Kiranguzo)',
  logo_text: 'ATLAS STORE LTD',
  logo_subtext: 'CHEZ LAMBERT WAMAMAYE KU KIRANGUZO',
  logo_url: '/assets/aistudio/wamamaye__924203cf.jpeg',
  theme_preset: 'red',
  tagline: 'Your Trusted Hardware, Kitchenware & Home Appliances Store',
  phone: '0784712373',
  secondary_phone: '0787392648',
  whatsapp: '0784712373',
  callhelp: '0784712373',
  email: 'atlasstoreltd@gmail.com',
  secondary_email: 'lambertmwizerwa95@gmail.com',
  instagram: 'atlas store ltd',
  x_handle: 'altlas store ltd',
  address: 'Kigali - Nyarugenge / Cartier Mateus, Honest Alcade Legacy Mateus Building, F1 Room 04',
  city: 'Kigali',
  country: 'Rwanda',
  currency: 'RWF',
  opening_hours: 'Mon - Sat: 8:00 AM - 8:00 PM | Sun: 10:00 AM - 5:00 PM',
  momo_merchant_code: '*182*8*1*0784712373#',
  momo_number: '0784712373',
  momo_name: 'Mwizerwa Lambert / Atlas Store Ltd',
  airtel_number: '0784712373',
  airtel_name: 'Mwizerwa Lambert',
  feature_2_sub: '(MTN MoMo: 0784712373 / 0787392648)',
  feature_4_title: 'Mateus Showroom Kigali',
  feature_4_sub: '(Cartier Mateus · Legacy Mateus Bldg F1 Room 04)',
  delivery_fee_kigali: '2500',
  delivery_fee_upcountry: '6000',
  delivery_free_radius_km: '3',
  delivery_per_km_rate: '300',
  delivery_zone_fees_json: '{}',
  admin_emails: 'atlasstoreltd@gmail.com, lambertmwizerwa95@gmail.com, xedrixhuzo@gmail.com'
};

