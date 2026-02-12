import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { User } from "@supabase/supabase-js";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Home, DollarSign, FileText, Bell, UserCheck, Building2, UserPlus, User as UserIcon, ShieldCheck } from "lucide-react";
import { DailyVerse } from "@/components/DailyVerse";
import { HostelChatbot } from "@/components/HostelChatbot";

const AdminDashboard = () => {
    const navigate = useNavigate();
    const [user, setUser] = useState<User | null>(null);
    const [userName, setUserName] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({
        totalStudents: 0,
        totalRooms: 0,
        pendingFees: 0,
        pendingLeaves: 0,
        activeNotices: 0,
        pendingApplicants: 0,
        totalHostels: 0,
        totalWardens: 0,
        todayAttendance: 0,
    });

    useEffect(() => {
        checkAuth();
    }, []);

    useEffect(() => {
        if (user) {
            fetchStats();
        }
    }, [user]);

    const checkAuth = async () => {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
            navigate("/auth");
            return;
        }
        setUser(session.user);

        // Fetch profile
        const { data: profileData } = await supabase
            .from("profiles")
            .select("full_name")
            .eq("id", session.user.id)
            .single();

        if (profileData?.full_name) {
            setUserName(profileData.full_name);
        } else {
            setUserName(session.user.user_metadata?.full_name || null);
        }
        setLoading(false);
    };

    const fetchStats = async () => {
        try {
            // Execute all queries in parallel
            const [
                { count: studentCount },
                { count: roomCount },
                { data: allAnnouncements },
                { count: fees },
                { count: leaves },
                { count: applicants },
                { count: hostels },
                { count: wardens },
                { count: attendance }
            ] = await Promise.all([
                supabase.from("students").select("*", { count: "exact", head: true }),
                supabase.from("rooms").select("*", { count: "exact", head: true }),
                supabase.from("announcements").select("id").or("expires_at.is.null,expires_at.gt.now()"),
                supabase.from("fees").select("*", { count: "exact", head: true }).eq("paid", false),
                supabase.from("leaves").select("*", { count: "exact", head: true }).eq("status", "pending"),
                supabase.from("student_applicants").select("*", { count: "exact", head: true }).eq("status", "pending"),
                supabase.from("hostels").select("*", { count: "exact", head: true }),
                supabase.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "warden"),
                supabase.from("attendance").select("*", { count: "exact", head: true }).eq("date", new Date().toISOString().split('T')[0]).eq("status", "present")
            ]);

            const attendancePercentage = studentCount ? Math.round(((attendance || 0) / studentCount) * 100) : 0;

            setStats({
                totalStudents: studentCount || 0,
                totalRooms: roomCount || 0,
                pendingFees: fees || 0,
                pendingLeaves: leaves || 0,
                activeNotices: allAnnouncements?.length || 0,
                pendingApplicants: applicants || 0,
                totalHostels: hostels || 0,
                totalWardens: wardens || 0,
                todayAttendance: attendancePercentage,
            });
        } catch (error) {
            console.error("Error fetching stats:", error);
        }
    };

    if (loading) {
        return (
            <Layout>
                <div className="flex items-center justify-center min-h-[60vh]">
                    <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
                        <p className="mt-4 text-muted-foreground">Loading dashboard...</p>
                    </div>
                </div>
            </Layout>
        );
    }

    return (
        <Layout>
            <div className="container mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8">
                {/* Welcome Section */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 mb-6 md:mb-8">
                    <Card className="lg:col-span-2 shadow-lg border-t-4 border-t-primary">
                        <CardContent className="p-6">
                            <div className="flex items-start gap-4">
                                <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                                    <UserIcon className="w-8 h-8 text-primary" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2 mb-2">
                                        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 truncate">
                                            {userName || "Admin"}
                                        </h1>
                                        <div className="px-3 py-1 rounded-lg bg-primary/10 border border-primary/20">
                                            <span className="text-sm font-medium text-primary capitalize flex items-center gap-1.5">
                                                <ShieldCheck className="w-4 h-4" />
                                                Admin
                                            </span>
                                        </div>
                                    </div>
                                    <p className="text-muted-foreground mb-1">
                                        {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="shadow-lg border-t-4 border-t-blue-500">
                        <CardContent className="p-6">
                            <h3 className="text-sm font-medium text-muted-foreground mb-4">Quick Overview</h3>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Users className="w-4 h-4 text-primary" />
                                        <span className="text-sm font-medium">Students</span>
                                    </div>
                                    <span className="text-2xl font-bold text-primary">{stats.totalStudents}</span>
                                </div>
                                <div className="h-px bg-gray-200"></div>
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Home className="w-4 h-4 text-blue-600" />
                                        <span className="text-sm font-medium">Rooms</span>
                                    </div>
                                    <span className="text-2xl font-bold text-blue-600">{stats.totalRooms}</span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="mb-6">
                    <DailyVerse />
                </div>

                {/* Dashboard Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
                    <Card
                        className="shadow-card hover:shadow-glow transition-all cursor-pointer touch-manipulation"
                        onClick={() => navigate("/admin/applicants")}
                    >
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Pending Applicants</CardTitle>
                            <UserPlus className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-warning">{stats.pendingApplicants}</div>
                            <p className="text-xs text-muted-foreground">Students awaiting assignment</p>
                        </CardContent>
                    </Card>

                    <Card
                        className="shadow-card hover:shadow-glow transition-all cursor-pointer touch-manipulation"
                        onClick={() => navigate("/admin/hostels")}
                    >
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Hostels</CardTitle>
                            <Building2 className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-primary">{stats.totalHostels}</div>
                            <p className="text-xs text-muted-foreground">Click to manage</p>
                        </CardContent>
                    </Card>

                    <Card
                        className="shadow-card hover:shadow-glow transition-all cursor-pointer touch-manipulation"
                        onClick={() => navigate("/admin/wardens")}
                    >
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Wardens</CardTitle>
                            <Users className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-secondary">{stats.totalWardens}</div>
                            <p className="text-xs text-muted-foreground">Click to manage</p>
                        </CardContent>
                    </Card>

                    <Card
                        className="shadow-card hover:shadow-glow transition-all cursor-pointer touch-manipulation"
                        onClick={() => navigate("/admin/students")}
                    >
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Students</CardTitle>
                            <Users className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-primary">{stats.totalStudents}</div>
                            <p className="text-xs text-muted-foreground">Click to manage</p>
                        </CardContent>
                    </Card>

                    <Card
                        className="shadow-card hover:shadow-glow transition-all cursor-pointer touch-manipulation"
                        onClick={() => navigate("/admin/fees")}
                    >
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Pending Fees</CardTitle>
                            <DollarSign className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-warning">{stats.pendingFees}</div>
                            <p className="text-xs text-muted-foreground">Click to manage</p>
                        </CardContent>
                    </Card>

                    <Card
                        className="shadow-card hover:shadow-glow transition-all cursor-pointer touch-manipulation"
                        onClick={() => navigate("/admin/leaves")}
                    >
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Leave Requests</CardTitle>
                            <FileText className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-accent">{stats.pendingLeaves}</div>
                            <p className="text-xs text-muted-foreground">Pending approval</p>
                        </CardContent>
                    </Card>

                    <Card
                        className="shadow-card hover:shadow-glow transition-all cursor-pointer touch-manipulation"
                        onClick={() => navigate("/announcements")}
                    >
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Active Notices</CardTitle>
                            <Bell className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-success">{stats.activeNotices}</div>
                            <p className="text-xs text-muted-foreground">Click to view</p>
                        </CardContent>
                    </Card>

                    <Card
                        className="shadow-card hover:shadow-glow transition-all cursor-pointer touch-manipulation"
                        onClick={() => navigate("/admin/attendance")}
                    >
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Today's Attendance</CardTitle>
                            <UserCheck className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-primary">{stats.todayAttendance}%</div>
                            <p className="text-xs text-muted-foreground">Click to manage</p>
                        </CardContent>
                    </Card>
                </div>
            </div>
            <HostelChatbot />
        </Layout>
    );
};

export default AdminDashboard;
