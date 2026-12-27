
import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Customer } from '../types';
import { convertDbCustomerToCustomer } from '../utils/customerUtils';
import { customerCreationFailure } from '@/utils/customerCreationFeedback';
import { useDashboardCollection } from './useDashboardCollection';
import type { User } from '@/contexts/auth/types';

export const useCustomers = (user: User | null, authLoading: boolean) => {
  const userId = user?.id;
  const role = user?.role;
  const loadCustomers = useCallback(async (signal: AbortSignal) => {
      let query = supabase
        .from('customers')
        .select('*')
        .order('created_at', { ascending: false });
      if (role !== 'admin') query = query.eq('reseller_id', userId);
      const { data, error } = await query.abortSignal(signal);
      if (error) throw error;
      return (data ?? []).map(convertDbCustomerToCustomer);
  }, [userId, role]);
  const collection = useDashboardCollection<Customer>('customers', userId, role, !!userId && !authLoading, loadCustomers);
  const { data: customers, setData: setCustomers, refetch: fetchCustomers } = collection;

  const addCustomer = async (customerData: Omit<Customer, 'id' | 'createdAt'>) => {
    
    try {
      // Get the user's assigned provider
      const userProvider = user?.provider || 'trex';
      console.log(`🏢 User provider: ${userProvider}`);
      
      // Use provider-specific edge function
      let functionName: string;
      
      switch (userProvider) {
        case 'trex':
          functionName = 'create-trex-user';
          break;
        case '8k':
          functionName = 'create-8k-user';
          break;
        default:
          // Fallback to generic function for unknown providers
          functionName = 'create-iptv-user';
      }
      
      console.log(`📞 Calling edge function: ${functionName}`);
      
      const { data, error } = await supabase.functions.invoke(functionName, {
        body: {
          resellerId: customerData.resellerId,
          customerData: {
            name: customerData.name,
            email: customerData.email,
            username: customerData.username,
            macAddress: customerData.macAddress,
            deviceType: customerData.deviceType,
            packageId: customerData.packageId,
            planDuration: customerData.planDuration,
            connections: customerData.maxConnections,
            maxConnections: customerData.maxConnections,
            startDate: customerData.startDate,
            expirationDate: customerData.expirationDate,
            status: customerData.status,
            isDeactivated: customerData.isDeactivated,
            sendSetupEmail: customerData.sendSetupEmail === true,
            managedPlaylist: customerData.managedPlaylist || undefined,
            managedLocalArea: customerData.managedLocalArea || undefined,
          }
        }
      });

      if (error) {
        let result = null;
        try {
          if (error.context instanceof Response) result = await error.context.clone().json();
        } catch { /* Unreadable response: the outcome is unknown, never advise a retry. */ }
        toast.error(customerCreationFailure(result), { duration: 15000 });
        return false;
      }

      if (!data?.success) {
        toast.error(customerCreationFailure(data), { duration: 15000 });
        if (data?.customerCount > 0) await fetchCustomers();
        return false;
      }

      if (data.alreadyProcessed) {
        toast.info('This customer was already created. No additional account or credit charge was made.');
        await fetchCustomers();
        return true;
      }
      if (customerData.managedPlaylist && data.customerId) {
        // Provider purchase has already completed. Managed setup failures must
        // never turn into a retry of the paid account-creation operation.
        let ready = true;
        for (let connection = 1; connection <= (data.customerCount || 1); connection++) {
          try {
            const setup = await supabase.functions.invoke('ump-credentials', {body:{action:'read',customer_id:data.customerId,connection_number:connection}});
            if (setup.error || !setup.data?.username || setup.data?.error) ready = false;
          } catch { ready = false; }
        }
        if (!ready) toast.info('The account was created. Open View Credentials to finish playlist setup. Do not create the customer again.', {duration:15000});
      }
      const totalCreated = data.customerCount || data.customers?.length || 1;
      
      if (totalCreated > 1) {
        toast.success(`EZTV streaming customer created successfully with ${totalCreated} connections!`);
      } else {
        toast.success(`EZTV streaming customer created successfully!`);
      }

      // Refresh customers to show new customer
      if (customerData.sendSetupEmail) toast.info('Setup email requested. Open the customer’s credentials to check delivery status.');
      await fetchCustomers();
      return true;

    } catch {
      toast.error(customerCreationFailure(), { duration: 15000 });
      return false;
    }
  };

  const cancelCustomer = async (customerId: string) => {
    console.log(`🚫 Attempting to cancel customer ID: ${customerId}`);
    try {
      const { data, error } = await supabase
        .from('customers')
        .update({ status: 'cancelled', cancelled_at: new Date().toISOString() })
        .eq('id', customerId)
        .select()
        .single();
  
      if (error) {
        console.error(`❌ Error cancelling customer ${customerId}:`, error);
        toast.error('Failed to cancel customer account');
        return false;
      }
  
      console.log(`✅ Customer ${customerId} cancelled successfully`);
      setCustomers(customers.map(c => c.id === customerId ? { ...c, status: 'cancelled', cancelledAt: new Date().toISOString() } : c));
      toast.success('Customer cancelled successfully');
      return true;
    } catch (error) {
      console.error('💥 Unexpected error during customer cancellation:', error);
      toast.error('An error occurred while cancelling the customer account');
      return false;
    }
  };

  const deactivateCustomer = async (customerId: string) => {
    try {
      const { data, error } = await supabase
        .from('customers')
        .update({ is_deactivated: true })
        .eq('id', customerId)
        .select()
        .single();

      if (error) {
        console.error('Error deactivating customer:', error);
        toast.error('Failed to deactivate customer');
        return false;
      }

      setCustomers(customers.map(c => c.id === customerId ? { ...c, isDeactivated: true } : c));
      return true;
    } catch (error) {
      console.error('Error deactivating customer:', error);
      toast.error('An error occurred while deactivating the customer');
      return false;
    }
  };

  const reactivateCustomer = async (customerId: string) => {
    try {
      const { data, error } = await supabase
        .from('customers')
        .update({ is_deactivated: false })
        .eq('id', customerId)
        .select()
        .single();

      if (error) {
        console.error('Error reactivating customer:', error);
        toast.error('Failed to reactivate customer');
        return false;
      }

      setCustomers(customers.map(c => c.id === customerId ? { ...c, isDeactivated: false } : c));
      toast.success('Customer reactivated successfully');
      return true;
    } catch (error) {
      console.error('Error reactivating customer:', error);
      toast.error('An error occurred while reactivating the customer');
      return false;
    }
  };

  const updateCustomer = async (customerId: string, updates: Partial<Customer>) => {
    try {
      const { data, error } = await supabase
        .from('customers')
        .update(updates)
        .eq('id', customerId)
        .select()
        .single();

      if (error) {
        console.error('Error updating customer:', error);
        toast.error('Failed to update customer');
        return false;
      }

      setCustomers(customers.map(c => c.id === customerId ? { ...c, ...updates } : c));
      toast.success('Customer updated successfully');
      return true;
    } catch (error) {
      console.error('Error updating customer:', error);
      toast.error('An error occurred while updating the customer');
      return false;
    }
  };

  return {
    customers,
    setCustomers,
    fetchCustomers,
    isLoading: collection.isLoading,
    error: collection.error,
    addCustomer,
    cancelCustomer,
    deactivateCustomer,
    reactivateCustomer,
    updateCustomer,
  };
};
