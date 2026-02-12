import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Building2, ArrowRightLeft, Home, IndianRupee } from "lucide-react";

interface StudentData {
    id: string;
    full_name: string;
    hostel_id: string | null;
    room_id: string | null;
    hostel_category: string | null;
    fee_amount: number | null;
    hostel?: { id: string; name: string } | null;
    room?: { id: string; room_number: string } | null;
}

interface TransferRequest {
    id: string;
    current_category: string | null;
    requested_category: string;
    reason: string;
    status: string;
    fee_difference: number | null;
    admin_notes: string | null;
    created_at: string;
    reviewed_at: string | null;
    warden_status: string; // 'pending', 'approved', 'rejected'
    warden_notes: string | null;
}

interface Hostel {
    id: string;
    name: string;
}

const HOSTEL_CATEGORIES = [
    { value: "general", label: "General", fee: 45000 },
    { value: "delux", label: "Deluxe", fee: 75000 },
    { value: "international", label: "International", fee: 125000 },
];

const getFeeAmount = (category: string): number => {
    const cat = HOSTEL_CATEGORIES.find(c => c.value === category);
    return cat?.fee || 45000;
};

const HostelTransfer = () => {
    const navigate = useNavigate();
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [studentData, setStudentData] = useState<StudentData | null>(null);
    const [requests, setRequests] = useState<TransferRequest[]>([]);
    const [hostels, setHostels] = useState<Hostel[]>([]);
    const [formData, setFormData] = useState({
        requested_hostel_id: "",
        requested_category: "",
        reason: "",
    });

    useEffect(() => {
        checkAuthAndFetch();
    }, []);

    const checkAuthAndFetch = async () => {
        setLoading(true);
        try {
            const { data: { session } } = await supabase.auth.getSession();

            if (!session) {
                navigate("/auth");
                return;
            }

            // Fetch student data with hostel and room info
            const { data: student, error: studentError } = await supabase
                .from("students")
                .select(`
          id,
          full_name,
          hostel_id,
          room_id,
          hostel_category,
          fee_amount,
          hostel:hostels(id, name),
          room:rooms(id, room_number)
        `)
                .eq("user_id", session.user.id)
                .single();

            if (studentError || !student) {
                toast({
                    title: "Error",
                    description: "Student profile not found. Please contact admin.",
                    variant: "destructive",
                });
                navigate("/dashboard");
                return;
            }

            setStudentData(student as unknown as StudentData);

            // Fetch transfer request history
            const { data: transferRequests } = await (supabase as any)
                .from("hostel_transfer_requests")
                .select("*")
                .eq("student_id", student.id)
                .order("created_at", { ascending: false });

            setRequests(transferRequests || []);

            // Fetch hostels for selection
            const { data: hostelList } = await supabase
                .from("hostels")
                .select("id, name")
                .order("name");

            setHostels(hostelList || []);

        } catch (error) {
            console.error("Error fetching data:", error);
        } finally {
            setLoading(false);
        }
    };

    const hasPendingRequest = requests.some(r => r.status === "pending");

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!studentData) return;

        if (!formData.requested_category) {
            toast({
                title: "Error",
                description: "Please select a new hostel category",
                variant: "destructive",
            });
            return;
        }

        if (formData.requested_category === studentData.hostel_category) {
            toast({
                title: "Error",
                description: "Please select a different category than your current one",
                variant: "destructive",
            });
            return;
        }

        if (!formData.reason.trim()) {
            toast({
                title: "Error",
                description: "Please provide a reason for the transfer",
                variant: "destructive",
            });
            return;
        }

        setSubmitting(true);

        try {
            const currentFee = getFeeAmount(studentData.hostel_category || "general");
            const requestedFee = getFeeAmount(formData.requested_category);
            const isUpgrade = requestedFee > currentFee;
            const feeDiff = requestedFee - currentFee;

            const { error } = await (supabase as any).from("hostel_transfer_requests").insert({
                student_id: studentData.id,
                current_hostel_id: studentData.hostel_id,
                current_room_id: studentData.room_id,
                current_category: studentData.hostel_category,
                current_fee_amount: studentData.fee_amount || currentFee,
                requested_hostel_id: formData.requested_hostel_id || studentData.hostel_id,
                requested_category: formData.requested_category,
                requested_fee_amount: requestedFee,
                reason: formData.reason.trim(),
                is_upgrade: isUpgrade,
                fee_difference: feeDiff,
                status: "pending",
                warden_status: "pending"
            });

            if (error) throw error;

            toast({
                title: "Request Submitted",
                description: "Your hostel transfer request has been submitted for review.",
            });

            setFormData({ requested_hostel_id: "", requested_category: "", reason: "" });
            checkAuthAndFetch();

        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to submit request",
                variant: "destructive",
            });
        } finally {
            setSubmitting(false);
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case "approved":
                return "bg-green-600";
            case "rejected":
                return "bg-destructive";
            default:
                return "bg-yellow-600";
        }
    };

    const getCategoryLabel = (value: string | null) => {
        if (!value) return "Not Assigned";
        return HOSTEL_CATEGORIES.find(c => c.value === value)?.label || value;
    };

    if (loading) {
        return (
            <Layout>
                <div className="flex items-center justify-center min-h-[60vh]">
                    <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
                        <p className="mt-4 text-muted-foreground">Loading...</p>
                    </div>
                </div>
            </Layout>
        );
    }

    return (
        <Layout>
            <div className="container mx-auto px-4 py-8">
                <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
                    <ArrowRightLeft className="w-8 h-8 text-primary" />
                    Hostel Transfer Request
                </h1>
                <p className="text-muted-foreground mb-8">
                    Request a change in your hostel category or type
                </p>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Current Assignment Card */}
                    <Card className="shadow-card">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Building2 className="w-5 h-5" />
                                Current Assignment
                            </CardTitle>
                            <CardDescription>Your current hostel and room details</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <p className="text-sm text-muted-foreground">Hostel</p>
                                    <p className="font-semibold">{studentData?.hostel?.name || "Not Assigned"}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-muted-foreground">Room</p>
                                    <p className="font-semibold flex items-center gap-1">
                                        <Home className="w-4 h-4" />
                                        {studentData?.room?.room_number || "Not Assigned"}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-sm text-muted-foreground">Category</p>
                                    <Badge variant="secondary" className="mt-1">
                                        {getCategoryLabel(studentData?.hostel_category || null)}
                                    </Badge>
                                </div>
                                <div>
                                    <p className="text-sm text-muted-foreground">Current Fee</p>
                                    <p className="font-semibold flex items-center gap-1 text-primary">
                                        <IndianRupee className="w-4 h-4" />
                                        {(studentData?.fee_amount || getFeeAmount(studentData?.hostel_category || "general")).toLocaleString('en-IN')}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Request Form Card */}
                    <Card className="shadow-card">
                        <CardHeader>
                            <CardTitle>Request Transfer</CardTitle>
                            <CardDescription>
                                {hasPendingRequest
                                    ? "You have a pending request. Please wait for admin review."
                                    : "Submit a new transfer request"}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {hasPendingRequest ? (
                                <div className="text-center py-8">
                                    <Badge className="bg-yellow-600 mb-2">Pending Request</Badge>
                                    <p className="text-muted-foreground">
                                        Your previous request is still under review. You cannot submit a new request until it's processed.
                                    </p>
                                </div>
                            ) : !studentData?.room_id ? (
                                <div className="text-center py-8">
                                    <p className="text-muted-foreground">
                                        You must be assigned to a room before requesting a transfer.
                                    </p>
                                </div>
                            ) : (
                                <form onSubmit={handleSubmit} className="space-y-4">
                                    <div className="space-y-2">
                                        <Label>New Hostel (Optional)</Label>
                                        <Select
                                            value={formData.requested_hostel_id}
                                            onValueChange={(value) => setFormData({ ...formData, requested_hostel_id: value })}
                                        >
                                            <SelectTrigger>
                                                <SelectValue placeholder="Keep current hostel" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {hostels.map((hostel) => (
                                                    <SelectItem key={hostel.id} value={hostel.id}>
                                                        {hostel.name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-2">
                                        <Label>New Category *</Label>
                                        <Select
                                            value={formData.requested_category}
                                            onValueChange={(value) => setFormData({ ...formData, requested_category: value })}
                                        >
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select new category" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {HOSTEL_CATEGORIES.map((cat) => (
                                                    <SelectItem key={cat.value} value={cat.value}>
                                                        {cat.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    {formData.requested_category && formData.requested_category !== studentData?.hostel_category && (
                                        <div className="p-3 rounded-lg bg-muted">
                                            <p className="text-sm font-medium">
                                                {getFeeAmount(formData.requested_category) > getFeeAmount(studentData?.hostel_category || "general")
                                                    ? "⬆️ Upgrade"
                                                    : "⬇️ Downgrade"}
                                            </p>
                                            <p className="text-sm text-muted-foreground">
                                                Fee change: ₹{getFeeAmount(studentData?.hostel_category || "general").toLocaleString('en-IN')} →
                                                ₹{getFeeAmount(formData.requested_category).toLocaleString('en-IN')}
                                            </p>
                                        </div>
                                    )}

                                    <div className="space-y-2">
                                        <Label>Reason for Transfer *</Label>
                                        <Textarea
                                            value={formData.reason}
                                            onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                                            placeholder="Explain why you want to transfer..."
                                            rows={4}
                                        />
                                    </div>

                                    <Button type="submit" disabled={submitting} className="w-full">
                                        {submitting ? "Submitting..." : "Submit Request"}
                                    </Button>
                                </form>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Request History */}
                <Card className="mt-6 shadow-card">
                    <CardHeader>
                        <CardTitle>Request History</CardTitle>
                        <CardDescription>Your previous transfer requests</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {requests.length === 0 ? (
                            <p className="text-muted-foreground text-center py-8">
                                No transfer requests yet
                            </p>
                        ) : (
                            <div className="space-y-4">
                                {requests.map((request) => (
                                    <div key={request.id} className="border rounded-lg p-4 space-y-2">
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <p className="font-semibold">
                                                    {getCategoryLabel(request.current_category)} → {getCategoryLabel(request.requested_category)}
                                                </p>
                                                <p className="text-sm text-muted-foreground">
                                                    Fee difference: ₹{Math.abs(request.fee_difference || 0).toLocaleString('en-IN')}
                                                    {(request.fee_difference || 0) > 0 ? " (to pay)" : (request.fee_difference || 0) < 0 ? " (refund)" : ""}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex gap-2">
                                            {request.warden_status === "pending" && (
                                                <Badge variant="secondary" className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100">
                                                    Warden Review
                                                </Badge>
                                            )}
                                            {request.warden_status === "approved" && request.status === "pending" && (
                                                <Badge variant="secondary" className="bg-blue-100 text-blue-800 hover:bg-blue-100">
                                                    Warden Approved - Admin Review
                                                </Badge>
                                            )}
                                            {request.status === "approved" && (
                                                <Badge className="bg-green-600">Approved</Badge>
                                            )}
                                            {(request.status === "rejected" || request.warden_status === "rejected") && (
                                                <Badge className="bg-destructive">Rejected</Badge>
                                            )}
                                        </div>
                                        <p className="text-sm">{request.reason}</p>
                                        {request.admin_notes && (
                                            <p className="text-sm text-muted-foreground border-t pt-2 mt-2">
                                                Admin notes: {request.admin_notes}
                                            </p>
                                        )}
                                        <p className="text-xs text-muted-foreground">
                                            Submitted: {format(new Date(request.created_at), "MMM dd, yyyy HH:mm")}
                                            {request.reviewed_at && ` • Reviewed: ${format(new Date(request.reviewed_at), "MMM dd, yyyy HH:mm")}`}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </Layout>
    );
};

export default HostelTransfer;
