import { createClient } from '@supabase/supabase-js'

// Environment variables se URL aur Key le rahe hain
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Validation: Agar keys missing hain toh error dikhao
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    '❌ Supabase keys missing! Check your .env file.\n' +
    'Required: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY'
  )
}

// Supabase client bana rahe hain
const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,        // User login yaad rakhega (refresh pe logout nahi hoga)
    autoRefreshToken: true,      // Token automatically refresh hoga
    detectSessionInUrl: true     // Email verification links handle karega
  }
})

// ✅ Naye code ke liye - direct import
export const supabase = supabaseClient

// ✅ Purane code ke liye - function export (dataService.ts ke liye)
export const getSupabase = () => supabaseClient

// Default export bhi rakhte hain (flexibility ke liye)
export default supabaseClient
