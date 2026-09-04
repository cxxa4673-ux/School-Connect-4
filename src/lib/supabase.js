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

// Supabase client export kar rahe hain - pure app mein import hoga
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,        // User login yaad rakhega (refresh pe logout nahi hoga)
    autoRefreshToken: true,      // Token automatically refresh hoga
    detectSessionInUrl: true     // Email verification links handle karega
  }
})
