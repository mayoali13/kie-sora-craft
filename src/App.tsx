import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import DashboardWithTabs from "./pages/DashboardWithTabs";
import Landing from "./pages/Landing";
import Auth from "./pages/Auth";
import Admin from "./pages/Admin";
import AdminPlans from "./pages/AdminPlans";
import AdminUsers from "./pages/AdminUsers";
import AdminPayments from "./pages/AdminPayments";
import AdminTransactions from "./pages/AdminTransactions";
import AdminPendingPayments from "./pages/AdminPendingPayments";
import AdminApiSettings from "./pages/AdminApiSettings";
import AdminWithdrawals from "./pages/AdminWithdrawals";
import Pricing from "./pages/Pricing";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/pricing" element={<Pricing />} />
            
            {/* Main dashboard with tabs */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardWithTabs />
                </ProtectedRoute>
              }
            />
            
            {/* Redirect old routes */}
            <Route path="/videos" element={<Navigate to="/dashboard?tab=videos" replace />} />
            <Route path="/chat" element={<Navigate to="/dashboard?tab=chat" replace />} />
            <Route path="/projects" element={<Navigate to="/dashboard" replace />} />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <Admin />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/plans"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminPlans />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminUsers />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/payments"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminPayments />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/transactions"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminTransactions />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/payments/pending"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminPendingPayments />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/api-settings"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminApiSettings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/withdrawals"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminWithdrawals />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
