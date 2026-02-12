import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ArrowRightLeft, Check, X, Building2, IndianRupee, Home } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { format } from "date-fns";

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
    status: string;
    is_upgrade: boolean;
    fee_difference: number | null;
    refund_amount: number | null;
    admin_notes: string | null;
    created_at: string;
    student?: {
        id: string;
        full_name: string;
        reg_no: string;
        email: string;
        fee_paid: boolean;
    };
    current_hostel?: { name: string } | null;
    current_room?: { room_number: string } | null;
    requested_hostel?: { name: string } | null;
}

interface Room {
    id: string;
    room_number: string;
    floor: number;
    capacity: number;
    occupied_count: number;
    status: string;
    hostel_id: string;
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

const TransferRequests = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [requests, setRequests] = useState<TransferRequest[]>([]);
    const [statusFilter, setStatusFilter] = useState<string>("pending");
    const [selectedRequest, setSelectedRequest] = useState<TransferRequest | null>(null);
    const [approveDialogOpen, setApproveDialogOpen] = useState(false);
    const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
    const [availableRooms, setAvailableRooms] = useState<Room[]>([]);
    const [selectedRoomId, setSelectedRoomId] = useState<string>("");
    const [adminNotes, setAdminNotes] = useState<string>("");
    const [refundAmount, setRefundAmount] = useState<string>("");
    const [processing, setProcessing] = useState(false);

    useEffect(() => {
        checkAuth();
    }, []);

    useEffect(() => {
        if (!loading) {
            fetchRequests();
        }
    }, [statusFilter]);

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

        const isAdmin = roles?.some((r) => r.role === "admin");
        if (!isAdmin) {
            navigate("/dashboard");
            return;
        }

        fetchRequests();
    };

    const fetchRequests = async () => {
        setLoading(true);
        try {
            let query = (supabase as any)
                .from("hostel_transfer_requests")
                .select(`
          *,
          student:students(id, full_name, reg_no, email),
          current_hostel:hostels!hostel_transfer_requests_current_hostel_id_fkey(name),
          current_room:rooms!hostel_transfer_requests_current_room_id_fkey(room_number),
          requested_hostel:hostels!hostel_transfer_requests_requested_hostel_id_fkey(name)
        `)
                .eq("warden_status", "approved") // Only show requests approved by warden
                .order("created_at", { ascending: false });

            if (statusFilter !== "all") {
                query = query.eq("status", statusFilter);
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

    const openApproveDialog = async (request: TransferRequest) => {
        setSelectedRequest(request);
        setAdminNotes("");
        setRefundAmount("");
        setSelectedRoomId("");

        // Fetch available rooms in the target hostel
        const hostelId = request.requested_hostel_id || request.current_hostel_id;
        if (hostelId) {
            const { data: rooms } = await supabase
                .from("rooms")
                .select("*")
                .eq("hostel_id", hostelId)
                .lt("occupied_count", supabase.rpc ? 999 : 999) // Will filter in JS
                .order("room_number");

            // Filter rooms that have space
            const available = (rooms || []).filter(r => r.occupied_count < r.capacity);
            setAvailableRooms(available);
        }

        setApproveDialogOpen(true);
    };

    const openRejectDialog = (request: TransferRequest) => {
        setSelectedRequest(request);
        setAdminNotes("");
        setRejectDialogOpen(true);
    };

    const handleApprove = async () => {
        if (!selectedRequest) return;

        if (!selectedRoomId) {
            toast.error("Please select a room for the student");
            return;
        }

        setProcessing(true);

        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) throw new Error("Not authenticated");

            // 1. Decrement old room occupancy if student had a room
            if (selectedRequest.current_room_id) {
                const { data: oldRoom } = await supabase
                    .from("rooms")
                    .select("occupied_count")
                    .eq("id", selectedRequest.current_room_id)
                    .single();

                if (oldRoom) {
                    await supabase
                        .from("rooms")
                        .update({ occupied_count: Math.max(0, (oldRoom.occupied_count || 1) - 1) })
                        .eq("id", selectedRequest.current_room_id);
                }
            }

            // 2. Increment new room occupancy
            const { data: newRoom } = await supabase
                .from("rooms")
                .select("occupied_count, hostel_id, room_number, floor")
                .eq("id", selectedRoomId)
                .single();

            if (newRoom) {
                await supabase
                    .from("rooms")
                    .update({ occupied_count: (newRoom.occupied_count || 0) + 1 })
                    .eq("id", selectedRoomId);
            }

            // 3. Update student record: unassign old room, assign new room and update category
            const { error: studentError } = await supabase
                .from("students")
                .update({
                    room_id: selectedRoomId,
                    hostel_id: newRoom?.hostel_id || selectedRequest.requested_hostel_id || selectedRequest.current_hostel_id,
                    hostel_category: selectedRequest.requested_category,
                    fee_amount: selectedRequest.requested_fee_amount,
                    updated_at: new Date().toISOString(),
                })
                .eq("id", selectedRequest.student_id);

            if (studentError) throw studentError;

            // 4. Update the transfer request
            const { error: requestError } = await (supabase as any)
                .from("hostel_transfer_requests")
                .update({
                    status: "approved",
                    reviewed_by: session.user.id,
                    reviewed_at: new Date().toISOString(),
                    admin_notes: adminNotes || null,
                    assigned_room_id: selectedRoomId,
                    refund_amount: selectedRequest.is_upgrade ? null : parseFloat(refundAmount) || null,
                    updated_at: new Date().toISOString(),
                })
                .eq("id", selectedRequest.id);

            if (requestError) throw requestError;

            // Send notification email
            try {
                if (selectedRequest.student?.email && newRoom) {
                    const { error: emailError } = await supabase.functions.invoke("send-hostel-notification", {
                        body: {
                            type: "transfer",
                            to: selectedRequest.student.email,
                            studentName: selectedRequest.student.full_name,
                            hostelName: selectedRequest.requested_hostel?.name || selectedRequest.current_hostel?.name || "Hostel",
                            roomNumber: newRoom.room_number || selectedRoomId, // Room number might need fetching if not in state
                            floor: newRoom.floor || "N/A"
                        }
                    });
                    if (emailError) console.error("Email notification failed:", emailError);
                }
            } catch (mailErr) {
                console.error("Failed to trigger email notification:", mailErr);
                // Don't fail the whole operation just because email failed
            }

            toast.success("Transfer request approved successfully!");
            setApproveDialogOpen(false);
            setSelectedRequest(null);
            fetchRequests();

        } catch (error: any) {
            toast.error(error.message || "Error approving request");
        } finally {
            setProcessing(false);
        }
    };

    const handleReject = async () => {
        if (!selectedRequest) return;

        if (!adminNotes.trim()) {
            toast.error("Please provide a reason for rejection");
            return;
        }

        setProcessing(true);

        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) throw new Error("Not authenticated");

            const { error } = await (supabase as any)
                .from("hostel_transfer_requests")
                .update({
                    status: "rejected",
                    reviewed_by: session.user.id,
                    reviewed_at: new Date().toISOString(),
                    admin_notes: adminNotes,
                    updated_at: new Date().toISOString(),
                })
                .eq("id", selectedRequest.id);

            if (error) throw error;

            toast.success("Transfer request rejected");
            setRejectDialogOpen(false);
            setSelectedRequest(null);
            fetchRequests();

        } catch (error: any) {
            toast.error(error.message || "Error rejecting request");
        } finally {
            setProcessing(false);
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case "approved": return "bg-green-600";
            case "rejected": return "bg-destructive";
            default: return "bg-yellow-600";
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
                    <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
                        <p className="mt-4 text-muted-foreground">Loading transfer requests...</p>
                    </div>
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
                            Transfer Requests
                        </h1>
                        <p className="text-muted-foreground mt-1">
                            Manage student hostel transfer requests
                        </p>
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

                {/* Stats */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Pending</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-yellow-600">
                                {requests.filter(r => r.status === "pending").length}
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Approved</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-green-600">
                                {requests.filter(r => r.status === "approved").length}
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Rejected</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-destructive">
                                {requests.filter(r => r.status === "rejected").length}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Requests List */}
                {requests.length === 0 ? (
                    <Card>
                        <CardContent className="py-12 text-center">
                            <ArrowRightLeft className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                            <h3 className="text-lg font-semibold mb-2">No Transfer Requests</h3>
                            <p className="text-muted-foreground">
                                {statusFilter === "pending"
                                    ? "No pending transfer requests to review"
                                    : `No ${statusFilter} transfer requests found`}
                            </p>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-4">
                        {requests.map((request) => (
                            <Card key={request.id} className="shadow-card hover:shadow-glow transition-all">
                                <CardContent className="pt-6">
                                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                        <div className="flex-1">
                                            <div className="flex items-center gap-3 mb-2">
                                                <h3 className="font-semibold text-lg">{request.student?.full_name}</h3>
                                                <Badge className={getStatusColor(request.status)}>{request.status}</Badge>
                                                <Badge variant="outline" className="text-blue-600 border-blue-600">Warden Approved</Badge>
                                                {request.is_upgrade ? (
                                                    <Badge variant="outline" className="text-green-600 border-green-600">⬆️ Upgrade</Badge>
                                                ) : (
                                                    <Badge variant="outline" className="text-orange-600 border-orange-600">⬇️ Downgrade</Badge>
                                                )}
                                            </div>
                                            <p className="text-sm text-muted-foreground">{request.student?.reg_no} • {request.student?.email}</p>

                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                                                <div>
                                                    <p className="text-xs text-muted-foreground">Current</p>
                                                    <p className="font-medium">{getCategoryLabel(request.current_category)}</p>
                                                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                                                        <Building2 className="w-3 h-3" />{request.current_hostel?.name || "N/A"}
                                                    </p>
                                                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                                                        <Home className="w-3 h-3" />{request.current_room?.room_number || "N/A"}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-muted-foreground">Requested</p>
                                                    <p className="font-medium">{getCategoryLabel(request.requested_category)}</p>
                                                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                                                        <Building2 className="w-3 h-3" />{request.requested_hostel?.name || "Same Hostel"}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-muted-foreground">Fee Change</p>
                                                    <p className="font-medium flex items-center gap-1">
                                                        <IndianRupee className="w-3 h-3" />
                                                        {request.current_fee_amount?.toLocaleString('en-IN')} → {request.requested_fee_amount.toLocaleString('en-IN')}
                                                    </p>
                                                    <p className={`text-sm ${request.is_upgrade ? "text-red-600" : "text-green-600"}`}>
                                                        {request.is_upgrade ? "+" : ""}{(request.fee_difference || 0).toLocaleString('en-IN')}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-muted-foreground">Submitted</p>
                                                    <p className="text-sm">{format(new Date(request.created_at), "MMM dd, yyyy")}</p>
                                                    <p className="text-xs text-muted-foreground">{format(new Date(request.created_at), "HH:mm")}</p>
                                                </div>
                                            </div>

                                            <div className="mt-3 p-3 bg-muted rounded-lg">
                                                <p className="text-sm font-medium">Reason:</p>
                                                <p className="text-sm text-muted-foreground">{request.reason}</p>
                                            </div>

                                            {request.admin_notes && (
                                                <div className="mt-2 p-3 border rounded-lg">
                                                    <p className="text-sm font-medium">Admin Notes:</p>
                                                    <p className="text-sm text-muted-foreground">{request.admin_notes}</p>
                                                </div>
                                            )}
                                        </div>

                                        {request.status === "pending" && (
                                            <div className="flex gap-2">
                                                <Button
                                                    onClick={() => openApproveDialog(request)}
                                                    className="bg-green-600 hover:bg-green-700"
                                                >
                                                    <Check className="w-4 h-4 mr-1" /> Approve
                                                </Button>
                                                <Button
                                                    variant="destructive"
                                                    onClick={() => openRejectDialog(request)}
                                                >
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
                    <DialogContent className="max-w-lg">
                        <DialogHeader>
                            <DialogTitle>Approve Transfer Request</DialogTitle>
                            <DialogDescription>
                                Assign a new room and complete the transfer for {selectedRequest?.student?.full_name}
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-4">
                            <div className="p-3 bg-muted rounded-lg">
                                <p className="font-medium">
                                    {getCategoryLabel(selectedRequest?.current_category || null)} → {getCategoryLabel(selectedRequest?.requested_category || null)}
                                </p>
                                <p className="text-sm text-muted-foreground flex items-center gap-1">
                                    <IndianRupee className="w-3 h-3" />
                                    {selectedRequest?.current_fee_amount?.toLocaleString('en-IN')} → {selectedRequest?.requested_fee_amount.toLocaleString('en-IN')}
                                </p>
                                {selectedRequest?.is_upgrade ? (
                                    <p className="text-sm text-red-600 mt-1">
                                        Amount to collect: ₹{Math.abs(selectedRequest?.fee_difference || 0).toLocaleString('en-IN')}
                                    </p>
                                ) : (
                                    <p className="text-sm text-green-600 mt-1">
                                        Potential refund: ₹{Math.abs(selectedRequest?.fee_difference || 0).toLocaleString('en-IN')}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label>Select New Room *</Label>
                                <Select value={selectedRoomId} onValueChange={setSelectedRoomId}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select a room" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {availableRooms.length === 0 ? (
                                            <SelectItem value="none" disabled>No rooms available</SelectItem>
                                        ) : (
                                            availableRooms.map((room) => (
                                                <SelectItem key={room.id} value={room.id}>
                                                    Room {room.room_number} (Floor {room.floor}) - {room.occupied_count}/{room.capacity} occupied
                                                </SelectItem>
                                            ))
                                        )}
                                    </SelectContent>
                                </Select>
                            </div>

                            {!selectedRequest?.is_upgrade && (
                                <div className="space-y-2">
                                    <Label>Refund Amount (Optional)</Label>
                                    <Input
                                        type="number"
                                        value={refundAmount}
                                        onChange={(e) => setRefundAmount(e.target.value)}
                                        placeholder="Enter refund amount"
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        Leave empty if no refund is applicable
                                    </p>
                                </div>
                            )}

                            <div className="space-y-2">
                                <Label>Admin Notes (Optional)</Label>
                                <Textarea
                                    value={adminNotes}
                                    onChange={(e) => setAdminNotes(e.target.value)}
                                    placeholder="Add any notes for this approval..."
                                    rows={3}
                                />
                            </div>
                        </div>

                        <DialogFooter>
                            <Button variant="outline" onClick={() => setApproveDialogOpen(false)}>
                                Cancel
                            </Button>
                            <Button
                                onClick={handleApprove}
                                disabled={processing || !selectedRoomId}
                                className="bg-green-600 hover:bg-green-700"
                            >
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
                                Provide a reason for rejecting {selectedRequest?.student?.full_name}'s request
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-4">
                            <div className="space-y-2">
                                <Label>Rejection Reason *</Label>
                                <Textarea
                                    value={adminNotes}
                                    onChange={(e) => setAdminNotes(e.target.value)}
                                    placeholder="Explain why this request is being rejected..."
                                    rows={4}
                                />
                            </div>
                        </div>

                        <DialogFooter>
                            <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>
                                Cancel
                            </Button>
                            <Button
                                variant="destructive"
                                onClick={handleReject}
                                disabled={processing || !adminNotes.trim()}
                            >
                                {processing ? "Processing..." : "Confirm Rejection"}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </Layout>
    );
};

export default TransferRequests;
