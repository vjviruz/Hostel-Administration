import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Session, User } from "@supabase/supabase-js";

interface AuthContextType {
    user: User | null;
    session: Session | null;
    userRole: string | null;
    hostelId: string | null;
    isAdmin: boolean;
    isWarden: boolean;
    isStudent: boolean;
    loading: boolean;
    refetch: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [session, setSession] = useState<Session | null>(null);
    const [userRole, setUserRole] = useState<string | null>(null);
    const [hostelId, setHostelId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    const fetchUserData = async () => {
        try {
            const { data: { session: currentSession } } = await supabase.auth.getSession();

            if (!currentSession) {
                setUser(null);
                setSession(null);
                setUserRole(null);
                setHostelId(null);
                setLoading(false);
                return;
            }

            setUser(currentSession.user);
            setSession(currentSession);

            // Fetch user role (cached for entire session)
            const { data: roleData } = await supabase
                .from("user_roles")
                .select("role")
                .eq("user_id", currentSession.user.id)
                .single();

            if (roleData) {
                setUserRole(roleData.role);

                // Fetch hostel_id if warden
                if (roleData.role === "warden") {
                    const { data: profile } = await supabase
                        .from("profiles")
                        .select("hostel_id")
                        .eq("id", currentSession.user.id)
                        .single();

                    setHostelId(profile?.hostel_id || null);
                }
            }

            setLoading(false);
        } catch (error) {
            console.error("Error fetching user data:", error);
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUserData();

        // Listen to auth changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            (_event, session) => {
                setSession(session);
                setUser(session?.user || null);
                if (!session) {
                    setUserRole(null);
                    setHostelId(null);
                } else {
                    fetchUserData();
                }
            }
        );

        return () => subscription.unsubscribe();
    }, []);

    const value: AuthContextType = {
        user,
        session,
        userRole,
        hostelId,
        isAdmin: userRole === "admin",
        isWarden: userRole === "warden",
        isStudent: userRole === "student",
        loading,
        refetch: fetchUserData,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
};
