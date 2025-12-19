import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { User } from "@supabase/supabase-js";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Home, DollarSign, FileText, Bell, UserCheck, Building2, UserPlus } from "lucide-react";
import { HostelChatbot } from "@/components/HostelChatbot";

const Dashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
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
  const [studentData, setStudentData] = useState<{
    room: any;
    fees: any[];
    leaves: any[];
    hostel: any;
    fee_amount: number | null;
    fee_paid: boolean | null;
    hostel_category: string | null;
  } | null>(null);

  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => {
    if (user && userRole) {
      fetchStats();
      if (userRole === "student") {
        fetchStudentData();
      }
    }
  }, [user, userRole]);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();

    if (!session) {
      navigate("/auth");
      return;
    }

    setUser(session.user);

    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", session.user.id)
      .single();

    if (roleData) {
      setUserRole(roleData.role);
    }

    // Fetch user's name from profiles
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
      let wardenHostelId: string | null = null;
      if (userRole === "warden") {
        const { data: profile } = await supabase
          .from("profiles")
          .select("hostel_id")
          .eq("id", user?.id)
          .single();
        wardenHostelId = profile?.hostel_id || null;
      }

      // Count students based on role
      let studentQuery = supabase
        .from("students")
        .select("*", { count: "exact", head: true });

      if (userRole === "warden" && wardenHostelId) {
        studentQuery = studentQuery.eq("hostel_id", wardenHostelId);
      }

      const { count: studentCount } = await studentQuery;

      // Count rooms based on role
      let roomQuery = supabase
        .from("rooms")
        .select("*", { count: "exact", head: true });

      if (userRole === "warden" && wardenHostelId) {
        roomQuery = roomQuery.eq("hostel_id", wardenHostelId);
      }

      const { count: roomCount } = await roomQuery;

      // Get student IDs for fee/leave filtering
      let studentIdsQuery = supabase
        .from("students")
        .select("id");

      if (userRole === "warden" && wardenHostelId) {
        studentIdsQuery = studentIdsQuery.eq("hostel_id", wardenHostelId);
      }

      const { data: studentsInHostel } = await studentIdsQuery;
      const studentIds = studentsInHostel?.map(s => s.id) || [];

      // Count fees
      let feeQuery = supabase
        .from("fees")
        .select("*", { count: "exact", head: true })
        .eq("paid", false);

      if (userRole === "warden" && studentIds.length > 0) {
        feeQuery = feeQuery.in("student_id", studentIds);
      }

      const { count: feeCount } = await feeQuery;

      // Count leaves
      let leaveQuery = supabase
        .from("leaves")
        .select("*", { count: "exact", head: true })
        .eq("status", "pending");

      if (userRole === "warden" && studentIds.length > 0) {
        leaveQuery = leaveQuery.in("student_id", studentIds);
      }

      const { count: leaveCount } = await leaveQuery;

      // Count announcements
      const { count: noticeCount } = await supabase
        .from("announcements")
        .select("*", { count: "exact", head: true })
        .or("expires_at.is.null,expires_at.gt.now()");

      // Admin-specific stats
      let applicantCount = 0;
      let hostelCount = 0;
      let wardenCount = 0;

      if (userRole === "admin") {
        const { count: appCount } = await supabase
          .from("student_applicants")
          .select("*", { count: "exact", head: true })
          .eq("status", "pending");
        applicantCount = appCount || 0;

        const { count: hCount } = await supabase
          .from("hostels")
          .select("*", { count: "exact", head: true });
        hostelCount = hCount || 0;

        const { count: wCount } = await supabase
          .from("user_roles")
          .select("*", { count: "exact", head: true })
          .eq("role", "warden");
        wardenCount = wCount || 0;
      }

      // Today's attendance percentage
      const today = new Date().toISOString().split("T")[0];
      const { count: presentCount } = await supabase
        .from("attendance")
        .select("*", { count: "exact", head: true })
        .eq("date", today)
        .eq("status", "present");

      const attendancePercentage = studentIds.length > 0
        ? Math.round(((presentCount || 0) / studentIds.length) * 100)
        : 0;

      setStats({
        totalStudents: studentCount || 0,
        totalRooms: roomCount || 0,
        pendingFees: feeCount || 0,
        pendingLeaves: leaveCount || 0,
        activeNotices: noticeCount || 0,
        pendingApplicants: applicantCount,
        totalHostels: hostelCount,
        totalWardens: wardenCount,
        todayAttendance: attendancePercentage,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  };

  const fetchStudentData = async () => {
    try {
      const { data: studentRecord } = await supabase
        .from("students")
        .select("*, rooms(*), hostels(*)")
        .eq("user_id", user?.id)
        .single();

      if (!studentRecord) return;

      const { data: fees } = await supabase
        .from("fees")
        .select("*")
        .eq("student_id", studentRecord.id)
        .order("due_date", { ascending: false });

      const { data: leaves } = await supabase
        .from("leaves")
        .select("*")
        .eq("student_id", studentRecord.id)
        .order("created_at", { ascending: false });

      setStudentData({
        room: studentRecord.rooms,
        fees: fees || [],
        leaves: leaves || [],
        hostel: studentRecord.hostels,
        fee_amount: studentRecord.fee_amount,
        fee_paid: studentRecord.fee_paid,
        hostel_category: studentRecord.hostel_category,
      });
    } catch (error) {
      console.error("Error fetching student data:", error);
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
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">
            Welcome, <span className="text-primary">{userName || user?.email}</span>
          </h1>
          <p className="text-muted-foreground">
            Role: <span className="font-semibold capitalize">{userRole}</span>
          </p>
        </div>

        {/* Dashboard Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {userRole === "admin" && (
            <>
              <Card
                className="shadow-card hover:shadow-glow transition-all cursor-pointer"
                onClick={() => navigate("/admin/applicants")}
              >
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Pending Applicants</CardTitle>
                  <UserPlus className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-warning">{stats.pendingApplicants}</div>
                  <p className="text-xs text-muted-foreground">Students awaiting assignment</p>
                </CardContent>
              </Card>

              <Card
                className="shadow-card hover:shadow-glow transition-all cursor-pointer"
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
                className="shadow-card hover:shadow-glow transition-all cursor-pointer"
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
            </>
          )}

          {(userRole === "admin" || userRole === "warden") && (
            <>
              <Card
                className="shadow-card hover:shadow-glow transition-all cursor-pointer"
                onClick={() => navigate("/admin/students")}
              >
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    {userRole === "warden" ? "My Hostel Students" : "Total Students"}
                  </CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-primary">{stats.totalStudents}</div>
                  <p className="text-xs text-muted-foreground">Click to manage</p>
                </CardContent>
              </Card>

              <Card
                className="shadow-card hover:shadow-glow transition-all cursor-pointer"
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
                className="shadow-card hover:shadow-glow transition-all cursor-pointer"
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
                className="shadow-card hover:shadow-glow transition-all cursor-pointer"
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
                className="shadow-card hover:shadow-glow transition-all cursor-pointer"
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
            </>
          )}

          {userRole === "student" && (
            <>
              {/* Pending Fee Notice Banner */}
              {studentData && studentData.fee_paid === false && studentData.fee_amount && (
                <Card className="shadow-lg border-2 border-amber-400 bg-gradient-to-r from-amber-50 to-orange-50 md:col-span-2 lg:col-span-3">
                  <CardContent className="py-6">
                    <div className="flex items-center justify-between flex-wrap gap-4">
                      <div className="flex items-center gap-4">
                        <div className="w-14 h-14 bg-amber-500 rounded-full flex items-center justify-center">
                          <DollarSign className="w-8 h-8 text-white" />
                        </div>
                        <div>
                          <h3 className="text-xl font-bold text-amber-800">⚠️ Pending Fee Payment</h3>
                          <p className="text-amber-700">
                            You have an outstanding hostel fee of{" "}
                            <span className="font-bold text-2xl">₹{studentData.fee_amount?.toLocaleString('en-IN')}</span>
                          </p>
                          <p className="text-sm text-amber-600 mt-1">
                            Category: <span className="font-semibold capitalize">{studentData.hostel_category || "General"}</span>
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-amber-700 mb-2">Please pay at the hostel office</p>
                        <span className="inline-block px-4 py-2 bg-amber-500 text-white rounded-lg font-semibold">
                          Payment Pending
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Fee Paid Success Banner */}
              {studentData && studentData.fee_paid === true && studentData.fee_amount && (
                <Card className="shadow-lg border-2 border-green-400 bg-gradient-to-r from-green-50 to-emerald-50 md:col-span-2 lg:col-span-3">
                  <CardContent className="py-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center">
                        <DollarSign className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-green-800">✅ Hostel Fee Paid</h3>
                        <p className="text-green-700">
                          You have paid ₹{studentData.fee_amount?.toLocaleString('en-IN')} for {studentData.hostel_category || "General"} category
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card className="shadow-card hover:shadow-glow transition-all">
                <CardHeader>
                  <CardTitle>My Hostel</CardTitle>
                  <CardDescription>Your assigned hostel details</CardDescription>
                </CardHeader>
                <CardContent>
                  {studentData?.hostel ? (
                    <div>
                      <p className="text-lg font-semibold">{studentData.hostel.name}</p>
                      <p className="text-sm text-muted-foreground">{studentData.hostel.address}</p>
                    </div>
                  ) : (
                    <p className="text-muted-foreground">Not assigned yet</p>
                  )}
                </CardContent>
              </Card>

              <Card className="shadow-card hover:shadow-glow transition-all">
                <CardHeader>
                  <CardTitle>My Room</CardTitle>
                  <CardDescription>Your assigned room details</CardDescription>
                </CardHeader>
                <CardContent>
                  {studentData?.room ? (
                    <div>
                      <p className="text-lg font-semibold">Room {studentData.room.room_number}</p>
                      <p className="text-sm text-muted-foreground">Floor {studentData.room.floor}</p>
                      <p className="text-sm text-muted-foreground">
                        Occupancy: {studentData.room.occupied_count}/{studentData.room.capacity}
                      </p>
                    </div>
                  ) : (
                    <p className="text-muted-foreground">Not assigned yet</p>
                  )}
                </CardContent>
              </Card>

              <Card className="shadow-card hover:shadow-glow transition-all">
                <CardHeader>
                  <CardTitle>My Fees</CardTitle>
                  <CardDescription>Fee payment status</CardDescription>
                </CardHeader>
                <CardContent>
                  {studentData?.fee_amount ? (
                    <div>
                      <p className="text-2xl font-bold text-primary">
                        ₹{studentData.fee_amount.toLocaleString('en-IN')}
                      </p>
                      <p className="text-sm text-muted-foreground capitalize mt-1">
                        Category: {studentData.hostel_category || "General"}
                      </p>
                      {studentData.fee_paid ? (
                        <p className="text-success font-semibold mt-2">✅ Fee Paid</p>
                      ) : (
                        <p className="text-warning font-semibold mt-2">⏳ Payment Pending</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-muted-foreground">No fees assigned</p>
                  )}
                </CardContent>
              </Card>

              <Card
                className="shadow-card hover:shadow-glow transition-all cursor-pointer"
                onClick={() => navigate("/leaves")}
              >
                <CardHeader>
                  <CardTitle>My Leaves</CardTitle>
                  <CardDescription>Leave request history</CardDescription>
                </CardHeader>
                <CardContent>
                  {studentData?.leaves && studentData.leaves.length > 0 ? (
                    <div className="space-y-1">
                      <p className="text-sm">
                        <span className="font-semibold text-yellow-600">{studentData.leaves.filter(l => l.status === 'pending').length}</span> pending
                      </p>
                      <p className="text-sm">
                        <span className="font-semibold text-green-600">{studentData.leaves.filter(l => l.status === 'approved').length}</span> approved
                      </p>
                      <p className="text-sm">
                        <span className="font-semibold text-red-600">{studentData.leaves.filter(l => l.status === 'rejected').length}</span> rejected
                      </p>
                      <p className="text-xs text-primary mt-2">Click to manage leaves →</p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-muted-foreground">No leaves requested</p>
                      <p className="text-xs text-primary mt-2">Click to apply for leave →</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>

      </div>
      <HostelChatbot />
    </Layout>
  );
};

export default Dashboard;
