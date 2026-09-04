import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

// Context bana rahe hain (jaise ek shared storage)
const AuthContext = createContext({})

// Ye hook kisi bhi component mein use kar sakte hain
export const useAuth = () => useContext(AuthContext)

// Provider component - pure app ko wrap karega
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)          // Logged in user ka data
  const [profile, setProfile] = useState(null)    // Profiles table se data
  const [loading, setLoading] = useState(true)    // Initial check loading

  // User ka profile database se fetch karna
  const fetchProfile = async (userId) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single()
      
      if (error) throw error
      setProfile(data)
    } catch (error) {
      console.error('Profile fetch error:', error.message)
      setProfile(null)
    }
  }

  // App load hote hi check karna ki user logged in hai ya nahi
  useEffect(() => {
    // Pehle current session check karo
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      if (session?.user) fetchProfile(session.user.id)
      setLoading(false)
    })

    // Listen for auth changes (login/logout/signup)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('Auth event:', event)  // Debug ke liye
        setUser(session?.user ?? null)
        if (session?.user) {
          await fetchProfile(session.user.id)
        } else {
          setProfile(null)
        }
        setLoading(false)
      }
    )

    // Cleanup function
    return () => subscription.unsubscribe()
  }, [])

  // Sign Up function (naya account banana)
  const signUp = async (email, password, fullName, role) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {                    // Ye data profiles table mein jayega
            full_name: fullName,
            role: role                // 'student', 'teacher', 'parent', 'institution'
          }
        }
      })
      
      if (error) throw error
      
      // Trigger automatically profile bana dega (jo humne banaya tha)
      return { data, error: null }
    } catch (error) {
      console.error('Signup error:', error.message)
      return { data: null, error }
    }
  }

  // Sign In function (login karna)
  const signIn = async (email, password) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      })
      
      if (error) throw error
      return { data, error: null }
    } catch (error) {
      console.error('Signin error:', error.message)
      return { data: null, error }
    }
  }

  // Sign Out function (logout karna)
  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      setUser(null)
      setProfile(null)
    } catch (error) {
      console.error('Signout error:', error.message)
    }
  }

  // Ye sab values children components ko available karayenge
  const value = {
    user,           // Supabase auth user
    profile,        // Aapki profiles table ka data
    loading,        // Loading state
    signUp,         // Signup function
    signIn,         // Login function
    signOut,        // Logout function
    isAuthenticated: !!user,  // True/False - logged in hai ya nahi
    role: profile?.role || null  // 'student'/'teacher'/etc.
  }

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  )
}
