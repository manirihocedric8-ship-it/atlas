import crypto from 'node:crypto';
import {
  getHeader,
  jsonResponse,
  parseJsonBody,
  safeEqualText,
  type NetlifyEvent,
  type NetlifyResponse
} from '../lib/common.ts';
import {
  findPaymentTransaction,
  updatePaymentTransactionStatus
} from '../lib/supabaseServer.ts';

export const handler = async (event: NetlifyEvent): Promise<NetlifyResponse> => {
  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' });
  }

  const rawBody = event.isBase64Encoded && event.body
    ? Buffer.from(event.body, 'base64').toString('utf8')
    : event.body || '';
  const body = parseJsonBody(event);
  if (!body) {
    return jsonResponse(400, { error: 'Invalid JSON payload' });
  }

  const flwHash = getHeader(event, 'verif-hash');
  const expectedFlw = (process.env.FLW_WEBHOOK_HASH || '').trim();
  const paypackSig = getHeader(event, 'x-paypack-signature');
  const expectedPaypackSecret = (process.env.PAYPACK_WEBHOOK_SECRET || '').trim();

  let verified = false;
  if (expectedFlw && flwHash && safeEqualText(flwHash, expectedFlw)) {
    verified = true;
  } else if (expectedPaypackSecret && paypackSig) {
    const computed = crypto
      .createHmac('sha256', expectedPaypackSecret)
      .update(rawBody || JSON.stringify(body))
      .digest('base64');
    if (safeEqualText(paypackSig, computed)) {
      verified = true;
    }
  }

  if (!verified) {
    return jsonResponse(401, { error: 'Invalid Mobile Money webhook signature' });
  }

  const ref = String(body.data?.tx_ref || body.data?.ref || body.ref || '').trim();
  const rawState = String(body.data?.status || body.status || '').toLowerCase();
  if (!ref) {
    return jsonResponse(400, { error: 'Missing transaction reference' });
  }

  const tx = await findPaymentTransaction(ref);
  if (!tx) {
    return jsonResponse(404, { error: 'Transaction not found' });
  }

  let nextStatus: 'PENDING' | 'SUCCESSFUL' | 'FAILED' = tx.status;
  if (rawState === 'successful' || rawState === 'success') {
    nextStatus = 'SUCCESSFUL';
  } else if (rawState === 'failed' || rawState === 'cancelled' || rawState === 'rejected') {
    nextStatus = 'FAILED';
  }

  if (nextStatus !== tx.status) {
    await updatePaymentTransactionStatus(tx.reference, nextStatus);
  }

  return jsonResponse(200, { received: true, status: nextStatus });
};
