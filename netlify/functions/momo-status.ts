import { jsonResponse, type NetlifyEvent, type NetlifyResponse } from '../lib/common.ts';
import {
  findPaymentTransaction,
  updatePaymentTransactionStatus
} from '../lib/supabaseServer.ts';

function extractReference(event: NetlifyEvent): string {
  const fromQuery = event.queryStringParameters?.reference;
  if (fromQuery && fromQuery.trim()) return fromQuery.trim();
  const rawPath = event.path || '';
  const match = rawPath.match(/\/status\/([^/?#]+)/);
  if (match?.[1]) {
    try {
      return decodeURIComponent(match[1]).trim();
    } catch {
      return match[1].trim();
    }
  }
  return '';
}

export const handler = async (event: NetlifyEvent): Promise<NetlifyResponse> => {
  if (event.httpMethod !== 'GET') {
    return jsonResponse(405, { error: 'Method not allowed' });
  }

  const reference = extractReference(event);
  if (!reference || reference.length > 128) {
    return jsonResponse(400, { error: 'Valid payment reference is required' });
  }

  const tx = await findPaymentTransaction(reference);
  if (!tx) {
    return jsonResponse(404, { error: 'Payment reference not found' });
  }

  if (tx.status === 'SUCCESSFUL' || tx.status === 'FAILED') {
    return jsonResponse(200, {
      reference: tx.reference,
      status: tx.status,
      amount: tx.amount,
      provider: tx.provider
    });
  }

  let nextStatus: 'PENDING' | 'SUCCESSFUL' | 'FAILED' = tx.status;

  try {
    if (
      tx.provider === 'paypack' &&
      process.env.PAYPACK_CLIENT_ID &&
      process.env.PAYPACK_CLIENT_SECRET &&
      tx.provider_tx_id
    ) {
      const authRes = await fetch('https://payments.paypack.rw/api/auth/agents/authorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: process.env.PAYPACK_CLIENT_ID,
          client_secret: process.env.PAYPACK_CLIENT_SECRET
        })
      });
      const authJson = (await authRes.json()) as any;
      if (authRes.ok && authJson?.access) {
        const findRes = await fetch(
          `https://payments.paypack.rw/api/transactions/find/${encodeURIComponent(
            tx.provider_tx_id
          )}`,
          { headers: { Authorization: `Bearer ${authJson.access}` } }
        );
        const findJson = (await findRes.json()) as any;
        const pStatus = String(findJson?.status || '').toLowerCase();
        if (pStatus === 'successful' || pStatus === 'success') {
          nextStatus = 'SUCCESSFUL';
        } else if (pStatus === 'failed' || pStatus === 'rejected') {
          nextStatus = 'FAILED';
        }
      }
    } else if (tx.provider === 'flutterwave' && process.env.FLW_SECRET_KEY) {
      const vRes = await fetch(
        `https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(
          tx.reference
        )}`,
        { headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}` } }
      );
      const vJson = (await vRes.json()) as any;
      const fStatus = String(vJson?.data?.status || '').toLowerCase();
      if (
        fStatus === 'successful' &&
        Number(vJson?.data?.amount) >= Number(tx.amount) &&
        vJson?.data?.currency === 'RWF'
      ) {
        nextStatus = 'SUCCESSFUL';
      } else if (fStatus === 'failed' || fStatus === 'cancelled') {
        nextStatus = 'FAILED';
      }
    }
  } catch {
    // Keep PENDING on transient upstream failure
  }

  if (nextStatus !== tx.status) {
    await updatePaymentTransactionStatus(tx.reference, nextStatus);
  }

  return jsonResponse(200, {
    reference: tx.reference,
    status: nextStatus,
    amount: tx.amount,
    provider: tx.provider
  });
};
