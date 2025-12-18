import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { DollarSign, Plus, Check, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { format } from "date-fns";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

interface Fee {
  id: string;
  amount: number;
  due_date: string;
  paid: boolean;
  paid_at: string | null;
  description: string;
  students: {
    full_name: string;
    reg_no: string;
  };
}

interface Student {
  id: string;
  full_name: string;
  reg_no: string;
}

const Fees = () => {
  const navigate = useNavigate();
  const [fees, setFees] = useState<Fee[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [addFeeDialogOpen, setAddFeeDialogOpen] = useState(false);
  const [editFeeDialogOpen, setEditFeeDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedFee, setSelectedFee] = useState<Fee | null>(null);
  const [loading, setLoading] = useState(true);
  
  const [newFee, setNewFee] = useState({
    student_id: "",
    amount: "",
    due_date: "",
    description: "",
    assign_to_all: false,
  });

  const [editFee, setEditFee] = useState({
    amount: "",
    due_date: "",
    description: "",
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

    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", session.user.id);

    const isAdminOrWarden = roles?.some((r) => r.role === "admin" || r.role === "warden");
    if (!isAdminOrWarden) {
      navigate("/dashboard");
      return;
    }

    fetchFees();
    fetchStudents();
  };

  useEffect(() => {
    checkAuth();
  }, []);

  const fetchFees = async () => {
    try {
      const { data, error } = await supabase
        .from("fees")
        .select(`
          *,
          students (full_name, reg_no)
        `)
        .order("due_date", { ascending: true });

      if (error) throw error;
      setFees(data || []);
    } catch (error: any) {
      toast.error("Error fetching fees");
    } finally {
      setLoading(false);
    }
  };

  const fetchStudents = async () => {
    try {
      // Get only users with student role
      const { data: studentUsers } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "student");

      const studentUserIds = studentUsers?.map(u => u.user_id) || [];

      const { data, error } = await supabase
        .from("students")
        .select("id, full_name, reg_no")
        .in("user_id", studentUserIds)
        .order("full_name");

      if (error) throw error;
      setStudents(data || []);
    } catch (error: any) {
      toast.error("Error fetching students");
    }
  };

  const handleAddFee = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (newFee.assign_to_all) {
        // Assign fee to all students
        const feeRecords = students.map(student => ({
          student_id: student.id,
          amount: parseFloat(newFee.amount),
          due_date: newFee.due_date,
          description: newFee.description,
          paid: false,
        }));

        const { error } = await supabase.from("fees").insert(feeRecords);
        if (error) throw error;
        toast.success(`Fee added to all ${students.length} students successfully`);
      } else {
        // Assign fee to single student
        const { error } = await supabase.from("fees").insert([
          {
            student_id: newFee.student_id,
            amount: parseFloat(newFee.amount),
            due_date: newFee.due_date,
            description: newFee.description,
            paid: false,
          },
        ]);

        if (error) throw error;
        toast.success("Fee added successfully");
      }

      setAddFeeDialogOpen(false);
      setNewFee({ student_id: "", amount: "", due_date: "", description: "", assign_to_all: false });
      fetchFees();
    } catch (error: any) {
      toast.error(error.message || "Error adding fee");
    }
  };

  const handleMarkPaid = async (feeId: string) => {
    try {
      const { error } = await supabase
        .from("fees")
        .update({ paid: true, paid_at: new Date().toISOString() })
        .eq("id", feeId);

      if (error) throw error;

      toast.success("Fee marked as paid");
      fetchFees();
    } catch (error: any) {
      toast.error(error.message || "Error updating fee");
    }
  };

  const handleEditClick = (fee: Fee) => {
    setSelectedFee(fee);
    setEditFee({
      amount: fee.amount.toString(),
      due_date: fee.due_date,
      description: fee.description || "",
    });
    setEditFeeDialogOpen(true);
  };

  const handleUpdateFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFee) return;

    try {
      const { error } = await supabase
        .from("fees")
        .update({
          amount: parseFloat(editFee.amount),
          due_date: editFee.due_date,
          description: editFee.description,
        })
        .eq("id", selectedFee.id);

      if (error) throw error;

      toast.success("Fee updated successfully");
      setEditFeeDialogOpen(false);
      setSelectedFee(null);
      fetchFees();
    } catch (error: any) {
      toast.error(error.message || "Error updating fee");
    }
  };

  const handleDeleteClick = (fee: Fee) => {
    setSelectedFee(fee);
    setDeleteDialogOpen(true);
  };

  const handleDeleteFee = async () => {
    if (!selectedFee) return;

    try {
      const { error } = await supabase
        .from("fees")
        .delete()
        .match({ id: selectedFee.id });

      if (error) throw error;

      toast.success("Fee deleted successfully");
      setDeleteDialogOpen(false);
      setSelectedFee(null);
      fetchFees();
    } catch (error: any) {
      toast.error(error.message || "Error deleting fee");
    }
  };

  const totalPending = fees
    .filter(f => !f.paid)
    .reduce((sum, f) => sum + parseFloat(f.amount.toString()), 0);

  const totalPaid = fees
    .filter(f => f.paid)
    .reduce((sum, f) => sum + parseFloat(f.amount.toString()), 0);

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-muted-foreground">Loading fees...</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
              <DollarSign className="w-8 h-8 text-primary" />
              Fee Management
            </h1>
            <p className="text-muted-foreground">Track and manage student fees</p>
          </div>
          <Button onClick={() => setAddFeeDialogOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Fee
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card className="shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Total Pending</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-warning">₹{totalPending.toFixed(2)}</div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Total Collected</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">₹{totalPaid.toFixed(2)}</div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Pending Count</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">
                {fees.filter(f => !f.paid).length}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Fees List */}
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle>All Fees</CardTitle>
            <CardDescription>View and manage fee records</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {fees.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No fees recorded
                </div>
              ) : (
                fees.map((fee) => (
                  <div
                    key={fee.id}
                    className="border rounded-lg p-4 hover:shadow-md transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="font-semibold">{fee.students.full_name}</h3>
                          <Badge variant="outline">{fee.students.reg_no}</Badge>
                          {fee.paid ? (
                            <Badge className="bg-success">
                              <Check className="w-3 h-3 mr-1" />
                              Paid
                            </Badge>
                          ) : (
                            <Badge className="bg-warning">Pending</Badge>
                          )}
                        </div>
                        <div className="text-sm text-muted-foreground space-y-1">
                          <p>💰 Amount: ₹{parseFloat(fee.amount.toString()).toFixed(2)}</p>
                          <p>📅 Due Date: {format(new Date(fee.due_date), "MMM dd, yyyy")}</p>
                          {fee.description && <p>📝 {fee.description}</p>}
                          {fee.paid && fee.paid_at && (
                            <p className="text-success">
                              ✓ Paid on {format(new Date(fee.paid_at), "MMM dd, yyyy")}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {!fee.paid && (
                          <>
                            <Button
                              onClick={() => handleMarkPaid(fee.id)}
                              variant="outline"
                              className="bg-success/10 hover:bg-success/20"
                            >
                              <Check className="w-4 h-4 mr-2" />
                              Mark Paid
                            </Button>
                            <Button
                              onClick={() => handleEditClick(fee)}
                              variant="outline"
                              size="icon"
                            >
                              <Pencil className="w-4 h-4" />
                            </Button>
                          </>
                        )}
                        <Button
                          onClick={() => handleDeleteClick(fee)}
                          variant="outline"
                          size="icon"
                          className="text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Add Fee Dialog */}
        <Dialog open={addFeeDialogOpen} onOpenChange={setAddFeeDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Fee</DialogTitle>
              <DialogDescription>Assign a fee to a student</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddFee} className="space-y-4">
              <div className="space-y-2">
                <Label>Assign To</Label>
                <Select
                  value={newFee.assign_to_all ? "all" : newFee.student_id}
                  onValueChange={(value) => {
                    if (value === "all") {
                      setNewFee({ ...newFee, assign_to_all: true, student_id: "" });
                    } else {
                      setNewFee({ ...newFee, assign_to_all: false, student_id: value });
                    }
                  }}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select student or everyone" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      <span className="font-semibold">Everyone (All Students)</span>
                    </SelectItem>
                    {students.map((student) => (
                      <SelectItem key={student.id} value={student.id}>
                        {student.full_name} ({student.reg_no})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Amount (₹)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={newFee.amount}
                  onChange={(e) => setNewFee({ ...newFee, amount: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>Due Date</Label>
                <Input
                  type="date"
                  value={newFee.due_date}
                  onChange={(e) => setNewFee({ ...newFee, due_date: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>Description</Label>
                <Input
                  value={newFee.description}
                  onChange={(e) => setNewFee({ ...newFee, description: e.target.value })}
                  placeholder="e.g., Hostel Fee - January 2025"
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAddFeeDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Add Fee</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Edit Fee Dialog */}
        <Dialog open={editFeeDialogOpen} onOpenChange={setEditFeeDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Fee</DialogTitle>
              <DialogDescription>
                Update fee details for {selectedFee?.students.full_name}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleUpdateFee} className="space-y-4">
              <div className="space-y-2">
                <Label>Amount (₹)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={editFee.amount}
                  onChange={(e) => setEditFee({ ...editFee, amount: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>Due Date</Label>
                <Input
                  type="date"
                  value={editFee.due_date}
                  onChange={(e) => setEditFee({ ...editFee, due_date: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>Description</Label>
                <Input
                  value={editFee.description}
                  onChange={(e) => setEditFee({ ...editFee, description: e.target.value })}
                  placeholder="e.g., Hostel Fee - January 2025"
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditFeeDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Update Fee</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete the fee record for{" "}
                <strong>{selectedFee?.students.full_name}</strong> (
                {selectedFee ? `₹${parseFloat(selectedFee.amount.toString()).toFixed(2)}` : ""}).
                This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteFee}
                className="bg-destructive hover:bg-destructive/90"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </Layout>
  );
};

export default Fees;
