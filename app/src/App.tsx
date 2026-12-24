import { Toaster } from "~/components/ui/toaster";
import { Toaster as Sonner } from "~/components/ui/sonner";
import { TooltipProvider } from "~/components/ui/tooltip";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import { useEffect } from "react";
import Index from "~/pages/Index";
import { LoginPage } from "~/pages/LoginPage";
import { RegisterPage } from "~/pages/RegisterPage";
import { DashboardPage } from "~/pages/DashboardPage";
import { SettlementDetailsPage } from "~/pages/SettlementDetailsPage";
import { ExpenseDetailsPage } from "~/pages/ExpenseDetailsPage";
import { JoinSettlementPage } from "~/pages/JoinSettlementPage";
import NotFoundPage from "~/pages/NotFoundPage";
import { useAuthStore } from "~/stores/authStore";
import { SettlementCreatePage } from "~/pages/SettlementCreatePage";
import { SettlementEditPage } from "~/pages/SettlementEditPage";
import { ExpenseCreatePage } from "~/pages/ExpenseCreatePage";
import { ExpenseEditPage } from "~/pages/ExpenseEditPage";
import { ClaimParticipantPage } from "~/pages/ClaimParticipantPage";
import { FullPageLoading } from "~/features/loading/FullPageLoading";
import { clearCacheOnSessionChange, createQueryClient } from "~/lib/query-client";
import { withReturnTo } from "~/lib/return-to";

const queryClient = createQueryClient();

function ProtectedRoute() {
  const { isAuthenticated, isInitialized } = useAuthStore();
  const { pathname, search, hash } = useLocation();

  if (!isInitialized)
    return <FullPageLoading />;

  if (!isAuthenticated)
    return <Navigate to={withReturnTo('/login', `${pathname}${search}${hash}`)} replace />;

  return <Outlet />;
}

function AppContent() {
  const { initializeAuth } = useAuthStore();

  useEffect(() => clearCacheOnSessionChange(queryClient), []);

  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  return (
    <BrowserRouter>
      <Routes>
        <Route index element={<Index />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/settlements/create" element={<SettlementCreatePage />} />
          <Route path="/settlements/join" element={<JoinSettlementPage />} />
          <Route path="/settlements/:settlementId" element={<SettlementDetailsPage />} />
          <Route path="/settlements/:settlementId/claim" element={<ClaimParticipantPage />} />
          <Route path="/settlements/:settlementId/edit" element={<SettlementEditPage />} />
          <Route path="/settlements/:settlementId/expenses/create" element={<ExpenseCreatePage />} />
          <Route path="/settlements/:settlementId/expenses/:expenseId" element={<ExpenseDetailsPage />} />
          <Route path="/settlements/:settlementId/expenses/:expenseId/edit" element={<ExpenseEditPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <AppContent />
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
