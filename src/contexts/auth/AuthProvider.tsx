
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { AuthContextType } from './types';
import { useUserProfile } from './hooks/useUserProfile';
import { useAuthOperations } from './hooks/useAuthOperations';

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  login: async () => false,
  logout: () => {},
  isAuthenticated: false,
  signup: async () => false,
  refreshUserProfile: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const useUser = () => {
  const { user, isLoading } = useContext(AuthContext);
  return { user, isLoading, session: user ? { user } : null };
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState<boolean>(false);
  const { user, setUser, fetchUserProfile } = useUserProfile();
  const hasUser = useRef(false);
  hasUser.current = !!user;
  const { signup, login, logout: logoutOperation } = useAuthOperations();

  // Stable callback for fetching user profile
  const stableFetchUserProfile = useCallback(async (userId: string) => {
    try {
      await fetchUserProfile(userId);
      setAuthError(null);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      if (!hasUser.current) setAuthError('Your account information couldn’t load. Please reload to try again.');
    }
  }, [fetchUserProfile]);

  // Listen for credit updates to refresh user profile
  useEffect(() => {
    const handleCreditsUpdated = () => {
      if (user?.id) {
        stableFetchUserProfile(user.id);
      }
    };

    window.addEventListener('creditsUpdated', handleCreditsUpdated);
    return () => window.removeEventListener('creditsUpdated', handleCreditsUpdated);
  }, [user?.id, stableFetchUserProfile]);

  // Initialize auth system
  useEffect(() => {
    let mounted = true;
    let authSubscription: ReturnType<typeof supabase.auth.onAuthStateChange> | null = null;

    const initializeAuth = async () => {
      try {
        console.log("🔐 Initializing auth system...");
        
        // Set up auth state listener first
        authSubscription = supabase.auth.onAuthStateChange(async (event, session) => {
          console.log("🔄 Auth state changed:");
          
          if (!mounted) return;
          
          if (session?.user) {
            console.log("✅ User session found, fetching profile");
            // Use setTimeout to prevent potential deadlocks
            setTimeout(() => {
              if (mounted) {
                void stableFetchUserProfile(session.user.id).finally(() => { if(mounted) { setIsLoading(false); setIsInitialized(true); } });
              }
            }, 0);
          } else {
            console.log("👋 No user session, clearing user state");
            setUser(null);
            setAuthError(null);
          }
          
          // Set loading to false after handling auth state change
          if (mounted && !session?.user) {
            setIsLoading(false);
            setIsInitialized(true);
          }
        });

        // Check for existing session
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error("❌ Error getting initial session:");
        } else if (session?.user) {
          console.log("✅ Existing session found:");
        } else {
          console.log("ℹ️ No existing session found");
        }
        
        // Set loading to false if no session exists
        if (mounted && !session) {
          setIsLoading(false);
          setIsInitialized(true);
        }
      } catch (error) {
        console.error("❌ Error initializing auth:");
        if (mounted) {
          setIsLoading(false);
          setIsInitialized(true);
        }
      }
    };

    initializeAuth();

    return () => {
      mounted = false;
      if (authSubscription?.data?.subscription) {
        authSubscription.data.subscription.unsubscribe();
      }
    };
  }, [stableFetchUserProfile, setUser]);

  const logout = async () => {
    try {
      console.log("👋 Logging out user");
      await logoutOperation(setUser);
    } catch (error) {
      console.error("❌ Logout error:");
    }
  };

  const refreshUserProfile = async () => {
    if (user?.id) {
      await stableFetchUserProfile(user.id);
    }
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      isLoading, 
      authError,
      login, 
      logout, 
      signup,
      isAuthenticated: !!user,
      refreshUserProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
};
