import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";

// Public Pages
import Home from "./pages/public/Home";
import NotFound from "./pages/public/NotFound";

// Auth Pages
import Login from "./pages/auth/Login";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";

// Dispatcher
import DashboardDispatcher from "./pages/Dashboard";

// Admin Pages
import AdminDashboard from "./pages/admin/Dashboard";
import AdminProfile from "./pages/admin/Profile";
import AdminStudents from "./pages/admin/Students";
import Fees from "./pages/admin/Fees";
import AdminLeaves from "./pages/admin/Leaves";
import AdminAttendance from "./pages/admin/Attendance";
import Wardens from "./pages/admin/Wardens";
import Hostels from "./pages/admin/Hostels";
import HostelDetails from "./pages/admin/HostelDetails";
import StudentApplicants from "./pages/admin/StudentApplicants";
import AuditLedger from "./pages/admin/AuditLedger";
import AdminTransferRequests from "./pages/admin/TransferRequests";
import AdminAnnouncements from "./pages/admin/Announcements";

// Warden Pages
import WardenDashboard from "./pages/warden/Dashboard";
import WardenProfile from "./pages/warden/Profile";
import WardenStudents from "./pages/warden/Students";
import WardenLeaves from "./pages/warden/Leaves";
import WardenAttendance from "./pages/warden/Attendance";
import WardenTransferRequests from "./pages/warden/TransferRequests";
import WardenAnnouncements from "./pages/warden/Announcements";

// Student Pages
import StudentDashboard from "./pages/student/Dashboard";
import StudentProfile from "./pages/student/Profile";
import Studentattendance from "./pages/student/StudentAttendance";
import MyRoom from "./pages/student/MyRoom";
import StudentLeaves from "./pages/student/Leaves";
import HostelTransfer from "./pages/student/HostelTransfer";
import Visitors from "./pages/student/Visitors";
import StudentAnnouncements from "./pages/student/Announcements";

// Create a query client with optimized defaults for performance
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // Data stays fresh for 5 minutes
      gcTime: 1000 * 60 * 30, // Cache for 30 minutes
      refetchOnWindowFocus: false, // Don't refetch on window focus
      retry: 1, // Only retry failed requests once
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<Home />} />
            <Route path="/auth" element={<Login />} />
            <Route path="/auth/forgot-password" element={<ForgotPassword />} />
            <Route path="/auth/reset-password" element={<ResetPassword />} />

            {/* Dashboard Redirector */}
            <Route path="/dashboard" element={<DashboardDispatcher />} />

            {/* Admin Routes */}
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
            <Route path="/admin/profile" element={<AdminProfile />} />
            <Route path="/admin/students" element={<AdminStudents />} />
            <Route path="/admin/fees" element={<Fees />} />
            <Route path="/admin/leaves" element={<AdminLeaves />} />
            <Route path="/admin/attendance" element={<AdminAttendance />} />
            <Route path="/admin/wardens" element={<Wardens />} />
            <Route path="/admin/hostels" element={<Hostels />} />
            <Route path="/admin/hostels/:hostelId" element={<HostelDetails />} />
            <Route path="/admin/rooms" element={<Navigate to="/admin/hostels" replace />} />
            <Route path="/admin/applicants" element={<StudentApplicants />} />
            <Route path="/admin/audit" element={<AuditLedger />} />
            <Route path="/admin/transfer-requests" element={<AdminTransferRequests />} />
            <Route path="/admin/announcements" element={<AdminAnnouncements />} />

            {/* Warden Routes */}
            <Route path="/warden/dashboard" element={<WardenDashboard />} />
            <Route path="/warden/profile" element={<WardenProfile />} />
            <Route path="/warden/students" element={<WardenStudents />} />
            <Route path="/warden/leaves" element={<WardenLeaves />} />
            <Route path="/warden/attendance" element={<WardenAttendance />} />
            <Route path="/warden/transfer-requests" element={<WardenTransferRequests />} />
            <Route path="/warden/announcements" element={<WardenAnnouncements />} />

            {/* Student Routes */}
            <Route path="/student/dashboard" element={<StudentDashboard />} />
            <Route path="/student/profile" element={<StudentProfile />} />
            <Route path="/student/room" element={<MyRoom />} />
            <Route path="/student/leaves" element={<StudentLeaves />} />
            <Route path="/student/attendance" element={<Studentattendance />} />
            <Route path="/student/visitors" element={<Visitors />} />
            <Route path="/student/transfer" element={<HostelTransfer />} />
            <Route path="/student/announcements" element={<StudentAnnouncements />} />

            {/* Legacy/Redirect Routes (to maintain backward compatibility if needed, or redirect to role specific) */}
            <Route path="/profile" element={<Navigate to="/dashboard" replace />} />
            <Route path="/announcements" element={<Navigate to="/dashboard" replace />} />
            <Route path="/leaves" element={<Navigate to="/dashboard" replace />} />
            <Route path="/visitors" element={<Navigate to="/student/visitors" replace />} />
            <Route path="/hostel-transfer" element={<Navigate to="/student/transfer" replace />} />

            {/* Catch-all */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider >
);

export default App;
