import { createClient, SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | null = null

// Created lazily so a missing env var fails one request with a clear message
// instead of crashing `next build`.
export function getSupabase(admin = false): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = admin
    ? process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) throw new Error('Supabase env vars are not set (NEXT_PUBLIC_SUPABASE_URL / keys)')
  if (admin) return createClient(url, key)
  return (client ??= createClient(url, key))
}
