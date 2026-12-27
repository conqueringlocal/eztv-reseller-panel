
import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { Session } from '@supabase/supabase-js';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { AppContextType } from './types';
import { useCustomers } from './hooks/useCustomers';
import { useResellers } from './hooks/useResellers';
import { useCreditLogs } from './hooks/useCreditLogs';
import { useCredits } from './hooks/useCredits';

const AppContext = createContext<AppContextType | undefined>(undefined);

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
};

export const useApp = () => useAppContext();

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const [session, setSession] = useState<Session | null>(null);

  // Custom hooks for different data types
  const customerState = useCustomers(user, authLoading);
  const {
    customers,
    fetchCustomers,
    addCustomer,
    cancelCustomer,
    deactivateCustomer,
    reactivateCustomer,
    updateCustomer,
  } = customerState;

  const resellerState = useResellers(user, authLoading);
  const {
    resellers,
    setResellers,
    fetchResellers,
    getReseller,
  } = resellerState;

  const creditState = useCreditLogs(user, authLoading);
  const {
    creditLogs,
    fetchCreditLogs,
  } = creditState;
  const isLoading = customerState.isLoading || resellerState.isLoading || creditState.isLoading;
  const dataErrors = [customerState.error, resellerState.error, creditState.error].filter(Boolean) as string[];

  // Update session when auth changes
  useEffect(() => {
    let current = true;
    const getSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error('❌ Error getting session in AppContext:', error);
          if (current) setSession(null);
          return;
        }
        
        if (current) setSession(session);
      } catch (error) {
        console.error('💥 Critical error getting session:', error);
        if (current) setSession(null);
      }
    };
    
    if (user?.id) {
      getSession();
    } else {
      setSession(null);
    }
    return () => { current = false; };
  }, [user?.id]);

  const refreshData = useCallback(async () => {
    await Promise.allSettled([fetchCustomers(), fetchResellers(), fetchCreditLogs()]);
  }, [fetchCustomers, fetchResellers, fetchCreditLogs]);

  // Credit management hooks
  const { addCredits, removeCredits } = useCredits(resellers, setResellers, refreshData);

  const value: AppContextType = {
    session,
    customers,
    resellers,
    creditLogs,
    isLoading,
    dataErrors,
    fetchCustomers,
    addCustomer,
    cancelCustomer,
    deactivateCustomer,
    reactivateCustomer,
    updateCustomer,
    refreshData,
    getReseller,
    addCredits,
    removeCredits,
  };

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
}
