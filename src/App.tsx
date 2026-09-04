import {BrowserRouter, Routes, Route, Navigate} from 'react-router-dom';
import {AuthGuard} from './components/AuthGuard';
import {Login} from './pages/Login';
import {Signup} from './pages/Signup';
import {Home} from './pages/Home';
import {Navbar} from './components/Navbar';
import {Toaster} from 'sonner';

function App() {
  return (
    <BrowserRouter>
      {/* Toast notifications ke liye */}
      <Toaster position="top-center" richColors />
      
      {/* Navbar har page pe dikhega */}
      <Navbar />
      
      <Routes>
        {/* Public routes (bina login ke bhi accessible) */}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        
        {/* Protected routes (sirf login ke baad hi accessible) */}
        <Route
          path="/"
          element={
            <AuthGuard>
              <Home />
            </AuthGuard>
          }
        />
        
        {/* Koi bhi galat URL ho toh home pe bhej do */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
