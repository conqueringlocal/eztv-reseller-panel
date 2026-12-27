import {CustomerPlaylistChoices,CURATED_PLAYLIST,validLocalSelection} from './CustomerPlaylistChoices';
import {useManagedPlaylists} from '@/hooks/useManagedPlaylists';
import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { Loader2, AlertTriangle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { checkForExistingCustomer } from '@/utils/customerConsolidation/duplicateDetection';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Switch } from '@/components/ui/switch';

// Re-enable only after the Trex backend request guard has been deployed and verified.
const customerCreationPaused = import.meta.env.VITE_TREX_CREATION_PAUSED === 'true';

// Form schema with validation - updated to support multi-connection accounts
const formSchema = z.object({
  name: z.string().min(2, { message: 'Name must be at least 2 characters.' }),
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  sendSetupEmail: z.boolean().default(true),
  managedLocalArea: z.string().default(''),
  managedPlaylist: z.string().default('cb5b89f5-00b2-420b-a0b7-b46ec8c4ef59'),
  accountType: z.enum(['m3u', 'mag'], { 
    errorMap: () => ({ message: 'Please select an account type.' })
  }),
  macAddress: z.string().optional(),
  deviceType: z.string().min(1, { message: 'Please select a device type.' }),
  planDuration: z.enum(['1', '3', '6', '12'], { 
    errorMap: () => ({ message: 'Please select a valid plan duration.' })
  }),
  connections: z.coerce
    .number()  
    .int()
    .min(1, { message: 'Must have at least 1 connection.' })
    .max(5, { message: 'Cannot exceed 5 connections.' }),
}).refine((data) => {
  // MAC address is required for MAG devices
  if (data.accountType === 'mag' && (!data.macAddress || data.macAddress.trim() === '')) {
    return false;
  }
  return true;
}, {
  message: "MAC address is required for MAG devices",
  path: ["macAddress"],
});

type FormData = z.infer<typeof formSchema>;

interface AddCustomerFormProps {
  onSuccess?: () => void;
}

export function AddCustomerForm({ onSuccess }: AddCustomerFormProps) {
  const { user } = useAuth();
  const { addCustomer, customers } = useApp();
  
  const [emailAvailable, setEmailAvailable] = React.useState(false);
  const {playlists,playlistsError,refreshingPlaylists,refreshPlaylists}=useManagedPlaylists();
  React.useEffect(() => {
    let current = true;
    supabase.functions.invoke('customer-setup-email', { body: { action: 'config' } })
      .then(({ data, error }) => { if (current) setEmailAvailable(!error && data?.enabled === true); })
      .catch(() => { if (current) setEmailAvailable(false); });
    return () => { current = false; };
  }, []);

  // Initialize form with default values
  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      email: '',
      sendSetupEmail: true,
      managedLocalArea: '',
      managedPlaylist: 'cb5b89f5-00b2-420b-a0b7-b46ec8c4ef59',
      accountType: 'm3u',
      macAddress: '',
      deviceType: 'Smart TV',
      planDuration: '1',
      connections: 1,
    },
  });

  // Watch account type to show/hide MAC address field
  const watchAccountType = form.watch('accountType');
  const selectedPlaylist = form.watch('managedPlaylist');
  const usesManagedPlaylist = watchAccountType === 'm3u' && !!selectedPlaylist && (user?.provider || 'trex') === 'trex';
  
  // Calculate total credits needed using the new calculation
  const watchPlanDuration = form.watch('planDuration');
  const watchConnections = form.watch('connections');
  
  // Calculate credits based on connections and duration
  const calculateCreditsNeeded = async (connections: number, duration: number) => {
    try {
      const { data, error } = await supabase.rpc('calculate_credits_required', {
        connections: connections,
        duration_months: duration
      });
      
      if (error) {
        console.error('Error calculating credits:', error);
        return connections * duration; // Fallback calculation
      }
      
      return data;
    } catch (error) {
      console.error('Error calculating credits:', error);
      return connections * duration; // Fallback calculation
    }
  };

  const [totalCreditsNeeded, setTotalCreditsNeeded] = React.useState(1);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [duplicateCustomer, setDuplicateCustomer] = React.useState<any>(null);
  
  // Watch name and email for duplicate detection
  const watchName = form.watch('name');
  const watchEmail = form.watch('email');
  
  // Check for duplicates when name or email changes
  React.useEffect(() => {
    if (watchName && watchEmail) {
      const existing = checkForExistingCustomer(
        watchName, 
        watchEmail, 
        customers.filter(c => c.resellerId === user?.id)
      );
      setDuplicateCustomer(existing);
    } else {
      setDuplicateCustomer(null);
    }
  }, [watchName, watchEmail, customers, user?.id]);

  React.useEffect(() => {
    const updateCredits = async () => {
      const credits = await calculateCreditsNeeded(watchConnections, parseInt(watchPlanDuration));
      setTotalCreditsNeeded(credits);
    };
    updateCredits();
  }, [watchConnections, watchPlanDuration]);

  // Handle form submission
  const onSubmit = async (data: FormData) => {
    if(!validLocalSelection(data.managedPlaylist,data.managedLocalArea,playlists)){toast.error('Choose a local area for the curated lineup.');return;}
    if (customerCreationPaused) {
      toast.error('Customer creation is temporarily paused. Please contact support about an existing attempt.');
      return;
    }
    if (!user) {
      toast.error('You need to be logged in to add a customer.');
      return;
    }
    
    if (isSubmitting) {
      return; // Prevent multiple submissions
    }
    
    setIsSubmitting(true);
    
    try {
      // For admin, we'd need to select a reseller
      // For simplicity in this demo, we'll use the first reseller ID for admin
      const resellerId = user.role === 'admin' ? '2' : user.id;
      
      // Calculate start and expiration dates
      const startDate = new Date().toISOString().split('T')[0];
      const expirationDate = new Date();
      expirationDate.setMonth(expirationDate.getMonth() + parseInt(data.planDuration));
      const expirationDateString = expirationDate.toISOString().split('T')[0];
      
      // Generate username for the customer
      const username = `${data.name.toLowerCase().replace(/\s+/g, '')}_${Date.now()}`;
      
      const success = await addCustomer({
        resellerId,
        name: data.name,
        email: data.email,
        sendSetupEmail: emailAvailable && data.accountType === 'm3u' && data.sendSetupEmail,
        managedPlaylist: usesManagedPlaylist ? data.managedPlaylist : undefined,
        managedLocalArea: data.managedPlaylist===CURATED_PLAYLIST ? data.managedLocalArea : undefined,
        username: username, // Fixed: Added missing username
        macAddress: data.macAddress || '',
        deviceType: data.deviceType,
        packageId: 'default', // The server enforces the no-adult package.
        planDuration: parseInt(data.planDuration),
        maxConnections: data.connections,
        currentConnections: 0,
        connectionDetails: [],
        startDate,
        expirationDate: expirationDateString,
        status: 'active',
        isDeactivated: false,
        provider: user?.provider || 'trex',
      });
      
      if (success) {
        // The customer hook owns result feedback, including duplicate replays.
        form.reset();
        if (onSuccess) onSuccess();
      }
    } catch (error) {
      toast.error(`An error occurred while adding the ${data.accountType.toUpperCase()} customer.`);
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  };
  
  // Test connection handler

  
  if (customerCreationPaused) {
    return (
      <Alert>
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Customer creation temporarily paused</AlertTitle>
        <AlertDescription>
          We are resolving an account-creation issue. If an earlier attempt showed an error,
          please contact support before trying again. Your existing customers and renewals remain available.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="p-1">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {/* Duplicate customer warning */}
          {duplicateCustomer && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Duplicate Customer Detected</AlertTitle>
              <AlertDescription>
                <p className="mb-2">
                  A customer with similar information already exists:
                </p>
                <div className="bg-red-50 p-2 rounded border border-red-200">
                  <p className="text-sm"><strong>Name:</strong> {duplicateCustomer.name}</p>
                  <p className="text-sm"><strong>Email:</strong> {duplicateCustomer.email}</p>
                  <p className="text-sm"><strong>Status:</strong> {duplicateCustomer.status}</p>
                </div>
                <p className="mt-2 text-sm font-semibold">
                  Creating a duplicate customer will cause double charges during renewals. 
                  Please verify this is a different customer before proceeding.
                </p>
              </AlertDescription>
            </Alert>
          )}
          
          <div className="grid grid-cols-1 gap-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="John Doe" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="john@example.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="accountType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Account Type</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select account type" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="m3u">M3U (Multi-Connection Support)</SelectItem>
                    {user?.provider !== 'trex' && <SelectItem value="mag">MAG (Single Connection Only)</SelectItem>}
                  </SelectContent>
                </Select>
                <FormDescription className="text-xs">
                  {watchAccountType === 'm3u' 
                    ? 'M3U accounts support multiple connections and work with any streaming player'
                    : 'MAG accounts are single-connection and designed for STB/MAG devices'
                  }
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          {watchAccountType === 'm3u' && (user?.provider || 'trex') === 'trex' && <CustomerPlaylistChoices playlists={playlists} value={form.watch('managedPlaylist')} localArea={form.watch('managedLocalArea')} onChange={value=>{form.setValue('managedPlaylist',value,{shouldValidate:true});form.setValue('managedLocalArea','',{shouldValidate:true});}} onLocalChange={value=>form.setValue('managedLocalArea',value,{shouldValidate:true})} refreshing={refreshingPlaylists} stale={playlistsError} onRefresh={()=>refreshPlaylists()}/>}

          {watchAccountType === 'mag' && (
            <FormField
              control={form.control}
              name="macAddress"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>MAC Address *</FormLabel>
                  <FormControl>
                    <Input placeholder="00:1A:79:XX:XX:XX" {...field} />
                  </FormControl>
                  <FormDescription className="text-xs">
                    Required for MAG devices. Enter the MAC address of the STB/MAG device.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
          
          <FormField
            control={form.control}
            name="deviceType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Device Type</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a device type" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {watchAccountType === 'mag' ? (
                      <>
                        <SelectItem value="MAG Box">MAG Box</SelectItem>
                        <SelectItem value="STB Device">STB Device</SelectItem>
                        <SelectItem value="MAG 254">MAG 254</SelectItem>
                        <SelectItem value="MAG 256">MAG 256</SelectItem>
                        <SelectItem value="MAG 322">MAG 322</SelectItem>
                        <SelectItem value="MAG 424">MAG 424</SelectItem>
                        <SelectItem value="Other MAG">Other MAG</SelectItem>
                      </>
                    ) : (
                      <>
                        <SelectItem value="Smart TV">Smart TV</SelectItem>
                        <SelectItem value="Android Box">Android Box</SelectItem>
                        <SelectItem value="Apple TV">Apple TV</SelectItem>
                        <SelectItem value="Fire TV">Fire TV</SelectItem>
                        <SelectItem value="Mobile Device">Mobile Device</SelectItem>
                        <SelectItem value="Tablet">Tablet</SelectItem>
                        <SelectItem value="Computer">Computer</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </>
                    )}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />


          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="planDuration"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Plan Duration</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select duration" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="1">1 Month</SelectItem>
                      <SelectItem value="3">3 Months</SelectItem>
                      <SelectItem value="6">6 Months</SelectItem>
                      <SelectItem value="12">12 Months</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            {watchAccountType === 'm3u' && (
              <FormField
                control={form.control}
                name="connections"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Number of Connections</FormLabel>
                    <Select onValueChange={(value) => field.onChange(parseInt(value))} value={field.value.toString()}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select connections" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="1">1 Connection</SelectItem>
                        <SelectItem value="2">2 Connections</SelectItem>
                        <SelectItem value="3">3 Connections</SelectItem>
                        <SelectItem value="4">4 Connections</SelectItem>
                        <SelectItem value="5">5 Connections</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription className="text-xs">
                      Each connection gets its own login and uses the selected playlist and local stations.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </div>
          
          <FormField control={form.control} name="sendSetupEmail" render={({ field }) => (
            <FormItem className="flex items-start justify-between gap-4 rounded-lg border p-4">
              <div className="space-y-1">
                <FormLabel>Email setup details to customer</FormLabel>
                <FormDescription>
                  {emailAvailable ? 'Send the EZTV server address, usernames, passwords, playlist links and setup instructions after all connections are ready.' : 'Automatic email is currently unavailable. Share the credentials manually or send them later.'}{' '}
                  Turn this off to share the details yourself. You can send an email later from the customer’s credentials.
                </FormDescription>
              </div>
              <FormControl><Switch checked={emailAvailable && watchAccountType === 'm3u' && field.value} onCheckedChange={field.onChange} disabled={isSubmitting || !emailAvailable || watchAccountType !== 'm3u'} /></FormControl>
            </FormItem>
          )} />
          <div className="pt-2">
            <Button 
              type="submit" 
              className="w-full" 
              disabled={isSubmitting || !form.formState.isValid || !validLocalSelection(selectedPlaylist,form.watch('managedLocalArea'),playlists) || (usesManagedPlaylist && !playlists.some(p => p.id === selectedPlaylist))}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Creating {watchAccountType.toUpperCase()} Customer...
                </>
              ) : (
                <>
                  Add {watchAccountType.toUpperCase()} Customer ({totalCreditsNeeded} credits)
                  {watchAccountType === 'm3u' && watchConnections > 1 && (
                    <span> • {watchConnections} Connections</span>
                  )}
                </>
              )}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
