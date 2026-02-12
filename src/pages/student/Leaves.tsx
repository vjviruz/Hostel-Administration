import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";

const Leaves = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [formData, setFormData] = useState({
    from_date: "",
    to_date: "",
    reason: "",
  });

  useEffect(() => {
    checkAuth();
    fetchLeaves();
  }, []);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      navigate("/auth");
      return;
    }

    // Get student record
    const { data: student } = await supabase
      .from("students")
      .select("id")
      .eq("user_id", session.user.id)
      .single();

    if (student) {
      setStudentId(student.id);
    }
  };

  const fetchLeaves = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data: student } = await supabase
        .from("students")
        .select("id")
        .eq("user_id", session.user.id)
        .single();

      if (!student) return;

      const { data, error } = await supabase
        .from("leaves")
        .select("*")
        .eq("student_id", student.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setLeaves(data || []);
    } catch (error) {
      console.error("Error fetching leaves:", error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!studentId) {
      toast({
        title: "Error",
        description: "Student profile not found",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.from("leaves").insert({
        student_id: studentId,
        from_date: formData.from_date,
        to_date: formData.to_date,
        reason: formData.reason,
        status: "pending",
      });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Leave request submitted successfully",
      });

      setFormData({ from_date: "", to_date: "", reason: "" });
      fetchLeaves();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "approved":
        return "default";
      case "rejected":
        return "destructive";
      default:
        return "secondary";
    }
  };

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-8">Leave Management</h1>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Apply for Leave Form */}
          <Card>
            <CardHeader>
              <CardTitle>Apply for Leave</CardTitle>
              <CardDescription>Submit a new leave request</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="from_date">From Date</Label>
                  <Input
                    id="from_date"
                    type="date"
                    required
                    value={formData.from_date}
                    onChange={(e) =>
                      setFormData({ ...formData, from_date: e.target.value })
                    }
                  />
                </div>

                <div>
                  <Label htmlFor="to_date">To Date</Label>
                  <Input
                    id="to_date"
                    type="date"
                    required
                    value={formData.to_date}
                    onChange={(e) =>
                      setFormData({ ...formData, to_date: e.target.value })
                    }
                  />
                </div>

                <div>
                  <Label htmlFor="reason">Reason</Label>
                  <Textarea
                    id="reason"
                    required
                    value={formData.reason}
                    onChange={(e) =>
                      setFormData({ ...formData, reason: e.target.value })
                    }
                    placeholder="Enter reason for leave"
                    rows={4}
                  />
                </div>

                <Button type="submit" disabled={loading} className="w-full">
                  {loading ? "Submitting..." : "Submit Leave Request"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Leave History */}
          <Card>
            <CardHeader>
              <CardTitle>Leave History</CardTitle>
              <CardDescription>Your previous leave requests</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {leaves.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">
                    No leave requests yet
                  </p>
                ) : (
                  leaves.map((leave) => (
                    <div
                      key={leave.id}
                      className="border rounded-lg p-4 space-y-2"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-semibold">
                            {format(new Date(leave.from_date), "MMM dd, yyyy")} -{" "}
                            {format(new Date(leave.to_date), "MMM dd, yyyy")}
                          </p>
                          <p className="text-sm text-muted-foreground mt-1">
                            {leave.reason}
                          </p>
                        </div>
                        <Badge variant={getStatusColor(leave.status)}>
                          {leave.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Applied: {format(new Date(leave.created_at), "MMM dd, yyyy")}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
};

export default Leaves;
