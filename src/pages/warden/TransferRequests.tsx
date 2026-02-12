import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ArrowRightLeft, Check, X, Building2, IndianRupee, Home } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { format } from "date-fns";

// Types (mirrored from Admin TransferRequests)
interface TransferRequest {
    id: string;
    student_id: string;
    current_hostel_id: string | null;
    current_room_id: string | null;
    current_category: string | null;
    current_fee_amount: number | null;
    requested_hostel_id: string | null;
    requested_category: string;
    requested_fee_amount: number;
    reason: string;
    status: string; // 'pending', 'approved', 'rejected'
    warden_status: string; // 'pending', 'approved', 'rejected'
    is_upgrade: boolean;
    fee_difference: number | null;
    created_at: string;
    student?: {
        full_name: string;
        reg_no: string;
        email: string;
    };
    current_hostel?: { name: string } | null;
    current_room?: { room_number: string } | null;
    requested_hostel?: { name: string } | null;
}

const HOSTEL_CATEGORIES = [
    { value: "general", label: "General", fee: 50000 },
    { value: "deluxe", label: "Deluxe", fee: 75000 },
    { value: "international", label: "International", fee: 100000 },
];

const WardenTransferRequests = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [requests, setRequests] = useState<TransferRequest[]>([]);
    const [statusFilter, setStatusFilter] = useState<string>("pending");
    const [selectedRequest, setSelectedRequest] = useState<TransferRequest | null>(null);
    const [approveDialogOpen, setApproveDialogOpen] = useState(false);
    const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
    const [wardenNotes, setWardenNotes] = useState<string>("");
    const [processing, setProcessing] = useState(false);
    const [wardenHostelId, setWardenHostelId] = useState<string | null>(null);

    useEffect(() => {
        checkAuth();
    }, []);

    useEffect(() => {
        if (!loading && wardenHostelId) {
            fetchRequests();
        }
    }, [statusFilter, wardenHostelId]);

    const checkAuth = async () => {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
            navigate("/auth");
            return;
        }

        // Verify warden role and get assigned hostel
        const { data: wardenData } = await (supabase as any)
            .from("profiles")
            .select("hostel_id")
            .eq("id", session.user.id)
            .single();

        if (!wardenData?.hostel_id) {
            toast.error("Warden profile not found or no hostel assigned.");
            navigate("/dashboard");
            return;
        }

        setWardenHostelId(wardenData.hostel_id);
        setLoading(false);
    };

    const fetchRequests = async () => {
        if (!wardenHostelId) return;

        setLoading(true);
        try {
            let query = (supabase as any)
                .from("hostel_transfer_requests")
                .select(`
          *,
          student:students(full_name, reg_no, email),
          current_hostel:hostels!hostel_transfer_requests_current_hostel_id_fkey(name),
          current_room:rooms!hostel_transfer_requests_current_room_id_fkey(room_number),
          requested_hostel:hostels!hostel_transfer_requests_requested_hostel_id_fkey(name)
        `)
                .eq("current_hostel_id", wardenHostelId) // Only requests FROM this hostel
                .order("created_at", { ascending: false });

            // Filter by warden_status
            if (statusFilter !== "all") {
                query = query.eq("warden_status", statusFilter);
            }

            const { data, error } = await query;
            if (error) throw error;
            setRequests((data || []) as TransferRequest[]);
        } catch (error: any) {
            toast.error("Error fetching transfer requests");
        } finally {
            setLoading(false);
        }
    };

    const handleApprove = async () => {
        if (!selectedRequest) return;

        setProcessing(true);
        try {
            const { data: { session } } = await supabase.auth.getSession();

            // Update warden_status to 'approved'
            const { error } = await (supabase as any)
                .from("hostel_transfer_requests")
                .update({
                    warden_status: "approved",
                    warden_id: session?.user.id,
                    warden_notes: wardenNotes,
                    warden_reviewed_at: new Date().toISOString(),
                    // status remains 'pending' for Admin to pick up
                })
                .eq("id", selectedRequest.id);

            if (error) throw error;

            toast.success("Request approved and forwarded to Admin.");
            setApproveDialogOpen(false);
            fetchRequests();
        } catch (error: any) {
            toast.error(error.message || "Error approving request");
        } finally {
            setProcessing(false);
        }
    };

    const handleReject = async () => {
        if (!selectedRequest) return;
        if (!wardenNotes.trim()) {
            toast.error("Please provide a reason.");
            return;
        }

        setProcessing(true);
        try {
            const { data: { session } } = await supabase.auth.getSession();

            // Update warden_status to 'rejected' AND overall status to 'rejected'
            const { error } = await (supabase as any)
                .from("hostel_transfer_requests")
                .update({
                    warden_status: "rejected",
                    status: "rejected", // Final rejection
                    warden_id: session?.user.id,
                    warden_notes: wardenNotes,
                    warden_reviewed_at: new Date().toISOString(),
                })
                .eq("id", selectedRequest.id);

            if (error) throw error;

            toast.success("Request rejected.");
            setRejectDialogOpen(false);
            fetchRequests();
        } catch (error: any) {
            toast.error(error.message || "Error rejecting request");
        } finally {
            setProcessing(false);
        }
    };

    const getCategoryLabel = (value: string | null) => {
        if (!value) return "N/A";
        return HOSTEL_CATEGORIES.find(c => c.value === value)?.label || value;
    };

    if (loading) {
        return (
            <Layout>
                <div className="flex items-center justify-center min-h-[60vh]">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                </div>
            </Layout>
        );
    }

    return (
        <Layout>
            <div className="container mx-auto px-4 py-8">
                <div className="flex items-center justify-between mb-8">
                    <div>
                        <h1 className="text-3xl font-bold flex items-center gap-2">
                            <ArrowRightLeft className="w-8 h-8 text-primary" />
                            Transfer Requests (Warden)
                        </h1>
                        <p className="text-muted-foreground mt-1">Review transfer requests from your hostel students</p>
                    </div>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger className="w-40">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="pending">Pending</SelectItem>
                            <SelectItem value="approved">Approved</SelectItem>
                            <SelectItem value="rejected">Rejected</SelectItem>
                            <SelectItem value="all">All</SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                {requests.length === 0 ? (
                    <div className="text-center py-12 bg-muted/30 rounded-lg">
                        <p className="text-muted-foreground">No requests found matching the filter.</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {requests.map((request) => (
                            <Card key={request.id} className="shadow-card">
                                <CardContent className="pt-6">
                                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                        <div className="flex-1">
                                            <div className="flex items-center gap-3 mb-2">
                                                <h3 className="font-semibold text-lg">{request.student?.full_name}</h3>
                                                <Badge variant={request.warden_status === 'pending' ? 'secondary' : request.warden_status === 'approved' ? 'default' : 'destructive'}>
                                                    Warden: {request.warden_status}
                                                </Badge>
                                                {request.status !== 'pending' && (
                                                    <Badge variant="outline">Admin: {request.status}</Badge>
                                                )}
                                            </div>
                                            <p className="text-sm text-muted-foreground">{request.student?.reg_no}</p>

                                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
                                                <div>
                                                    <p className="text-xs text-muted-foreground">Current Room</p>
                                                    <p className="font-medium">{request.current_room?.room_number || 'N/A'}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-muted-foreground">Target Hostel</p>
                                                    <p className="font-medium">{request.requested_hostel?.name || 'Same'}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-muted-foreground">Move</p>
                                                    <p className={request.is_upgrade ? "text-red-500 font-medium" : "text-green-500 font-medium"}>
                                                        {request.is_upgrade ? "Upgrade" : "Downgrade"}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-muted-foreground">Submitted</p>
                                                    <p>{format(new Date(request.created_at), "MMM dd, yyyy")}</p>
                                                </div>
                                            </div>
                                            <div className="mt-2 text-sm bg-muted p-2 rounded">
                                                <span className="font-semibold">Reason: </span> {request.reason}
                                            </div>
                                        </div>

                                        {request.warden_status === 'pending' && (
                                            <div className="flex gap-2">
                                                <Button size="sm" onClick={() => { setSelectedRequest(request); setApproveDialogOpen(true); }} className="bg-green-600 hover:bg-green-700">
                                                    <Check className="w-4 h-4 mr-1" /> Approve
                                                </Button>
                                                <Button size="sm" variant="destructive" onClick={() => { setSelectedRequest(request); setRejectDialogOpen(true); }}>
                                                    <X className="w-4 h-4 mr-1" /> Reject
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}

                {/* Approve Dialog */}
                <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Approve Transfer Request</DialogTitle>
                            <DialogDescription>
                                Approve this request to forward it to the Admin for final room assignment.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <Label>Notes (Optional)</Label>
                                <Textarea
                                    value={wardenNotes}
                                    onChange={(e) => setWardenNotes(e.target.value)}
                                    placeholder="Add any comments..."
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button variant="outline" onClick={() => setApproveDialogOpen(false)}>Cancel</Button>
                            <Button onClick={handleApprove} disabled={processing}>
                                {processing ? "Processing..." : "Confirm Approval"}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {/* Reject Dialog */}
                <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Reject Transfer Request</DialogTitle>
                            <DialogDescription>
                                This will permanently reject the student's request.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <Label>Reason for Rejection *</Label>
                                <Textarea
                                    value={wardenNotes}
                                    onChange={(e) => setWardenNotes(e.target.value)}
                                    placeholder="Why are you rejecting this request?"
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>Cancel</Button>
                            <Button variant="destructive" onClick={handleReject} disabled={processing || !wardenNotes.trim()}>
                                {processing ? "Processing..." : "Confirm Rejection"}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </Layout>
    );
};

export default WardenTransferRequests;
