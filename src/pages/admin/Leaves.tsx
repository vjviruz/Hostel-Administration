import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { FileText, Check, X, Clock, TrendingUp, Calendar, Users, BarChart3, CheckCircle, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format, subDays, startOfMonth, endOfMonth, isWithinInterval } from "date-fns";

interface Leave {
  id: string;
  from_date: string;
  to_date: string;
  reason: string;
  status: string;
  reviewed_at: string | null;
  created_at: string;
  students: {
    full_name: string;
    reg_no: string;
  };
}

const Leaves = () => {
  const navigate = useNavigate();
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<string | null>(null);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
      return;
    }

    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", session.user.id);

    // Get the first role (assuming single role for now, or prioritize warden for this view if both)
    // Actually, let's just use the first role found.
    const role = roles?.[0]?.role;
    setUserRole(role || null);

    const isAdminOrWarden = roles?.some((r) => r.role === "admin" || r.role === "warden");
    if (!isAdminOrWarden) {
      navigate("/dashboard");
      return;
    }

    fetchLeaves();
  };

  const fetchLeaves = async () => {
    try {
      const { data, error } = await supabase
        .from("leaves")
        .select(`
          *,
          students (full_name, reg_no)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setLeaves(data || []);
    } catch (error: any) {
      toast.error("Error fetching leaves");
    } finally {
      setLoading(false);
    }
  };

  const handleLeaveAction = async (leaveId: string, action: 'approved' | 'rejected' | 'pending') => {
    // Optimistic update - update UI immediately for fast response
    const previousLeaves = [...leaves];
    setLeaves(leaves.map(leave =>
      leave.id === leaveId
        ? { ...leave, status: action, reviewed_at: new Date().toISOString() }
        : leave
    ));

    try {
      const { error } = await supabase
        .from("leaves")
        .update({
          status: action,
          reviewed_at: action === 'pending' ? null : new Date().toISOString()
        })
        .eq("id", leaveId);

      if (error) throw error;

      toast.success(`Leave ${action === 'pending' ? 'reverted to pending' : action}`);
    } catch (error: any) {
      // Revert on error
      setLeaves(previousLeaves);
      toast.error(`Error: ${error.message}`);
    }
  };

  // Analytics calculations
  const totalLeaves = leaves.length;
  const pendingLeaves = leaves.filter(l => l.status === "pending").length;
  const approvedLeaves = leaves.filter(l => l.status === "approved").length;
  const rejectedLeaves = leaves.filter(l => l.status === "rejected").length;

  // This month's leaves
  const thisMonthStart = startOfMonth(new Date());
  const thisMonthEnd = endOfMonth(new Date());
  const thisMonthLeaves = leaves.filter(l =>
    isWithinInterval(new Date(l.created_at), { start: thisMonthStart, end: thisMonthEnd })
  ).length;

  // Last 7 days
  const last7Days = leaves.filter(l =>
    new Date(l.created_at) >= subDays(new Date(), 7)
  ).length;

  // Approval rate
  const processedLeaves = approvedLeaves + rejectedLeaves;
  const approvalRate = processedLeaves > 0 ? Math.round((approvedLeaves / processedLeaves) * 100) : 0;

  // Recent leaves (last 10)
  const recentLeaves = leaves.slice(0, 10);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge className="bg-warning"><Clock className="w-3 h-3 mr-1" />Pending</Badge>;
      case "approved":
        return <Badge className="bg-success"><Check className="w-3 h-3 mr-1" />Approved</Badge>;
      case "rejected":
        return <Badge className="bg-destructive"><X className="w-3 h-3 mr-1" />Rejected</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-muted-foreground">Loading analytics...</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
            {userRole === 'admin' ? (
              <>
                <BarChart3 className="w-8 h-8 text-primary" />
                Leave Analytics
              </>
            ) : (
              <>
                <FileText className="w-8 h-8 text-primary" />
                Leave Management
              </>
            )}
          </h1>
          <p className="text-muted-foreground">
            {userRole === 'admin'
              ? "Overview of student leave requests and trends"
              : "Review and manage student leave applications"}
          </p>
        </div>

        {/* Stats Cards - Admin Only */}
        {userRole === 'admin' && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-blue-600">Total Requests</p>
                      <p className="text-3xl font-bold text-blue-700">{totalLeaves}</p>
                    </div>
                    <FileText className="w-10 h-10 text-blue-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-gradient-to-br from-amber-50 to-amber-100 border-amber-200">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-amber-600">Pending</p>
                      <p className="text-3xl font-bold text-amber-700">{pendingLeaves}</p>
                    </div>
                    <Clock className="w-10 h-10 text-amber-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-green-600">Approved</p>
                      <p className="text-3xl font-bold text-green-700">{approvedLeaves}</p>
                    </div>
                    <Check className="w-10 h-10 text-green-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-gradient-to-br from-red-50 to-red-100 border-red-200">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-red-600">Rejected</p>
                      <p className="text-3xl font-bold text-red-700">{rejectedLeaves}</p>
                    </div>
                    <X className="w-10 h-10 text-red-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Secondary Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-purple-100 flex items-center justify-center">
                      <Calendar className="w-6 h-6 text-purple-600" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">This Month</p>
                      <p className="text-2xl font-bold">{thisMonthLeaves}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-indigo-100 flex items-center justify-center">
                      <TrendingUp className="w-6 h-6 text-indigo-600" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Last 7 Days</p>
                      <p className="text-2xl font-bold">{last7Days}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center">
                      <Users className="w-6 h-6 text-emerald-600" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Approval Rate</p>
                      <p className="text-2xl font-bold">{approvalRate}%</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </>
        )}

        {/* Recent Leaves Table */}
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5" />
              Recent Leave Requests
            </CardTitle>
            <CardDescription>Last 10 leave requests from students</CardDescription>
          </CardHeader>
          <CardContent>
            {recentLeaves.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No leave requests found
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="pb-3 font-medium">Student</th>
                      <th className="pb-3 font-medium">Reg No</th>
                      <th className="pb-3 font-medium">Duration</th>
                      <th className="pb-3 font-medium">Status</th>
                      <th className="pb-3 font-medium">Applied</th>
                      {userRole === 'warden' && <th className="pb-3 font-medium">Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {recentLeaves.map((leave) => (
                      <tr key={leave.id} className="border-b last:border-0">
                        <td className="py-3 font-medium">{leave.students.full_name}</td>
                        <td className="py-3 text-muted-foreground">{leave.students.reg_no}</td>
                        <td className="py-3 text-sm">
                          {format(new Date(leave.from_date), "MMM dd")} - {format(new Date(leave.to_date), "MMM dd")}
                        </td>
                        <td className="py-3">{getStatusBadge(leave.status)}</td>
                        <td className="py-3 text-sm text-muted-foreground">
                          {format(new Date(leave.created_at), "MMM dd, yyyy")}
                        </td>
                        {userRole === 'warden' && (
                          <td className="py-3">
                            {leave.status === 'pending' ? (
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="text-green-600 hover:text-green-700 hover:bg-green-50 border-green-200"
                                  onClick={() => handleLeaveAction(leave.id, 'approved')}
                                >
                                  <CheckCircle className="w-4 h-4 mr-1" />
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                                  onClick={() => handleLeaveAction(leave.id, 'rejected')}
                                >
                                  <XCircle className="w-4 h-4 mr-1" />
                                  Reject
                                </Button>
                              </div>
                            ) : (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-muted-foreground hover:text-foreground"
                                onClick={() => handleLeaveAction(leave.id, 'pending')}
                              >
                                <Clock className="w-4 h-4 mr-1" />
                                Revert
                              </Button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default Leaves;
