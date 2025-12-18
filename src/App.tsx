import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";
import Students from "./pages/admin/Students";
import Fees from "./pages/admin/Fees";
import AdminLeaves from "./pages/admin/Leaves";
import Attendance from "./pages/admin/Attendance";
import Wardens from "./pages/admin/Wardens";
import Hostels from "./pages/admin/Hostels";
import HostelDetails from "./pages/admin/HostelDetails";
import StudentApplicants from "./pages/admin/StudentApplicants";
import Visitors from "./pages/Visitors";
import Announcements from "./pages/Announcements";
import Leaves from "./pages/Leaves";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/admin/students" element={<Students />} />
          <Route path="/admin/rooms" element={<Navigate to="/admin/hostels" replace />} />
          <Route path="/admin/fees" element={<Fees />} />
          <Route path="/admin/leaves" element={<AdminLeaves />} />
          <Route path="/admin/attendance" element={<Attendance />} />
          <Route path="/admin/wardens" element={<Wardens />} />
          <Route path="/admin/hostels" element={<Hostels />} />
          <Route path="/admin/hostels/:hostelId" element={<HostelDetails />} />
          <Route path="/admin/applicants" element={<StudentApplicants />} />
          <Route path="/visitors" element={<Visitors />} />
          <Route path="/announcements" element={<Announcements />} />
          <Route path="/leaves" element={<Leaves />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
