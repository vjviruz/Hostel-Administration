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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";
import { Search, Filter, Download } from "lucide-react";
import { useReactToPrint } from "react-to-print";
import { useRef } from "react";
import { FeeReceipt } from "@/components/FeeReceipt";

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
    hostel_id?: string;
    hostels?: {
      name: string;
    };
  };
}

interface Student {
  id: string;
  full_name: string;
  reg_no: string;
  hostel_id?: string;
}

// Hostel category fee amounts
const CATEGORY_FEES = [
  { value: "general", label: "General Hostel", amount: 50000 },
  { value: "deluxe", label: "Deluxe Hostel", amount: 75000 },
  { value: "international", label: "International Hostel", amount: 125000 },
];

const Fees = () => {
  const navigate = useNavigate();
  const [fees, setFees] = useState<Fee[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [addFeeDialogOpen, setAddFeeDialogOpen] = useState(false);
  const [editFeeDialogOpen, setEditFeeDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedFee, setSelectedFee] = useState<Fee | null>(null);
  const [loading, setLoading] = useState(true);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "paid" | "pending">("all");
  const [hostelFilter, setHostelFilter] = useState<string>("all");
  const [hostels, setHostels] = useState<{ id: string; name: string }[]>([]);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [newFee, setNewFee] = useState({
    student_id: "",
    amount: "",
    due_date: "",
    description: "",
    assign_to_all: false,
    assign_category: "", // general, deluxe, international
  });

  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [feeToAction, setFeeToAction] = useState<Fee | null>(null);
  const [actionType, setActionType] = useState<'pay' | 'unpay'>('pay');

  const [editFee, setEditFee] = useState({
    amount: "",
    due_date: "",
    description: "",
  });

  const [receiptData, setReceiptData] = useState<any>(null);
  const receiptRef = useRef<HTMLDivElement>(null);

  const handlePrint = useReactToPrint({
    contentRef: receiptRef,
  });

  const handleDownloadReceipt = (fee: Fee) => {
    setReceiptData({
      id: fee.id,
      amount: fee.amount,
      description: fee.description,
      paid_at: fee.paid_at,
      student: {
        name: fee.students.full_name,
        reg_no: fee.students.reg_no,
        hostel: fee.students.hostels?.name,
        room: "N/A" // Room data is not directly in the fee object join currently, would need extra fetch or just N/A
      }
    });
    // We need a slight delay to allow state to update before printing
    setTimeout(() => {
      handlePrint();
    }, 100);
  };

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
    fetchHostels();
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
          students (
            full_name,
            reg_no,
            hostel_id,
            hostels (name)
          )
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

  const fetchHostels = async () => {
    try {
      const { data, error } = await supabase
        .from("hostels")
        .select("id, name")
        .order("name");

      if (error) throw error;
      setHostels(data || []);
    } catch (error) {
      console.error("Error fetching hostels:", error);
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
        .select("id, full_name, reg_no, hostel_id")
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
      } else if (newFee.assign_category) {
        // Assign fee by hostel category
        // First get students in hostels with matching category
        // @ts-expect-error - Supabase type inference issue
        const hostelResult = await supabase
          .from("hostels")
          .select("id")
          .eq("category", newFee.assign_category);

        const matchingHostels = hostelResult.data as { id: string }[] | null;
        const hostelIds = matchingHostels?.map(h => h.id) || [];
        const categoryStudents = students.filter(s => s.hostel_id && hostelIds.includes(s.hostel_id));

        if (categoryStudents.length === 0) {
          toast.error(`No students found in ${newFee.assign_category} hostels`);
          return;
        }

        const feeRecords = categoryStudents.map(student => ({
          student_id: student.id,
          amount: parseFloat(newFee.amount),
          due_date: newFee.due_date,
          description: newFee.description,
          paid: false,
        }));

        const { error } = await supabase.from("fees").insert(feeRecords);
        if (error) throw error;
        toast.success(`Fee added to ${categoryStudents.length} students in ${newFee.assign_category} hostels`);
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
      setNewFee({ student_id: "", amount: "", due_date: "", description: "", assign_to_all: false, assign_category: "" });
      fetchFees();
    } catch (error: any) {
      toast.error(error.message || "Error adding fee");
    }
  };

  const handleMarkPaid = (fee: Fee) => {
    setFeeToAction(fee);
    setActionType('pay');
    setConfirmDialogOpen(true);
  };

  const handleMarkUnpaid = (fee: Fee) => {
    setFeeToAction(fee);
    setActionType('unpay');
    setConfirmDialogOpen(true);
  };

  const confirmAction = async () => {
    if (!feeToAction) return;

    try {
      if (actionType === 'pay') {
        const { error } = await supabase
          .from("fees")
          .update({ paid: true, paid_at: new Date().toISOString() })
          .eq("id", feeToAction.id);
        if (error) throw error;
        toast.success("Fee marked as paid");
      } else {
        const { error } = await supabase
          .from("fees")
          .update({ paid: false, paid_at: null })
          .eq("id", feeToAction.id);
        if (error) throw error;
        toast.success("Payment undone - fee is now pending");
      }
      fetchFees();
    } catch (error: any) {
      toast.error(error.message || "Error updating fee");
    } finally {
      setConfirmDialogOpen(false);
      setFeeToAction(null);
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

  // Filter Logic
  const filteredFees = fees.filter(fee => {
    const matchesSearch =
      fee.students.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      fee.students.reg_no.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "paid" && fee.paid) ||
      (statusFilter === "pending" && !fee.paid);

    const matchesHostel =
      hostelFilter === "all" ||
      fee.students.hostel_id === hostelFilter;

    return matchesSearch && matchesStatus && matchesHostel;
  });

  // Pagination Logic
  const totalPages = Math.ceil(filteredFees.length / itemsPerPage);
  const currentFees = filteredFees.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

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
        {/* Filters and Search */}
        <Card className="mb-6 shadow-sm">
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                <Input
                  placeholder="Search student name or reg no..."
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                  className="pl-10"
                />
              </div>
              <div className="w-full md:w-48">
                <Select value={statusFilter} onValueChange={(v: any) => { setStatusFilter(v); setCurrentPage(1); }}>
                  <SelectTrigger>
                    <Filter className="w-4 h-4 mr-2" />
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="w-full md:w-64">
                <Select value={hostelFilter} onValueChange={(v) => { setHostelFilter(v); setCurrentPage(1); }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Filter by Hostel" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Hostels</SelectItem>
                    {hostels.map((h) => (
                      <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Fees Table */}
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle>All Fees</CardTitle>
            <CardDescription>
              Showing {filteredFees.length} records
            </CardDescription>
          </CardHeader>
          <CardContent>
            {filteredFees.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                No fee records found matching your filters
              </div>
            ) : (
              <>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Hostel</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Due Date</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {currentFees.map((fee) => (
                        <TableRow key={fee.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{fee.students.full_name}</p>
                              <p className="text-xs text-muted-foreground">{fee.students.reg_no}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            {fee.students.hostels?.name || "-"}
                          </TableCell>
                          <TableCell>
                            ₹{parseFloat(fee.amount.toString()).toFixed(2)}
                            {fee.description && (
                              <p className="text-xs text-muted-foreground truncate max-w-[150px]">{fee.description}</p>
                            )}
                          </TableCell>
                          <TableCell>
                            {format(new Date(fee.due_date), "MMM dd, yyyy")}
                          </TableCell>
                          <TableCell>
                            {fee.paid ? (
                              <Badge className="bg-success hover:bg-success/90">
                                <Check className="w-3 h-3 mr-1" /> Paid
                              </Badge>
                            ) : (
                              <Badge className="bg-warning hover:bg-warning/90 text-warning-foreground">Pending</Badge>
                            )}
                            {fee.paid && fee.paid_at && (
                              <p className="text-xs text-muted-foreground mt-1">
                                {format(new Date(fee.paid_at), "dd/MM/yy")}
                              </p>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {!fee.paid ? (
                                <>
                                  <Button
                                    onClick={() => handleMarkPaid(fee)}
                                    variant="ghost"
                                    size="sm"
                                    className="text-success hover:text-success hover:bg-success/10 h-8 w-8 p-0"
                                    title="Mark Paid"
                                  >
                                    <Check className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    onClick={() => handleEditClick(fee)}
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 w-8 p-0"
                                    title="Edit"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </Button>
                                </>
                              ) : (
                                <Button
                                  onClick={() => handleMarkUnpaid(fee)}
                                  variant="ghost"
                                  size="sm"
                                  className="text-orange-600 hover:text-orange-700 hover:bg-orange-50 h-8 px-2"
                                >
                                  Undo
                                </Button>
                              )}
                              <Button
                                onClick={() => handleDeleteClick(fee)}
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive hover:bg-destructive/10 h-8 w-8 p-0"
                                title="Delete"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                              {fee.paid && (
                                <Button
                                  onClick={() => handleDownloadReceipt(fee)}
                                  variant="ghost"
                                  size="sm"
                                  className="text-primary hover:text-primary hover:bg-primary/10 h-8 w-8 p-0"
                                  title="Download Receipt"
                                >
                                  <Download className="w-4 h-4" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="mt-4">
                    <Pagination>
                      <PaginationContent>
                        <PaginationItem>
                          <PaginationPrevious
                            onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
                            className={currentPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                          />
                        </PaginationItem>

                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                          <PaginationItem key={page}>
                            <PaginationLink
                              isActive={page === currentPage}
                              onClick={() => handlePageChange(page)}
                              className="cursor-pointer"
                            >
                              {page}
                            </PaginationLink>
                          </PaginationItem>
                        ))}

                        <PaginationItem>
                          <PaginationNext
                            onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
                            className={currentPage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                          />
                        </PaginationItem>
                      </PaginationContent>
                    </Pagination>
                  </div>
                )}
              </>
            )}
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
                  value={newFee.assign_to_all ? "all" : (newFee.assign_category ? `category-${newFee.assign_category}` : newFee.student_id)}
                  onValueChange={(value) => {
                    if (value === "all") {
                      setNewFee({ ...newFee, assign_to_all: true, assign_category: "", student_id: "" });
                    } else if (value.startsWith("category-")) {
                      const category = value.replace("category-", "");
                      const categoryFee = CATEGORY_FEES.find(c => c.value === category);
                      setNewFee({
                        ...newFee,
                        assign_to_all: false,
                        assign_category: category,
                        student_id: "",
                        amount: categoryFee?.amount.toString() || "",
                        description: `${categoryFee?.label} Fee`
                      });
                    } else {
                      setNewFee({ ...newFee, assign_to_all: false, assign_category: "", student_id: value });
                    }
                  }}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select student, category, or everyone" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      <span className="font-semibold">Everyone (All Students)</span>
                    </SelectItem>
                    <SelectItem value="__cat_separator__" disabled className="text-xs text-muted-foreground">
                      ── By Hostel Category ──
                    </SelectItem>
                    {CATEGORY_FEES.map((cat) => (
                      <SelectItem key={cat.value} value={`category-${cat.value}`}>
                        <span className="font-medium">{cat.label}</span>
                      </SelectItem>
                    ))}
                    <SelectItem value="__student_separator__" disabled className="text-xs text-muted-foreground">
                      ── Individual Students ──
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

        {/* Hidden Receipt Component for Printing */}
        <div className="hidden">
          {receiptData && (
            <FeeReceipt
              ref={receiptRef}
              feeData={receiptData}
            />
          )}
        </div>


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

        {/* Payment Confirmation Dialog */}
        <AlertDialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {actionType === 'pay' ? "Confirm Payment" : "Undo Payment"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {actionType === 'pay' ? (
                  <>
                    Are you sure you want to mark this fee as <strong>PAID</strong>?
                    <br /><br />
                    Student: <strong>{feeToAction?.students.full_name}</strong> ({feeToAction?.students.reg_no})
                    <br />
                    Amount: <strong>₹{feeToAction?.amount}</strong>
                    <br />
                    Description: {feeToAction?.description}
                  </>
                ) : (
                  <>
                    Are you sure you want to <strong>UNDO</strong> this payment?
                    <br />
                    The status will be reverted to <strong>PENDING</strong>.
                    <br /><br />
                    Student: <strong>{feeToAction?.students.full_name}</strong>
                    <br />
                    Amount: <strong>₹{feeToAction?.amount}</strong>
                  </>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setConfirmDialogOpen(false)}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmAction}
                className={actionType === 'pay' ? "bg-success hover:bg-success/90" : "bg-orange-500 hover:bg-orange-600"}
              >
                {actionType === 'pay' ? "Confirm Payment" : "Undo Payment"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </Layout>
  );
};

export default Fees;
