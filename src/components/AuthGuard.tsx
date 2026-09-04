import {ReactNode} from 'react';
import {Navigate, useLocation} from 'react-router-dom';
import {useAuth} from '../context/AuthContext';

interface AuthGuardProps {
  children: ReactNode;
}

export function AuthGuard({children}: AuthGuardProps) {
  const {user, loading} = useAuth();
  const location = useLocation();

  // Jab tak user data load ho raha hai, spinner dikhao
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-indigo-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 font-medium">Loading...</p>
        </div>
      </div>
    );
  }

  // Agar user logged in nahi hai, toh login page pe bhej do
  if (!user) {
    return <Navigate to="/login" state={{from: location}} replace />;
  }

  // User logged in hai, page dikhao
  return <>{children}</>;
}
