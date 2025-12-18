import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { FileText, Check, X, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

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
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("pending");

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

    const isAdminOrWarden = roles?.some((r) => r.role === "admin" || r.role === "warden");
    if (!isAdminOrWarden) {
      navigate("/dashboard");
      return;
    }

    fetchLeaves();
  };

  useEffect(() => {
    checkAuth();
  }, []);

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

  const handleApprove = async (leaveId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase
        .from("leaves")
        .update({
          status: "approved",
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", leaveId);

      if (error) throw error;

      toast.success("Leave approved");
      fetchLeaves();
    } catch (error: any) {
      toast.error(error.message || "Error approving leave");
    }
  };

  const handleReject = async (leaveId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase
        .from("leaves")
        .update({
          status: "rejected",
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", leaveId);

      if (error) throw error;

      toast.success("Leave rejected");
      fetchLeaves();
    } catch (error: any) {
      toast.error(error.message || "Error rejecting leave");
    }
  };

  const filteredLeaves = leaves.filter((leave) => {
    if (filter === "all") return true;
    return leave.status === filter;
  });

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
            <p className="mt-4 text-muted-foreground">Loading leaves...</p>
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
            <FileText className="w-8 h-8 text-primary" />
            Leave Management
          </h1>
          <p className="text-muted-foreground">Review and manage leave requests</p>
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-2 mb-6">
          <Button
            variant={filter === "pending" ? "default" : "outline"}
            onClick={() => setFilter("pending")}
          >
            Pending ({leaves.filter(l => l.status === "pending").length})
          </Button>
          <Button
            variant={filter === "approved" ? "default" : "outline"}
            onClick={() => setFilter("approved")}
          >
            Approved ({leaves.filter(l => l.status === "approved").length})
          </Button>
          <Button
            variant={filter === "rejected" ? "default" : "outline"}
            onClick={() => setFilter("rejected")}
          >
            Rejected ({leaves.filter(l => l.status === "rejected").length})
          </Button>
          <Button
            variant={filter === "all" ? "default" : "outline"}
            onClick={() => setFilter("all")}
          >
            All ({leaves.length})
          </Button>
        </div>

        {/* Leaves List */}
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle>Leave Requests</CardTitle>
            <CardDescription>Review and respond to student leave requests</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {filteredLeaves.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No leave requests found
                </div>
              ) : (
                filteredLeaves.map((leave) => (
                  <div
                    key={leave.id}
                    className="border rounded-lg p-4 hover:shadow-md transition-all"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="font-semibold">{leave.students.full_name}</h3>
                          <Badge variant="outline">{leave.students.reg_no}</Badge>
                          {getStatusBadge(leave.status)}
                        </div>
                        <div className="text-sm text-muted-foreground space-y-2">
                          <p className="font-medium">
                            📅 {format(new Date(leave.from_date), "MMM dd, yyyy")} -{" "}
                            {format(new Date(leave.to_date), "MMM dd, yyyy")}
                          </p>
                          <p>📝 Reason: {leave.reason}</p>
                          <p className="text-xs">
                            Applied on {format(new Date(leave.created_at), "MMM dd, yyyy 'at' hh:mm a")}
                          </p>
                          {leave.reviewed_at && (
                            <p className="text-xs text-success">
                              Reviewed on {format(new Date(leave.reviewed_at), "MMM dd, yyyy 'at' hh:mm a")}
                            </p>
                          )}
                        </div>
                      </div>
                      {leave.status === "pending" && (
                        <div className="flex gap-2">
                          <Button
                            onClick={() => handleApprove(leave.id)}
                            size="sm"
                            className="bg-success hover:bg-success/90"
                          >
                            <Check className="w-4 h-4 mr-1" />
                            Approve
                          </Button>
                          <Button
                            onClick={() => handleReject(leave.id)}
                            size="sm"
                            variant="destructive"
                          >
                            <X className="w-4 h-4 mr-1" />
                            Reject
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default Leaves;
