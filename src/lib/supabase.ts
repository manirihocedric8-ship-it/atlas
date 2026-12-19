import { createClient, SupabaseClient } from '@supabase/supabase-js';
import supabaseConfig from '../../supabase-config.json';

function readEnv(key: string): string {
  try {
    const metaEnv = (import.meta as any)?.env;
    if (metaEnv && typeof metaEnv[key] === 'string' && metaEnv[key].trim()) {
      return metaEnv[key].trim();
    }
  } catch {
    // Node.js script context
  }
  try {
    if (typeof process !== 'undefined' && process.env && process.env[key]?.trim()) {
      return process.env[key]!.trim();
    }
  } catch {
    // Browser context without process.env
  }
  return '';
}

function normalizeUrl(raw: string): string {
  return (raw || '').trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
}

export const SUPABASE_URL: string = normalizeUrl(
  readEnv('VITE_SUPABASE_URL') || readEnv('SUPABASE_URL') || supabaseConfig.url
);

// Public anon/publishable key only — NEVER put SUPABASE_SERVICE_ROLE_KEY in frontend code
export const SUPABASE_ANON_KEY: string =
  readEnv('VITE_SUPABASE_ANON_KEY') ||
  readEnv('VITE_SUPABASE_PUBLISHABLE_KEY') ||
  supabaseConfig.publishableKey;

export const SUPABASE_STORAGE_BUCKET: string =
  readEnv('VITE_SUPABASE_STORAGE_BUCKET') || supabaseConfig.storageBucket || 'product-images';

export const SUPABASE_PROJECT_ID: string = supabaseConfig.projectId || 'xoigslxtypoxpvgxvocr';

export const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  },
  realtime: {
    params: {
      eventsPerSecond: 10
    }
  }
});

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}
