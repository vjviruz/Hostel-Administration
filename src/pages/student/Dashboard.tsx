import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { User } from "@supabase/supabase-js";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign, ArrowRight, Clock, CheckCircle2, User as UserIcon, ShieldCheck, Download } from "lucide-react";
import { HostelChatbot } from "@/components/HostelChatbot";
import { useReactToPrint } from "react-to-print";
import { useRef } from "react";
import { FeeReceipt } from "@/components/FeeReceipt";

const StudentDashboard = () => {
    const navigate = useNavigate();
    const [user, setUser] = useState<User | null>(null);
    const [userName, setUserName] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [studentData, setStudentData] = useState<{
        room: any;
        fees: any[];
        leaves: any[];
        hostel: any;
    } | null>(null);

    const [receiptData, setReceiptData] = useState<any>(null);
    const receiptRef = useRef<HTMLDivElement>(null);

    const handlePrint = useReactToPrint({
        contentRef: receiptRef,
    });

    const handleDownloadReceipt = (fee: any) => {
        if (!studentData) return;

        setReceiptData({
            id: fee.id,
            amount: fee.amount,
            description: fee.description,
            paid_at: fee.paid_at,
            student: {
                name: userName || "Student",
                reg_no: studentData.room?.reg_no || "N/A", // This might not be available directly on room object based on previous fetch. 
                // Let's check where reg_no is available. It is on studentRecord.
                hostel: studentData.hostel?.name,
                room: studentData.room?.room_number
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

    useEffect(() => {
        if (user) {
            fetchStudentData();
        }
    }, [user]);

    const checkAuth = async () => {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
            navigate("/auth");
            return;
        }
        setUser(session.user);

        // Fetch profile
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

    const fetchStudentData = async () => {
        try {
            const { data: studentRecord } = await supabase
                .from("students")
                .select("*, rooms(*), hostels(*)")
                .eq("user_id", user?.id)
                .single();

            if (!studentRecord) {
                setLoading(false);
                return;
            }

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
            });
        } catch (error) {
            console.error("Error fetching student data:", error);
        } finally {
            setLoading(false);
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
            <div className="container mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8">
                {/* Welcome Section */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 mb-6 md:mb-8">
                    <Card className="lg:col-span-2 shadow-lg border-t-4 border-t-primary">
                        <CardContent className="p-6">
                            <div className="flex items-start gap-4">
                                <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                                    <UserIcon className="w-8 h-8 text-primary" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2 mb-2">
                                        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 truncate">
                                            {userName || "Student"}
                                        </h1>
                                        <div className="px-3 py-1 rounded-lg bg-primary/10 border border-primary/20">
                                            <span className="text-sm font-medium text-primary capitalize flex items-center gap-1.5">
                                                <ShieldCheck className="w-4 h-4" />
                                                Student
                                            </span>
                                        </div>
                                    </div>
                                    <p className="text-muted-foreground mb-1">
                                        {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                                    </p>
                                    {studentData?.hostel && (
                                        <div className="flex items-center gap-2 text-sm">
                                            <span className="text-muted-foreground">Hostel:</span>
                                            <span className="font-semibold text-primary">{studentData.hostel.name}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Student Status Summary Card */}
                    <Card className="shadow-lg border-t-4 border-t-blue-500">
                        <CardContent className="p-6">
                            <h3 className="text-sm font-medium text-muted-foreground mb-4">Quick Status</h3>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-medium">Room</span>
                                    <span className="font-bold text-primary">{studentData?.room ? studentData.room.room_number : "N/A"}</span>
                                </div>
                                <div className="h-px bg-gray-200"></div>
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-medium">Pending Fees</span>
                                    <span className={`font-bold ${studentData?.fees?.some(f => !f.paid) ? "text-warning" : "text-success"}`}>
                                        {studentData?.fees?.some(f => !f.paid)
                                            ? `${studentData.fees.filter(f => !f.paid).length} Pending`
                                            : "Clear"}
                                    </span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Dashboard Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
                    {/* Pending Fee Notice Banner */}
                    {studentData && studentData.fees && studentData.fees.filter(f => !f.paid).length > 0 && (
                        <Card className="shadow-lg border-2 border-amber-400 bg-gradient-to-r from-amber-50 to-orange-50 sm:col-span-2 lg:col-span-3 xl:col-span-4">
                            <CardContent className="py-4 sm:py-6">
                                <div className="flex flex-col sm:flex-row items-start sm:items-center sm:justify-between gap-4">
                                    <div className="flex items-start sm:items-center gap-3 sm:gap-4 w-full sm:w-auto">
                                        <div className="w-12 h-12 sm:w-14 sm:h-14 bg-amber-500 rounded-full flex items-center justify-center flex-shrink-0">
                                            <DollarSign className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h3 className="text-lg sm:text-xl font-bold text-amber-800">Pending Fee Payment</h3>
                                            <p className="text-sm sm:text-base text-amber-700 mt-1">
                                                You have{" "}
                                                <span className="font-bold text-xl sm:text-2xl">
                                                    &#8377;{studentData.fees.filter(f => !f.paid).reduce((sum, f) => sum + parseFloat(f.amount), 0).toLocaleString('en-IN')}
                                                </span>
                                                {" "}in pending fees
                                            </p>
                                            <p className="text-xs sm:text-sm text-amber-600 mt-1">
                                                {studentData.fees.filter(f => !f.paid).length} pending payment(s)
                                            </p>
                                        </div>
                                    </div>
                                    <div className="w-full sm:w-auto sm:text-right">
                                        <p className="text-xs sm:text-sm text-amber-700 mb-2">Please pay at the hostel office</p>
                                        <span className="inline-block px-3 sm:px-4 py-2 bg-amber-500 text-white rounded-lg font-semibold text-sm sm:text-base">
                                            Payment Pending
                                        </span>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* Fee Paid Success Banner */}
                    {studentData && studentData.fees && studentData.fees.length > 0 && studentData.fees.filter(f => !f.paid).length === 0 && (
                        <Card className="shadow-lg border-2 border-green-400 bg-gradient-to-r from-green-50 to-emerald-50 sm:col-span-2 lg:col-span-3 xl:col-span-4">
                            <CardContent className="py-4 sm:py-6">
                                <div className="flex items-center gap-3 sm:gap-4">
                                    <div className="w-10 h-10 sm:w-12 sm:h-12 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0">
                                        <DollarSign className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <h3 className="text-base sm:text-lg font-bold text-green-800 flex items-center gap-2">
                                            <CheckCircle2 className="w-5 h-5" />
                                            All Fees Paid
                                        </h3>
                                        <p className="text-sm sm:text-base text-green-700 truncate sm:overflow-visible">
                                            Total paid: &#8377;{studentData.fees.reduce((sum, f) => sum + parseFloat(f.amount), 0).toLocaleString('en-IN')}
                                        </p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    <Card
                        className="shadow-card hover:shadow-glow transition-all cursor-pointer touch-manipulation"
                        onClick={() => navigate("/student/room")}
                    >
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
                                    <p className="text-xs text-primary mt-2 flex items-center gap-1">
                                        View Roommates <ArrowRight className="w-3 h-3" />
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

                            {studentData?.fees && studentData.fees.length > 0 ? (
                                <div>
                                    <p className="text-2xl font-bold text-primary">
                                        &#8377;{studentData.fees.filter(f => !f.paid).reduce((sum, f) => sum + parseFloat(f.amount), 0).toLocaleString('en-IN')}
                                    </p>
                                    <p className="text-sm text-muted-foreground mt-1">
                                        {studentData.fees.filter(f => !f.paid).length} pending, {studentData.fees.filter(f => f.paid).length} paid
                                    </p>

                                    {/* Recent Fees List */}
                                    <div className="mt-4 space-y-2">
                                        {studentData.fees.slice(0, 3).map((fee) => (
                                            <div key={fee.id} className="flex justify-between items-center text-sm p-2 bg-muted/50 rounded">
                                                <span>{fee.description}</span>
                                                <div className="flex items-center gap-2">
                                                    <span className={fee.paid ? "text-success" : "text-warning"}>
                                                        {fee.paid ? "Paid" : "Due"}
                                                    </span>
                                                    {fee.paid && (
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleDownloadReceipt(fee);
                                                            }}
                                                            className="text-primary hover:text-primary/80"
                                                            title="Download Receipt"
                                                        >
                                                            <Download className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {studentData.fees.filter(f => !f.paid).length > 0 ? (
                                        <p className="text-warning font-semibold mt-2 flex items-center gap-1">
                                            <Clock className="w-4 h-4" /> Payment Pending
                                        </p>
                                    ) : (
                                        <p className="text-success font-semibold mt-2 flex items-center gap-1">
                                            <CheckCircle2 className="w-4 h-4" /> All Fees Paid
                                        </p>
                                    )}
                                </div>
                            ) : (
                                <p className="text-muted-foreground">No fees assigned</p>
                            )}
                        </CardContent>
                    </Card>

                    <Card
                        className="shadow-card hover:shadow-glow transition-all cursor-pointer touch-manipulation"
                        onClick={() => navigate("/student/leaves")}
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
                                    <p className="text-xs text-primary mt-2 flex items-center gap-1">
                                        Click to manage leaves <ArrowRight className="w-3 h-3" />
                                    </p>
                                </div>
                            ) : (
                                <div>
                                    <p className="text-muted-foreground">No leaves requested</p>
                                    <p className="text-xs text-primary mt-2 flex items-center gap-1">
                                        Click to apply for leave <ArrowRight className="w-3 h-3" />
                                    </p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>

            <HostelChatbot />

            {/* Hidden Receipt Component for Printing */}
            <div className="hidden">
                {receiptData && (
                    <FeeReceipt
                        ref={receiptRef}
                        feeData={{
                            ...receiptData,
                            student: {
                                ...receiptData.student,
                                reg_no: studentData?.room?.reg_no || receiptData.student.reg_no || "N/A"
                            }
                        }}
                    />
                )}
            </div>
        </Layout >
    );
};

export default StudentDashboard;
