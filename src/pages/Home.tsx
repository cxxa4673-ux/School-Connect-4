import {useAuth} from '../context/AuthContext';
import {GraduationCap, BookOpen, Users, Award} from 'lucide-react';
import {Link} from 'react-router-dom';

export function Home() {
  const {user} = useAuth();

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Hero Section */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-100 text-indigo-700 rounded-full text-sm font-medium mb-6">
            <GraduationCap className="w-4 h-4" />
            Welcome to School Connect
          </div>
          
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900 mb-6">
            Hello,{' '}
            <span className="bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
              {user?.user_metadata?.full_name || 'Student'}! 👋
            </span>
          </h1>
          
          <p className="text-lg sm:text-xl text-gray-600 max-w-2xl mx-auto">
            Your role:{' '}
            <span className="font-semibold text-indigo-600 capitalize">
              {user?.user_metadata?.role || 'student'}
            </span>
          </p>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {[
            {icon: BookOpen, title: 'Study Materials', desc: 'Access notes, videos, and resources', color: 'blue
