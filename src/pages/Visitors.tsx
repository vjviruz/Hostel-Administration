import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Users, Search } from "lucide-react";
import { format } from "date-fns";

interface Visitor {
  id: string;
  visitor_name: string;
  visitor_phone: string;
  relationship: string;
  purpose: string;
  visit_date: string;
  check_in_time: string;
  check_out_time: string;
  created_at: string;
}

export default function Visitors() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [studentId, setStudentId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    visitor_name: "",
    visitor_phone: "",
    relationship: "",
    purpose: "",
    visit_date: format(new Date(), "yyyy-MM-dd"),
    check_in_time: "",
  });

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
      return;
    }

    // Get student ID
    const { data: student } = await supabase
      .from("students")
      .select("id")
      .eq("user_id", session.user.id)
      .single();

    if (student) {
      setStudentId(student.id);
      fetchVisitors(student.id);
    } else {
      setLoading(false);
    }
  };

  const fetchVisitors = async (studentId: string) => {
    const { data, error } = await supabase
      .from("visitors")
      .select("*")
      .eq("student_id", studentId)
      .order("visit_date", { ascending: false });

    if (error) {
      toast({
        title: "Error",
        description: "Failed to fetch visitors",
        variant: "destructive",
      });
    } else {
      setVisitors(data || []);
    }
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!studentId) {
      toast({
        title: "Error",
        description: "Student ID not found",
        variant: "destructive",
      });
      return;
    }

    const { error } = await supabase.from("visitors").insert({
      student_id: studentId,
      ...formData,
    });

    if (error) {
      toast({
        title: "Error",
        description: "Failed to log visitor",
        variant: "destructive",
      });
    } else {
      toast({
        title: "Success",
        description: "Visitor logged successfully",
      });
      setShowForm(false);
      setFormData({
        visitor_name: "",
        visitor_phone: "",
        relationship: "",
        purpose: "",
        visit_date: format(new Date(), "yyyy-MM-dd"),
        check_in_time: "",
      });
      fetchVisitors(studentId);
    }
  };

  const filteredVisitors = visitors.filter(
    (v) =>
      v.visitor_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.relationship.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <Layout>
        <div className="flex justify-center items-center min-h-screen">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto p-6 max-w-7xl">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
              <Users className="h-8 w-8" />
              Visitor Logs
            </h1>
            <p className="text-muted-foreground mt-1">
              Track your hostel visitors
            </p>
          </div>
          <Button onClick={() => setShowForm(!showForm)}>
            {showForm ? "Cancel" : "Log New Visitor"}
          </Button>
        </div>

        {showForm && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Log Visitor</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="visitor_name">Visitor Name*</Label>
                    <Input
                      id="visitor_name"
                      value={formData.visitor_name}
                      onChange={(e) =>
                        setFormData({ ...formData, visitor_name: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="visitor_phone">Phone Number</Label>
                    <Input
                      id="visitor_phone"
                      value={formData.visitor_phone}
                      onChange={(e) =>
                        setFormData({ ...formData, visitor_phone: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor="relationship">Relationship</Label>
                    <Input
                      id="relationship"
                      placeholder="e.g., Parent, Friend"
                      value={formData.relationship}
                      onChange={(e) =>
                        setFormData({ ...formData, relationship: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor="visit_date">Visit Date*</Label>
                    <Input
                      id="visit_date"
                      type="date"
                      value={formData.visit_date}
                      onChange={(e) =>
                        setFormData({ ...formData, visit_date: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="check_in_time">Check-in Time*</Label>
                    <Input
                      id="check_in_time"
                      type="time"
                      value={formData.check_in_time}
                      onChange={(e) =>
                        setFormData({ ...formData, check_in_time: e.target.value })
                      }
                      required
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="purpose">Purpose of Visit</Label>
                  <Textarea
                    id="purpose"
                    value={formData.purpose}
                    onChange={(e) =>
                      setFormData({ ...formData, purpose: e.target.value })
                    }
                    rows={3}
                  />
                </div>
                <Button type="submit" className="w-full">
                  Log Visitor
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        <Card className="mb-4">
          <CardContent className="pt-6">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by visitor name or relationship..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4">
          {filteredVisitors.length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center text-muted-foreground">
                No visitors logged yet
              </CardContent>
            </Card>
          ) : (
            filteredVisitors.map((visitor) => (
              <Card key={visitor.id}>
                <CardContent className="pt-6">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Visitor Name</p>
                      <p className="font-semibold">{visitor.visitor_name}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Relationship</p>
                      <p className="font-semibold">{visitor.relationship || "N/A"}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Visit Date</p>
                      <p className="font-semibold">
                        {format(new Date(visitor.visit_date), "MMM dd, yyyy")}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Check-in Time</p>
                      <p className="font-semibold">{visitor.check_in_time}</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-sm text-muted-foreground">Purpose</p>
                      <p className="font-semibold">{visitor.purpose || "N/A"}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Phone</p>
                      <p className="font-semibold">{visitor.visitor_phone || "N/A"}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </Layout>
  );
}
