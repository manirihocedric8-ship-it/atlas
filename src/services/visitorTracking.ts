import {
  collection,
  doc,
  setDoc,
  getDocs,
  getDoc,
  query,
  limit,
  increment
} from 'firebase/firestore';
import { db, logFirestoreWarning, OperationType } from '../firebase.ts';

export interface PageViewPayload {
  visitor_id: string;
  session_id: string;
  page_url: string;
  page_title: string;
  device_type: 'mobile' | 'desktop' | 'tablet';
  referrer: string;
  timestamp: string;
}

export interface VisitorAnalyticsSummary {
  total_views: number;
  unique_visitors: number;
  today_views: number;
  today_visitors: number;
  active_now: number;
  hourly_today: { hour: string; views: number; visitors: number }[];
  top_pages: { page_url: string; page_title: string; views: number; visitors: number }[];
  recent_views: {
    id: string;
    visitor_id: string;
    session_id: string;
    page_url: string;
    page_title: string;
    device_type: string;
    referrer: string;
    created_at: string;
  }[];
  seven_day_trend: { date: string; views: number; visitors: number }[];
}

export function getVisitorId(): string {
  if (typeof window === 'undefined') return 'server_visitor';
  try {
    let vid = localStorage.getItem('atlas_visitor_id');
    if (!vid) {
      vid = `vis_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 8)}`;
      localStorage.setItem('atlas_visitor_id', vid);
    }
    return vid;
  } catch {
    return `vis_temp_${Math.random().toString(36).substring(2, 8)}`;
  }
}

export function getSessionId(): string {
  if (typeof window === 'undefined') return 'server_session';
  try {
    let sid = sessionStorage.getItem('atlas_session_id');
    if (!sid) {
      sid = `sess_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
      sessionStorage.setItem('atlas_session_id', sid);
    }
    return sid;
  } catch {
    return `sess_temp_${Math.random().toString(36).substring(2, 6)}`;
  }
}

export function getDeviceType(): 'mobile' | 'desktop' | 'tablet' {
  if (typeof window === 'undefined') return 'desktop';
  const ua = navigator.userAgent;
  if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) return 'tablet';
  if (/Mobile|Android|iP(hone|od)|IEMobile|BlackBerry|Kindle|Silk-Accelerated|(hpw|web)OS|Opera M(obi|ini)/.test(ua)) {
    return 'mobile';
  }
  return 'desktop';
}

export async function trackPageView(pageUrl?: string, pageTitle?: string): Promise<void> {
  if (typeof window === 'undefined') return;
  const visitorId = getVisitorId();
  const sessionId = getSessionId();
  const url = pageUrl || window.location.pathname || '/';
  const title = pageTitle || document.title || 'Atlas Store Kigali';
  const device = getDeviceType();
  let referrer = 'direct';
  try {
    referrer = document.referrer ? new URL(document.referrer, window.location.origin).hostname : 'direct';
  } catch {
    referrer = 'direct';
  }
  const now = new Date().toISOString();
  const dateStr = now.split('T')[0];
  const viewId = `view-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  try {
    await setDoc(doc(db, 'page_views', viewId), {
      id: viewId,
      visitor_id: visitorId,
      session_id: sessionId,
      page_url: url,
      page_title: title,
      device_type: device,
      referrer,
      date_str: dateStr,
      created_at: now
    });
    await setDoc(
      doc(db, 'visitor_stats', 'global'),
      {
        total_views: increment(1),
        last_active_at: now,
        updated_at: now
      },
      { merge: true }
    );
  } catch (err) {
    logFirestoreWarning(err, OperationType.WRITE, 'page_views');
  }
}

export async function fetchVisitorAnalyticsSummary(): Promise<VisitorAnalyticsSummary | null> {
  try {
    const [statSnap, viewsSnap] = await Promise.all([
      getDoc(doc(db, 'visitor_stats', 'global')),
      getDocs(query(collection(db, 'page_views'), limit(300)))
    ]);

    const views = viewsSnap.docs
      .map((d) => d.data() as any)
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());

    const todayStr = new Date().toISOString().split('T')[0];
    const activeCutoff = Date.now() - 10 * 60 * 1000;

    const uniqueAll = new Set(views.map((v) => v.visitor_id));
    const todayViews = views.filter((v) => String(v.created_at || '').startsWith(todayStr));
    const uniqueToday = new Set(todayViews.map((v) => v.visitor_id));
    const activeSet = new Set(
      views.filter((v) => new Date(v.created_at || 0).getTime() >= activeCutoff).map((v) => v.visitor_id)
    );

    const hourlyMap = new Map<string, { views: number; visitors: Set<string> }>();
    for (const v of todayViews) {
      const hour = String(new Date(v.created_at || 0).getHours()).padStart(2, '0') + ':00';
      const entry = hourlyMap.get(hour) || { views: 0, visitors: new Set<string>() };
      entry.views++;
      entry.visitors.add(v.visitor_id);
      hourlyMap.set(hour, entry);
    }

    const pageMap = new Map<string, { page_title: string; views: number; visitors: Set<string> }>();
    for (const v of views) {
      const key = v.page_url || '/';
      const entry = pageMap.get(key) || { page_title: v.page_title || key, views: 0, visitors: new Set<string>() };
      entry.views++;
      entry.visitors.add(v.visitor_id);
      pageMap.set(key, entry);
    }

    const trendMap = new Map<string, { views: number; visitors: Set<string> }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000).toISOString().split('T')[0];
      trendMap.set(d, { views: 0, visitors: new Set<string>() });
    }
    for (const v of views) {
      const d = String(v.created_at || '').split('T')[0];
      const entry = trendMap.get(d);
      if (entry) {
        entry.views++;
        entry.visitors.add(v.visitor_id);
      }
    }

    const storedTotal = statSnap.exists() ? Number(statSnap.data()?.total_views) || 0 : 0;

    return {
      total_views: Math.max(storedTotal, views.length),
      unique_visitors: uniqueAll.size,
      today_views: todayViews.length,
      today_visitors: uniqueToday.size,
      active_now: activeSet.size,
      hourly_today: Array.from(hourlyMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([hour, s]) => ({ hour, views: s.views, visitors: s.visitors.size })),
      top_pages: Array.from(pageMap.entries())
        .map(([page_url, s]) => ({
          page_url,
          page_title: s.page_title,
          views: s.views,
          visitors: s.visitors.size
        }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 8),
      recent_views: views.slice(0, 25).map((v, idx) => ({
        id: v.id || `view-${idx}`,
        visitor_id: v.visitor_id || '',
        session_id: v.session_id || '',
        page_url: v.page_url || '/',
        page_title: v.page_title || '',
        device_type: v.device_type || 'desktop',
        referrer: v.referrer || 'direct',
        created_at: v.created_at || ''
      })),
      seven_day_trend: Array.from(trendMap.entries()).map(([date, s]) => ({
        date,
        views: s.views,
        visitors: s.visitors.size
      }))
    };
  } catch (err) {
    logFirestoreWarning(err, OperationType.LIST, 'page_views');
    return null;
  }
}

export function playCartAlertChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now);
    gain1.gain.setValueAtTime(0.15, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.25);
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(880, now + 0.12);
    gain2.gain.setValueAtTime(0.2, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.5);
  } catch {
    // Ignore audio context errors
  }
}

export function generateWhatsAppCartAlertUrl(
  productName: string,
  price: number,
  quantity: number = 1,
  totalAmount?: number,
  sessionInfo?: string,
  whatsappNumber?: string
): string {
  const rawPhone = (whatsappNumber || '250784712373').replace(/[^0-9]/g, '');
  const adminPhone = rawPhone.startsWith('250') ? rawPhone : `250${rawPhone.replace(/^0/, '')}`;
  const total = totalAmount || price * quantity;
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const message = [
    `🛒 *ATLAS STORE LTD — CART NOTIFICATION* 🛒`,
    ``,
    `A customer just added an item to their shopping cart on your website:`,
    `📦 *Item:* ${productName}`,
    `💵 *Price:* ${price.toLocaleString()} RWF`,
    `🔢 *Quantity:* ${quantity} unit(s)`,
    `💰 *Subtotal:* ${total.toLocaleString()} RWF`,
    `📍 *Showroom:* Kigali - Nyarugenge / Cartier Mateus, Honest Alcade Legacy Mateus Bldg, F1 Room 04`,
    `🕒 *Time:* ${time}`,
    sessionInfo ? `👤 *Session:* ${sessionInfo}` : '',
    ``,
    `📞 *Contacts:* 0784712373 / 0787392648`
  ].filter(Boolean).join('\n');
  return `https://wa.me/${adminPhone}?text=${encodeURIComponent(message)}`;
}

export function playOrderAlertChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.11;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.35);
    });
  } catch {
    // Ignore audio context errors
  }
}

export async function requestWebNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'default';
  }
}

export function triggerWebBrowserNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, { body, tag: 'atlas-store-order-alert' });
  } catch {
    // Ignore browser notification errors in restricted iframes
  }
}

function normalizeRwandaWhatsApp(phone?: string): string {
  const digits = (phone || '250784712373').replace(/[^0-9]/g, '');
  if (!digits) return '250784712373';
  if (digits.startsWith('250')) return digits;
  return `250${digits.replace(/^0/, '')}`;
}

export function generateWhatsAppOrderAlertUrl(
  details: {
    orderNumber: string;
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    deliveryAddress?: string;
    district?: string;
    productSummary: string;
    totalAmount: number;
    paymentMethod: string;
  },
  adminWhatsappNumber?: string
): string {
  const adminPhone = normalizeRwandaWhatsApp(adminWhatsappNumber || '0784712373');
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const message = [
    `🛍️ *ATLAS STORE LTD — NEW CLIENT ORDER* 🛍️`,
    ``,
    `🧾 *Order No:* ${details.orderNumber}`,
    `👤 *Client:* ${details.customerName}`,
    `📞 *Phone:* ${details.customerPhone}`,
    details.customerEmail ? `✉️ *Email:* ${details.customerEmail}` : '',
    `📍 *Delivery:* ${details.deliveryAddress || 'Kigali'}${details.district ? ` (${details.district})` : ''}`,
    `📦 *Items:* ${details.productSummary}`,
    `💳 *Payment:* ${details.paymentMethod.toUpperCase()}`,
    `💰 *Total Amount:* ${Number(details.totalAmount || 0).toLocaleString()} RWF`,
    `🕒 *Time:* ${time}`,
    ``,
    `Please confirm and dispatch from Cartier Mateus Showroom.`
  ].filter(Boolean).join('\n');
  return `https://wa.me/${adminPhone}?text=${encodeURIComponent(message)}`;
}

export function generateWhatsAppCustomerTrackingUrl(details: {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  trackingStage: string;
  totalAmount: number;
  deliveryAddress?: string;
  trackingNotes?: string;
}): string {
  const clientPhone = normalizeRwandaWhatsApp(details.customerPhone);
  const stageLabels: Record<string, string> = {
    pending: 'Pending Confirmation at Atlas Store Ltd',
    order_placed: 'Pending Confirmation at Atlas Store Ltd',
    confirmed: 'Confirmed by Atlas Store Ltd',
    preparing: 'Preparing & Packing Your Order',
    out_for_delivery: 'Out for Delivery to Your Location',
    delivered: 'Delivered & Completed',
    cancelled: 'Cancelled'
  };
  const stageText = stageLabels[details.trackingStage] || details.trackingStage;
  const message = [
    `Hello ${details.customerName}, thank you for ordering from *Atlas Store Ltd (Chez Lambert)*!`,
    ``,
    `🧾 *Order:* ${details.orderNumber}`,
    `🚚 *Current Status:* ${stageText}`,
    details.deliveryAddress ? `📍 *Destination:* ${details.deliveryAddress}` : '',
    `💰 *Total:* ${Number(details.totalAmount || 0).toLocaleString()} RWF`,
    details.trackingNotes ? `📝 *Update Note:* ${details.trackingNotes}` : '',
    ``,
    `Need help? Call or WhatsApp us on 0784712373 / 0787392648.`
  ].filter(Boolean).join('\n');
  return `https://wa.me/${clientPhone}?text=${encodeURIComponent(message)}`;
}
