import { ReactNode, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Session, User } from "@supabase/supabase-js";
import { Button } from "./ui/button";
import { Building2, LogOut, Menu, X, User as UserIcon } from "lucide-react";
import { toast } from "sonner";

interface LayoutProps {
  children: ReactNode;
}

export const Layout = ({ children }: LayoutProps) => {
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
      }
    );

    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      // Fetch user role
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

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-white/80 backdrop-blur-sm shadow-sm">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate("/")}>
            <div className="w-10 h-10 bg-gradient-primary rounded-lg flex items-center justify-center">
              <Building2 className="w-6 h-6 text-white" />
            </div>
            <span className="font-bold text-xl">Hostel Management</span>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-4">
            {user ? (
              <>
                {(userRole === "admin" || userRole === "warden") && (
                  <>
                    <Button onClick={() => navigate("/dashboard")} variant="ghost" size="sm">
                      Dashboard
                    </Button>
                    <Button onClick={() => navigate("/admin/students")} variant="ghost" size="sm">
                      Students
                    </Button>
                    {userRole === "admin" && (
                      <>
                        <Button onClick={() => navigate("/admin/hostels")} variant="ghost" size="sm">
                          Hostels
                        </Button>
                        <Button onClick={() => navigate("/admin/applicants")} variant="ghost" size="sm">
                          Applicants
                        </Button>
                        <Button onClick={() => navigate("/admin/wardens")} variant="ghost" size="sm">
                          Wardens
                        </Button>
                      </>
                    )}
                  </>
                )}
                <span className="text-sm text-muted-foreground">
                  {user.email}
                </span>
                <Button onClick={() => navigate("/profile")} variant="outline" size="sm">
                  <UserIcon className="w-4 h-4 mr-2" />
                  Profile
                </Button>
                <Button onClick={handleLogout} variant="outline" size="sm">
                  <LogOut className="w-4 h-4 mr-2" />
                  Logout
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
            className="md:hidden"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t bg-white p-4">
            {user ? (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">{user.email}</p>
                <Button onClick={() => { navigate("/profile"); setMobileMenuOpen(false); }} variant="outline" size="sm" className="w-full">
                  <UserIcon className="w-4 h-4 mr-2" />
                  Profile
                </Button>
                <Button onClick={handleLogout} variant="outline" size="sm" className="w-full">
                  <LogOut className="w-4 h-4 mr-2" />
                  Logout
                </Button>
              </div>
            ) : (
              <Button onClick={() => navigate("/auth")} size="sm" className="w-full">
                Login
              </Button>
            )}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main>{children}</main>
    </div>
  );
};
