import crypto from 'node:crypto';
import {
  calculateCartDelivery,
  getCheckoutDeliveryConfig,
  validateRwandanMobile
} from '../../src/utils/deliveryCalculator.ts';
import {
  jsonResponse,
  parseJsonBody,
  type NetlifyEvent,
  type NetlifyResponse
} from '../lib/common.ts';
import {
  detectGatewayConfig,
  fetchSupabaseRow,
  fetchSupabaseSettingsMap,
  insertPaymentTransaction
} from '../lib/supabaseServer.ts';

export const handler = async (event: NetlifyEvent): Promise<NetlifyResponse> => {
  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' });
  }

  const body = parseJsonBody(event);
  if (!body) {
    return jsonResponse(400, { error: 'Invalid JSON body.' });
  }

  if ('pin' in body || 'momo_pin' in body || 'momoPin' in body) {
    return jsonResponse(400, {
      error: 'Security violation: Mobile Money PIN must never be submitted or stored.'
    });
  }

  const {
    payment_method,
    phone,
    items,
    district,
    sector,
    latitude,
    longitude,
    discount_amount
  } = body;

  const method: 'momo' | 'airtel' = payment_method === 'airtel' ? 'airtel' : 'momo';
  const phoneCheck = validateRwandanMobile(String(phone || ''));
  if (!phoneCheck.valid) {
    return jsonResponse(400, {
      error: phoneCheck.error || 'Valid Rwandan mobile number required.'
    });
  }

  const gw = detectGatewayConfig();
  if (!gw.configured || !gw.provider) {
    return jsonResponse(503, {
      gatewayConfigured: false,
      error:
        'Live automatic Mobile Money payment prompts require configured merchant API credentials in Netlify Environment Variables. Please use "Or pay manually" below or select Cash on Delivery.'
    });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return jsonResponse(400, { error: 'Cart items are required to initiate payment.' });
  }

  try {
    // Compute authoritative product pricing & delivery settings directly from Supabase
    const settingsMap = await fetchSupabaseSettingsMap();
    const config = getCheckoutDeliveryConfig(settingsMap);

    let subtotal = 0;
    const resolvedItems: Array<{ product: any; quantity: number }> = [];
    for (const item of items) {
      const prodId = String(item?.product_id || '').trim();
      if (!prodId) return jsonResponse(400, { error: 'Invalid product ID in cart.' });
      const prod = await fetchSupabaseRow(
        'products',
        'id',
        prodId,
        'id,name,selling_price,category_id,category_name'
      );
      if (!prod) {
        return jsonResponse(400, { error: 'Selected product is unavailable.' });
      }
      const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
      subtotal += Math.round(Number(prod.selling_price) || 0) * qty;
      resolvedItems.push({ product: prod, quantity: qty });
    }

    const delivery = calculateCartDelivery({
      items: resolvedItems,
      district: String(district || ''),
      sector: String(sector || ''),
      latitude: typeof latitude === 'number' ? latitude : null,
      longitude: typeof longitude === 'number' ? longitude : null,
      config
    });

    if (delivery.isOutsideKigali) {
      return jsonResponse(400, {
        error: 'Automatic payment is not available outside Kigali. Please use WhatsApp quotation.'
      });
    }

    const discount = Math.max(0, Math.round(Number(discount_amount) || 0));
    const amountRwf = Math.max(100, subtotal - discount + delivery.totalDeliveryFee);
    const reference = `ATL-PAY-${Date.now()}-${crypto
      .randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;

    let providerTxId: string | null = null;
    if (gw.provider === 'paypack') {
      const authRes = await fetch('https://payments.paypack.rw/api/auth/agents/authorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: process.env.PAYPACK_CLIENT_ID,
          client_secret: process.env.PAYPACK_CLIENT_SECRET
        })
      });
      const authJson = (await authRes.json()) as any;
      if (!authRes.ok || !authJson?.access) {
        throw new Error(authJson?.message || 'Paypack authentication failed');
      }
      const cashinRes = await fetch('https://payments.paypack.rw/api/transactions/cashin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authJson.access}`,
          'X-Webhook-Mode':
            process.env.CONTEXT === 'production' || process.env.NODE_ENV === 'production'
              ? 'production'
              : 'development'
        },
        body: JSON.stringify({
          amount: amountRwf,
          number: phoneCheck.local
        })
      });
      const cashinJson = (await cashinRes.json()) as any;
      if (!cashinRes.ok || !cashinJson?.ref) {
        throw new Error(
          cashinJson?.message || 'Failed to push Mobile Money prompt via Paypack'
        );
      }
      providerTxId = String(cashinJson.ref);
    } else if (gw.provider === 'flutterwave') {
      const appUrl = (
        process.env.URL ||
        process.env.APP_URL ||
        'https://atlastore.netlify.app'
      ).replace(/\/+$/, '');
      const flwRes = await fetch(
        'https://api.flutterwave.com/v3/charges?type=mobile_money_rwanda',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`
          },
          body: JSON.stringify({
            tx_ref: reference,
            amount: amountRwf,
            currency: 'RWF',
            network: method === 'airtel' ? 'AIRTEL' : 'MTN',
            email: settingsMap.email || 'atlasstoreltd@gmail.com',
            phone_number: phoneCheck.local,
            fullname: 'Atlas Store Customer',
            redirect_url: `${appUrl}/checkout`
          })
        }
      );
      const flwJson = (await flwRes.json()) as any;
      if (!flwRes.ok || flwJson?.status !== 'success') {
        throw new Error(
          flwJson?.message || 'Flutterwave Rwanda Mobile Money request failed'
        );
      }
      providerTxId = String(flwJson?.data?.id || reference);
    } else {
      throw new Error(`Gateway provider "${gw.provider}" is not active.`);
    }

    await insertPaymentTransaction({
      reference,
      provider: gw.provider,
      payment_method: method,
      phone: phoneCheck.local,
      amount: amountRwf,
      status: 'PENDING',
      provider_tx_id: providerTxId
    });

    return jsonResponse(201, {
      success: true,
      gatewayConfigured: true,
      provider: gw.provider,
      reference,
      provider_tx_id: providerTxId,
      amount: amountRwf,
      phone: phoneCheck.local,
      status: 'PENDING'
    });
  } catch (err: any) {
    return jsonResponse(502, {
      gatewayConfigured: true,
      error: err?.message || 'Could not initiate Mobile Money payment prompt'
    });
  }
};
