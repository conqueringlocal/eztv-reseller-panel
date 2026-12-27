
import React, { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./contexts/AuthContext";
import { AppProvider } from "./contexts/AppContext";
import { ProtectedRoute } from "./components/auth/ProtectedRoute";
import { CreditPurchaseRoute } from "./components/auth/CreditPurchaseRoute";

// Pages
import Login from "./pages/Login";
import TokenAuth from "./pages/TokenAuth";
import ResetPassword from "./pages/ResetPassword";
import NotFound from "./pages/NotFound";
const PublicSportsUpdate = lazy(() => import('./pages/PublicSportsUpdate'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminResellers = lazy(() => import('./pages/admin/AdminResellers'));
const AdminResellerDetail = lazy(() => import('./pages/admin/AdminResellerDetail'));
const AdminCustomers = lazy(() => import('./pages/admin/AdminCustomers'));
const AdminFinance = lazy(() => import('./pages/admin/AdminFinance'));
const AdminCredits = lazy(() => import('./pages/admin/AdminCredits'));
const AdminLogs = lazy(() => import('./pages/admin/AdminLogs'));
const AdminSports = lazy(() => import('./pages/admin/AdminSports'));
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'));
const ResellerDashboard = lazy(() => import('./pages/reseller/ResellerDashboard'));
const ResellerCustomers = lazy(() => import('./pages/reseller/ResellerCustomers'));
const ResellerSportsUpdates = lazy(() => import('./pages/reseller/ResellerSportsUpdates'));
const ResellerCredits = lazy(() => import('./pages/reseller/ResellerCredits'));
const ResellerSubResellers = lazy(() => import('./pages/reseller/ResellerSubResellers'));
const ResellerCreditManagement = lazy(() => import('./pages/reseller/ResellerCreditManagement'));
const ResellerSettings = lazy(() => import('./pages/reseller/ResellerSettings'));
const ResellerFunnels = lazy(() => import('./pages/reseller/ResellerFunnels'));

const SupportReseller = lazy(() => import('./pages/SupportReseller'));
import { SupportBoundary } from './components/support/SupportBoundary';
import { PageLoadBoundary } from './components/layout/PageLoadBoundary';
import { AnnouncementPopup } from './components/announcements/AnnouncementPopup';
const AdminAnnouncements = lazy(() => import('./pages/admin/AdminAnnouncements'));
const ResellerUpdates = lazy(() => import('./pages/reseller/ResellerUpdates'));

const Helpdesk = lazy(() => import('./pages/Helpdesk'));
const HelpCenter = lazy(() => import('./pages/HelpCenter'));
const ResellerSales = lazy(() => import('./pages/reseller/ResellerSales'));
const AdminSalesProgram = lazy(() => import('./pages/admin/AdminSalesProgram'));
const PublicSalesInquiry = lazy(() => import('./pages/PublicSalesInquiry'));
const salesLoading = <p className="p-6" role="status">Loading sales tools…</p>;
const helpLoading = <p className="p-6" role="status">Loading help…</p>;
const queryClient = new QueryClient({ defaultOptions: { queries: {
  staleTime: 30_000, retry: 1, retryDelay: 1_000, refetchOnWindowFocus: false,
} } });

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <Router>
              <div className="min-h-screen bg-gray-50">
                <SupportBoundary>
                <AnnouncementPopup />
                <PageLoadBoundary><Routes>
                  <Route path="/admin/announcements" element={<ProtectedRoute allowedRoles={['admin']}><Suspense fallback={<p className="p-6" role="status">Loading announcements…</p>}><AdminAnnouncements /></Suspense></ProtectedRoute>} />
                  <Route path="/reseller/updates" element={<ProtectedRoute allowedRoles={['reseller']}><Suspense fallback={<p className="p-6" role="status">Loading updates…</p>}><ResellerUpdates /></Suspense></ProtectedRoute>} />
                  <Route path="/reseller/support" element={<ProtectedRoute allowedRoles={["reseller"]}><Suspense fallback={helpLoading}><Helpdesk /></Suspense></ProtectedRoute>} />
                  <Route path="/reseller/help" element={<ProtectedRoute allowedRoles={["reseller"]}><Suspense fallback={helpLoading}><HelpCenter /></Suspense></ProtectedRoute>} />
                  <Route path="/admin/help" element={<ProtectedRoute allowedRoles={["admin"]}><Suspense fallback={helpLoading}><HelpCenter /></Suspense></ProtectedRoute>} />
                  <Route path="/admin/support" element={<ProtectedRoute allowedRoles={["admin"]}><Suspense fallback={helpLoading}><Helpdesk /></Suspense></ProtectedRoute>} />
                  <Route path="/support/reseller" element={<SupportReseller />} />
                  {/* Redirect root to login */}
                  <Route path="/" element={<Navigate to="/login" replace />} />
                  
                  <Route path="/reseller/sales" element={<ProtectedRoute allowedRoles={["reseller"]}><Suspense fallback={salesLoading}><ResellerSales /></Suspense></ProtectedRoute>} />
                  <Route path="/admin/sales" element={<ProtectedRoute allowedRoles={["admin"]}><Suspense fallback={salesLoading}><AdminSalesProgram /></Suspense></ProtectedRoute>} />
                  <Route path="/r/:slug" element={<Suspense fallback={salesLoading}><PublicSalesInquiry /></Suspense>} />
                  {/* Public routes */}
                  <Route path="/login" element={<Login />} />
                  <Route path="/auth/token" element={<TokenAuth />} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                  <Route path="/sports-update/:updateId" element={<PublicSportsUpdate />} />
                  
                  {/* Protected admin routes */}
                  <Route path="/admin/finance" element={<ProtectedRoute allowedRoles={["admin"]}><AdminFinance /></ProtectedRoute>} />
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute allowedRoles={["admin"]}>
                        <AdminDashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/resellers"
                    element={
                      <ProtectedRoute allowedRoles={["admin"]}>
                        <AdminResellers />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/resellers/:id"
                    element={
                      <ProtectedRoute allowedRoles={["admin"]}>
                        <AdminResellerDetail />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/customers"
                    element={
                      <ProtectedRoute allowedRoles={["admin"]}>
                        <AdminCustomers />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/credits"
                    element={
                      <ProtectedRoute allowedRoles={["admin"]}>
                        <AdminCredits />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/logs"
                    element={
                      <ProtectedRoute allowedRoles={["admin"]}>
                        <AdminLogs />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/settings"
                    element={
                      <ProtectedRoute allowedRoles={["admin"]}>
                        <AdminSettings />
                      </ProtectedRoute>
                    }
                  />
                  
                  <Route path="/admin/sports" element={<ProtectedRoute allowedRoles={["admin"]}><AdminSports /></ProtectedRoute>} />
                  {/* Reseller Routes */}
                  <Route path="/reseller" element={
                    <ProtectedRoute allowedRoles={['reseller']}>
                      <ResellerDashboard />
                    </ProtectedRoute>
                  } />
                  
                  <Route path="/reseller/customers" element={
                    <ProtectedRoute allowedRoles={['reseller']}>
                      <ResellerCustomers />
                    </ProtectedRoute>
                  } />
                  
                  <Route path="/reseller/sports-updates" element={
                    <ProtectedRoute allowedRoles={['reseller']}>
                      <ResellerSportsUpdates />
                    </ProtectedRoute>
                  } />
                  
                  <Route path="/reseller/credits" element={
                    <ProtectedRoute allowedRoles={['reseller']}>
                      <ResellerCredits />
                    </ProtectedRoute>
                  } />
                  
                  {/* Sub-Resellers Route */}
                  <Route path="/reseller/sub-resellers" element={
                    <ProtectedRoute allowedRoles={['reseller']}>
                      <ResellerSubResellers />
                    </ProtectedRoute>
                  } />
                  
                  {/* Credit Management Route */}
                  <Route path="/reseller/credit-management" element={
                    <ProtectedRoute allowedRoles={['reseller']}>
                      <ResellerCreditManagement />
                    </ProtectedRoute>
                  } />
                  
                  <Route path="/reseller/settings" element={
                    <ProtectedRoute allowedRoles={['reseller']}>
                      <ResellerSettings />
                    </ProtectedRoute>
                  } />
                  
                   {/* Funnel feature hidden from resellers */}
                  
                  {/* Catch-all for 404 */}
                  <Route path="*" element={<NotFound />} />
                </Routes></PageLoadBoundary>
                </SupportBoundary>
              </div>
            </Router>
          </TooltipProvider>
        </AppProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
