
import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { UserRole } from '@/contexts/auth/types';
import { AuthLoadingScreen } from './AuthLoadingScreen';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ 
  children, 
  allowedRoles = []
}) => {
  const { isAuthenticated, isLoading, user, authError } = useAuth();
  const location = useLocation();
  
  console.log('🛡️ ProtectedRoute: Auth state -', {
    isAuthenticated,
    isLoading,
    userRole: user?.role,
    currentPath: location.pathname,
    allowedRoles
  });
  
  if (isLoading || authError) {
    console.log('⏳ ProtectedRoute: Auth still loading, showing spinner');
    // Show loading state while checking authentication
    return <AuthLoadingScreen error={authError} />;
  }
  
  if (!isAuthenticated) {
    console.log('🚫 ProtectedRoute: Not authenticated, redirecting to login');
    // Redirect to login if not authenticated
    return <Navigate to="/login" replace />;
  }
  
  if (allowedRoles.length > 0 && user?.role && !allowedRoles.includes(user.role)) {
    console.log('🚫 ProtectedRoute: Role not allowed, redirecting based on user role');
    // Redirect based on role if not allowed
    const redirectPath = user.role === 'admin' ? '/admin' : '/reseller';
    return <Navigate to={redirectPath} replace />;
  }
  
  console.log('✅ ProtectedRoute: Access granted, rendering children');
  // If authenticated and authorized, render the route
  return <>{children}</>;
};
