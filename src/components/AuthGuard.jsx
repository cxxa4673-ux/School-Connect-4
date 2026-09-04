import { useAuth } from '../context/AuthContext'
import { Navigate } from 'react-router-dom'  // Ya jo bhi routing use kar rahe ho

// Ye component protected pages ko wrap karega
export const AuthGuard = ({ children, requireRole = null }) => {
  const { user, profile, loading, isAuthenticated } = useAuth()

  // Jab tak check ho raha hai, loading dikhao
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  // Agar login nahi hai toh login page pe bhejo
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  // Agar specific role chahiye aur match nahi karta
  if (requireRole && profile?.role !== requireRole) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center p-8 bg-red-50 rounded-lg">
          <h2 className="text-2xl font-bold text-red-600">⛔ Access Denied</h2>
          <p className="mt-2 text-gray-700
