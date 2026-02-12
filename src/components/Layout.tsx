import { ReactNode, useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Session, User } from "@supabase/supabase-js";
import { Button } from "./ui/button";
import {
  Building2, LogOut, Menu, X, User as UserIcon, ShieldCheck,
  ArrowRightLeft, ChevronDown, Users, Home, FileUser, UserCog,
  LayoutDashboard, DollarSign, CalendarDays, ClipboardList, BedDouble, Eye,
  Megaphone
} from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface LayoutProps {
  children: ReactNode;
}

// Admin navigation items
const adminNavItems = [
  { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard, highlight: false },
  { path: "/admin/students", label: "Students", icon: Users, highlight: false },
  { path: "/admin/hostels", label: "Hostels", icon: Home, highlight: false },
  { path: "/admin/applicants", label: "Applicants", icon: FileUser, highlight: false },
  { path: "/admin/wardens", label: "Wardens", icon: UserCog, highlight: false },
  { path: "/admin/fees", label: "Fees", icon: DollarSign, highlight: false },
  { path: "/admin/leaves", label: "Leaves", icon: CalendarDays, highlight: false },
  { path: "/admin/attendance", label: "Attendance", icon: ClipboardList, highlight: false },
  { path: "/admin/transfer-requests", label: "Transfers", icon: ArrowRightLeft, highlight: false },
  { path: "/announcements", label: "Announcements", icon: Megaphone, highlight: false },
  { path: "/admin/audit", label: "Audit Logs", icon: ShieldCheck, highlight: true },
  { path: "/profile", label: "Profile", icon: UserIcon, highlight: false },
];

// Student navigation items
const studentNavItems = [
  { path: "/student/dashboard", label: "Dashboard", icon: LayoutDashboard, highlight: false },
  { path: "/student/room", label: "My Room", icon: BedDouble, highlight: false },
  { path: "/student/leaves", label: "Leave Requests", icon: CalendarDays, highlight: false },
  { path: "/student/attendance", label: "Attendance", icon: ClipboardList, highlight: false },
  { path: "/hostel-transfer", label: "Transfer Request", icon: ArrowRightLeft, highlight: false },
  { path: "/student/visitors", label: "Visitors", icon: Eye, highlight: false },
  { path: "/announcements", label: "Announcements", icon: Megaphone, highlight: false },
  { path: "/profile", label: "Profile", icon: UserIcon, highlight: false },
];

// Warden navigation items
const wardenNavItems = [
  { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard, highlight: false },
  { path: "/warden/students", label: "Students", icon: Users, highlight: false },
  { path: "/warden/leaves", label: "Leaves", icon: CalendarDays, highlight: false },
  { path: "/warden/attendance", label: "Attendance", icon: ClipboardList, highlight: false },
  { path: "/warden/transfer-requests", label: "Transfers", icon: ArrowRightLeft, highlight: false },
  { path: "/announcements", label: "Announcements", icon: Megaphone, highlight: false },
  { path: "/profile", label: "Profile", icon: UserIcon, highlight: false },
];



export const Layout = ({ children }: LayoutProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", session.user.id)
          .single()
          .then(({ data }) => {
            setUserRole(data?.role || null);
          });
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      toast.success("Logged out successfully");
      navigate("/auth");
    } catch (error) {
      toast.error("Error logging out");
    }
  };

  // Get navigation items based on role
  const getNavItems = () => {
    switch (userRole) {
      case "admin":
        return adminNavItems;
      case "warden":
        return wardenNavItems;
      case "student":
        return studentNavItems;
      default:
        return [];
    }
  };

  const navItems = getNavItems();
  const showSidebar = user && userRole && navItems.length > 0;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-white/80 backdrop-blur-sm shadow-sm">
        <div className="flex h-14 items-center justify-between px-3 sm:px-4 md:px-6">
          {/* Left: Logo + Sidebar Toggle */}
          <div className="flex items-center gap-2 sm:gap-3">
            {showSidebar && (
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="hidden md:flex p-1.5 rounded-md hover:bg-gray-100 transition-colors touch-manipulation"
                title={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
                aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <div className="flex items-center gap-2.5 cursor-pointer touch-manipulation group" onClick={() => navigate("/")}>
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 bg-white shadow-md group-hover:shadow-lg transition-shadow">
                <img
                  src="/favicon.png"
                  alt="Hostel Management"
                  className="w-8 h-8 object-contain"
                />
              </div>
              <span className="font-bold text-base sm:text-lg md:text-xl bg-gradient-to-r from-primary to-blue-600 bg-clip-text text-transparent">
                Hostel Management
              </span>
            </div>
          </div>

          {/* Right: User Menu */}
          <nav className="hidden md:flex items-center gap-2">
            {user ? (
              <>
                <Button onClick={handleLogout} variant="ghost" size="sm" className="text-red-600 hover:text-red-700 hover:bg-red-50">
                  <LogOut className="w-4 h-4" />
                </Button>
              </>
            ) : (
              <Button onClick={() => navigate("/auth")} size="sm">
                Login
              </Button>
            )}
          </nav>

          {/* Mobile Menu Button */}
          <button
            className="md:hidden p-1.5 touch-manipulation"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Navigation with smooth slide-down */}
        <div className={`md:hidden overflow-hidden transition-all duration-300 ease-in-out ${mobileMenuOpen ? 'max-h-[calc(100vh-3.5rem)] opacity-100' : 'max-h-0 opacity-0'
          }`}>
          <div className="border-t bg-white p-3 sm:p-4 space-y-2 max-h-[calc(100vh-3.5rem)] overflow-y-auto">
            {user ? (
              <>
                <p className="text-sm font-medium text-primary px-2 mb-2 capitalize">{userRole || "User"}</p>
                {navItems.map((item) => (
                  <Button
                    key={item.path}
                    onClick={() => { navigate(item.path); setMobileMenuOpen(false); }}
                    variant={location.pathname === item.path ? "default" : "ghost"}
                    size="sm"
                    className={`w-full justify-start min-h-[44px] ${item.highlight ? 'text-blue-600' : ''}`}
                  >
                    <item.icon className="w-4 h-4 mr-2 flex-shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Button>
                ))}
                <div className="border-t my-2 pt-2">
                  <Button
                    onClick={handleLogout}
                    variant="outline"
                    size="sm"
                    className="w-full justify-start text-red-600 mt-2 min-h-[44px]"
                  >
                    <LogOut className="w-4 h-4 mr-2 flex-shrink-0" />
                    Logout
                  </Button>
                </div>
              </>
            ) : (
              <Button onClick={() => navigate("/auth")} size="sm" className="w-full min-h-[44px]">
                Login
              </Button>
            )}
          </div>
        </div>
      </header >

      {/* Main Layout with Sidebar */}
      < div className="flex" >
        {/* Left Sidebar - Responsive width */}
        {
          showSidebar && sidebarOpen && (
            <aside className="hidden md:flex flex-col w-48 lg:w-56 xl:w-64 fixed top-14 left-0 h-[calc(100vh-3.5rem)] border-r bg-gray-50/50 p-3 overflow-y-auto z-40 transition-all duration-300">
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const isActive = location.pathname === item.path;
                  return (
                    <button
                      key={item.path}
                      onClick={() => navigate(item.path)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all min-h-[44px]
                      ${isActive
                          ? 'bg-primary text-white shadow-sm'
                          : item.highlight
                            ? 'text-blue-600 hover:bg-blue-50'
                            : 'text-gray-700 hover:bg-gray-100'
                        }`}
                    >
                      <item.icon className="w-4 h-4 flex-shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </aside>
          )
        }

        {/* Main Content - add responsive left margin and padding */}
        <main className={`flex-1 min-w-0 min-h-[calc(100vh-3.5rem)] transition-all duration-300 ${showSidebar && sidebarOpen ? 'md:ml-48 lg:ml-56 xl:ml-64' : ''
          }`}>
          {children}
        </main>
      </div >
    </div >
  );
};
