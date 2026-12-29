import supabaseConfigDefaults from '../../supabase-config.json' with { type: 'json' };

export function getSupabaseUrl(): string {
  return (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    supabaseConfigDefaults.url ||
    ''
  )
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

export function getSupabaseProjectId(): string {
  return (
    process.env.SUPABASE_PROJECT_ID ||
    supabaseConfigDefaults.projectId ||
    ''
  ).trim();
}

export function getSupabaseServiceKey(): string {
  return (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
}

export function getSupabaseReadKey(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    supabaseConfigDefaults.publishableKey ||
    ''
  ).trim();
}

export function detectGatewayConfig(): {
  configured: boolean;
  provider: 'paypack' | 'flutterwave' | null;
} {
  if (process.env.PAYPACK_CLIENT_ID && process.env.PAYPACK_CLIENT_SECRET) {
    return { configured: true, provider: 'paypack' };
  }
  if (process.env.FLW_SECRET_KEY) {
    return { configured: true, provider: 'flutterwave' };
  }
  return { configured: false, provider: null };
}

export async function fetchSupabaseRow(
  table: string,
  column: string,
  value: string,
  select = '*',
  useServiceRole = false
): Promise<Record<string, any> | null> {
  const urlBase = getSupabaseUrl();
  const key = useServiceRole ? getSupabaseServiceKey() : getSupabaseReadKey();
  if (!urlBase || !key) return null;

  const url = `${urlBase}/rest/v1/${encodeURIComponent(table)}?${encodeURIComponent(
    column
  )}=eq.${encodeURIComponent(value)}&select=${encodeURIComponent(select)}&limit=1`;

  const resp = await fetch(url, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: 'application/json'
    }
  });
  if (!resp.ok) return null;
  const rows = (await resp.json()) as any[];
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
}

export async function fetchSupabaseSettingsMap(): Promise<Record<string, string | undefined>> {
  const urlBase = getSupabaseUrl();
  const key = getSupabaseReadKey();
  if (!urlBase || !key) return {};

  const resp = await fetch(`${urlBase}/rest/v1/business_settings?select=key,value`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: 'application/json'
    }
  });
  if (!resp.ok) return {};
  const rows = (await resp.json()) as Array<{ key?: string; value?: string }>;
  const map: Record<string, string | undefined> = {};
  if (Array.isArray(rows)) {
    for (const row of rows) {
      if (row?.key && row.value !== undefined && row.value !== null) {
        map[row.key] = String(row.value);
      }
    }
  }
  return map;
}

export interface StoredPaymentTransaction {
  reference: string;
  provider: 'paypack' | 'flutterwave';
  payment_method: 'momo' | 'airtel';
  phone: string;
  amount: number;
  status: 'PENDING' | 'SUCCESSFUL' | 'FAILED';
  provider_tx_id: string | null;
  created_at?: string;
  updated_at?: string;
}

export async function insertPaymentTransaction(
  tx: StoredPaymentTransaction
): Promise<boolean> {
  const urlBase = getSupabaseUrl();
  const serviceKey = getSupabaseServiceKey();
  if (!urlBase || !serviceKey) return false;

  try {
    const resp = await fetch(`${urlBase}/rest/v1/payment_transactions`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({
        ...tx,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export async function findPaymentTransaction(
  reference: string
): Promise<StoredPaymentTransaction | null> {
  const byRef = await fetchSupabaseRow(
    'payment_transactions',
    'reference',
    reference,
    '*',
    true
  );
  if (byRef) return byRef as StoredPaymentTransaction;
  const byProviderId = await fetchSupabaseRow(
    'payment_transactions',
    'provider_tx_id',
    reference,
    '*',
    true
  );
  return byProviderId ? (byProviderId as StoredPaymentTransaction) : null;
}

export async function updatePaymentTransactionStatus(
  reference: string,
  status: 'PENDING' | 'SUCCESSFUL' | 'FAILED'
): Promise<boolean> {
  const urlBase = getSupabaseUrl();
  const serviceKey = getSupabaseServiceKey();
  if (!urlBase || !serviceKey) return false;

  try {
    const resp = await fetch(
      `${urlBase}/rest/v1/payment_transactions?reference=eq.${encodeURIComponent(reference)}`,
      {
        method: 'PATCH',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({
          status,
          updated_at: new Date().toISOString()
        })
      }
    );
    return resp.ok;
  } catch {
    return false;
  }
}
