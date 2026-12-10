import { collection, addDoc, doc, setDoc, increment, getDoc } from 'firebase/firestore';
import { db } from '../firebase.ts';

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

/**
 * Gets or initializes persistent visitor ID for the device
 */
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

/**
 * Gets or initializes session ID (resets when browser tab closes)
 */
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

/**
 * Detect client device type
 */
export function getDeviceType(): 'mobile' | 'desktop' | 'tablet' {
  if (typeof window === 'undefined') return 'desktop';
  const ua = navigator.userAgent;
  if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) {
    return 'tablet';
  }
  if (/Mobile|Android|iP(hone|od)|IEMobile|BlackBerry|Kindle|Silk-Accelerated|(hpw|web)OS|Opera M(obi|ini)/.test(ua)) {
    return 'mobile';
  }
  return 'desktop';
}

/**
 * Track page view in both backend and Firebase Firestore
 */
export async function trackPageView(pageUrl?: string, pageTitle?: string): Promise<void> {
  if (typeof window === 'undefined') return;

  const visitorId = getVisitorId();
  const sessionId = getSessionId();
  const url = pageUrl || window.location.pathname || '/';
  const title = pageTitle || document.title || 'Atlas Store Kigali';
  const device = getDeviceType();
  const referrer = document.referrer ? new URL(document.referrer, window.location.origin).hostname : 'direct';
  const timestamp = new Date().toISOString();

  // 1. Send to Backend API
  try {
    fetch('/api/analytics/track-visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        visitor_id: visitorId,
        session_id: sessionId,
        page_url: url,
        page_title: title,
        device_type: device,
        referrer
      })
    }).catch(() => {});
  } catch {
    // Ignore network errors
  }

  // 2. Persist to Firestore
  try {
    const viewRef = collection(db, 'page_views');
    await addDoc(viewRef, {
      visitor_id: visitorId,
      session_id: sessionId,
      page_url: url,
      page_title: title,
      device_type: device,
      referrer,
      created_at: timestamp
    });

    // Update global aggregate counters in Firestore
    const statDocRef = doc(db, 'visitor_stats', 'global');
    await setDoc(statDocRef, {
      total_views: increment(1),
      last_active_at: timestamp,
      updated_at: timestamp
    }, { merge: true });
  } catch (e) {
    // Non-blocking firestore sync
    console.debug('Firestore view track notice:', e);
  }
}

/**
 * Fetch Visitor Analytics Summary for Admin Dashboard
 */
export async function fetchVisitorAnalyticsSummary(): Promise<VisitorAnalyticsSummary | null> {
  try {
    const res = await fetch('/api/analytics/visitors-summary');
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('Failed to load visitor analytics from server:', err);
  }
  return null;
}

/**
 * Plays an audible notification chime via Web Audio API
 * Generates an instant high-fidelity 2-tone chime (587Hz -> 880Hz) without needing external audio files
 */
export function playCartAlertChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;

    // Tone 1: High crisp D5 (587.33 Hz)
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

    // Tone 2: Bright harmonic A5 (880 Hz)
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
  } catch (e) {
    console.debug('Web Audio chime notice:', e);
  }
}

/**
 * Generates a pre-formatted WhatsApp link for notifying the Admin (0784712373)
 */
export function generateWhatsAppCartAlertUrl(
  productName: string,
  price: number,
  quantity: number = 1,
  totalAmount?: number,
  sessionInfo?: string,
  whatsappNumber?: string
): string {
  const rawPhone = (whatsappNumber || '250784712373').replace(/[^0-9]/g, '');
  const adminPhone = rawPhone.startsWith('250')
    ? rawPhone
    : `250${rawPhone.replace(/^0/, '')}`;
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

/**
 * Plays a crisp 3-tone alert chime when a new client order arrives
 */
export function playOrderAlertChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5
    notes.forEach((freq, idx) => {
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
    new Notification(title, {
      body,
      tag: 'atlas-store-order-alert'
    });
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
  ]
    .filter(Boolean)
    .join('\n');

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
    order_placed: 'Order Received & Queued',
    confirmed: 'Confirmed & Being Packed at Atlas Store Ltd',
    out_for_delivery: 'Out for Delivery to your Location',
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
  ]
    .filter(Boolean)
    .join('\n');

  return `https://wa.me/${clientPhone}?text=${encodeURIComponent(message)}`;
}

