import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isToday } from "date-fns";
import { CalendarDays, CheckCircle, XCircle, Clock, TrendingUp } from "lucide-react";

interface AttendanceRecord {
    id: string;
    date: string;
    status: string;
    marked_at: string;
}

const StudentAttendance = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
    const [stats, setStats] = useState({
        present: 0,
        absent: 0,
        leave: 0,
        percentage: 0,
    });
    const [currentMonth, setCurrentMonth] = useState(new Date());

    useEffect(() => {
        checkAuthAndFetchAttendance();
    }, [currentMonth]);

    const checkAuthAndFetchAttendance = async () => {
        setLoading(true);
        try {
            const { data: { session } } = await supabase.auth.getSession();

            if (!session) {
                navigate("/auth");
                return;
            }

            // Verify user is a student
            const { data: roleData } = await supabase
                .from("user_roles")
                .select("role")
                .eq("user_id", session.user.id)
                .single();

            if (!roleData || roleData.role !== "student") {
                navigate("/dashboard");
                return;
            }

            // Get the student record
            const { data: studentData } = await supabase
                .from("students")
                .select("id")
                .eq("user_id", session.user.id)
                .single();

            if (!studentData) {
                console.error("Student record not found");
                setLoading(false);
                return;
            }

            // Fetch attendance records for current month
            const monthStart = format(startOfMonth(currentMonth), "yyyy-MM-dd");
            const monthEnd = format(endOfMonth(currentMonth), "yyyy-MM-dd");

            const { data: records, error } = await supabase
                .from("attendance")
                .select("*")
                .eq("student_id", studentData.id)
                .gte("date", monthStart)
                .lte("date", monthEnd)
                .order("date", { ascending: false });

            if (error) throw error;

            setAttendanceRecords(records || []);

            // Calculate stats
            const present = records?.filter(r => r.status === "present").length || 0;
            const absent = records?.filter(r => r.status === "absent").length || 0;
            const leave = records?.filter(r => r.status === "leave").length || 0;
            const total = present + absent + leave;
            const percentage = total > 0 ? Math.round((present / total) * 100) : 0;

            setStats({ present, absent, leave, percentage });
        } catch (error) {
            console.error("Error fetching attendance:", error);
        } finally {
            setLoading(false);
        }
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case "present":
                return <Badge className="bg-green-500 hover:bg-green-600">Present</Badge>;
            case "absent":
                return <Badge className="bg-red-500 hover:bg-red-600">Absent</Badge>;
            case "leave":
                return <Badge className="bg-yellow-500 hover:bg-yellow-600">Leave</Badge>;
            default:
                return <Badge variant="outline">Unknown</Badge>;
        }
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case "present":
                return <CheckCircle className="w-5 h-5 text-green-500" />;
            case "absent":
                return <XCircle className="w-5 h-5 text-red-500" />;
            case "leave":
                return <Clock className="w-5 h-5 text-yellow-500" />;
            default:
                return null;
        }
    };

    // Get days of current month for calendar view
    const daysInMonth = eachDayOfInterval({
        start: startOfMonth(currentMonth),
        end: endOfMonth(currentMonth),
    });

    const getAttendanceForDay = (date: Date) => {
        const dateStr = format(date, "yyyy-MM-dd");
        return attendanceRecords.find(r => r.date === dateStr);
    };

    return (
        <Layout>
            <div className="container mx-auto px-4 py-8">
                <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
                    <CalendarDays className="w-8 h-8" />
                    My Attendance
                </h1>
                <p className="text-muted-foreground mb-8">View your attendance records and statistics</p>

                {loading ? (
                    <div className="flex justify-center py-12">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                    </div>
                ) : (
                    <>
                        {/* Stats Cards */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                            <Card>
                                <CardContent className="p-4 flex items-center gap-3">
                                    <div className="p-2 rounded-full bg-green-100 dark:bg-green-900/30">
                                        <CheckCircle className="w-6 h-6 text-green-500" />
                                    </div>
                                    <div>
                                        <p className="text-2xl font-bold text-green-500">{stats.present}</p>
                                        <p className="text-sm text-muted-foreground">Present</p>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardContent className="p-4 flex items-center gap-3">
                                    <div className="p-2 rounded-full bg-red-100 dark:bg-red-900/30">
                                        <XCircle className="w-6 h-6 text-red-500" />
                                    </div>
                                    <div>
                                        <p className="text-2xl font-bold text-red-500">{stats.absent}</p>
                                        <p className="text-sm text-muted-foreground">Absent</p>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardContent className="p-4 flex items-center gap-3">
                                    <div className="p-2 rounded-full bg-yellow-100 dark:bg-yellow-900/30">
                                        <Clock className="w-6 h-6 text-yellow-500" />
                                    </div>
                                    <div>
                                        <p className="text-2xl font-bold text-yellow-500">{stats.leave}</p>
                                        <p className="text-sm text-muted-foreground">On Leave</p>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardContent className="p-4 flex items-center gap-3">
                                    <div className="p-2 rounded-full bg-blue-100 dark:bg-blue-900/30">
                                        <TrendingUp className="w-6 h-6 text-blue-500" />
                                    </div>
                                    <div>
                                        <p className="text-2xl font-bold text-blue-500">{stats.percentage}%</p>
                                        <p className="text-sm text-muted-foreground">Attendance</p>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Month Header */}
                        <Card className="mb-6">
                            <CardHeader className="flex flex-row items-center justify-between py-4">
                                <CardTitle>{format(currentMonth, "MMMM yyyy")}</CardTitle>
                                <div className="flex gap-2">
                                    <button
                                        className="px-3 py-1 rounded bg-muted hover:bg-muted/80"
                                        onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() - 1)))}
                                    >
                                        ← Prev
                                    </button>
                                    <button
                                        className="px-3 py-1 rounded bg-muted hover:bg-muted/80"
                                        onClick={() => setCurrentMonth(new Date())}
                                    >
                                        Today
                                    </button>
                                    <button
                                        className="px-3 py-1 rounded bg-muted hover:bg-muted/80"
                                        onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() + 1)))}
                                    >
                                        Next →
                                    </button>
                                </div>
                            </CardHeader>
                        </Card>

                        {/* Attendance Records List */}
                        <Card>
                            <CardHeader>
                                <CardTitle>Attendance History</CardTitle>
                                <CardDescription>Your attendance records for {format(currentMonth, "MMMM yyyy")}</CardDescription>
                            </CardHeader>
                            <CardContent>
                                {attendanceRecords.length === 0 ? (
                                    <p className="text-center text-muted-foreground py-8">
                                        No attendance records found for this month
                                    </p>
                                ) : (
                                    <div className="divide-y">
                                        {attendanceRecords.map((record) => (
                                            <div
                                                key={record.id}
                                                className={`flex items-center justify-between py-3 ${isToday(new Date(record.date)) ? 'bg-primary/5 -mx-4 px-4 rounded' : ''
                                                    }`}
                                            >
                                                <div className="flex items-center gap-3">
                                                    {getStatusIcon(record.status)}
                                                    <div>
                                                        <p className="font-medium">
                                                            {format(new Date(record.date), "EEEE, MMMM d, yyyy")}
                                                            {isToday(new Date(record.date)) && (
                                                                <Badge variant="outline" className="ml-2">Today</Badge>
                                                            )}
                                                        </p>
                                                        <p className="text-sm text-muted-foreground">
                                                            Marked at {format(new Date(record.marked_at), "h:mm a")}
                                                        </p>
                                                    </div>
                                                </div>
                                                {getStatusBadge(record.status)}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </>
                )}
            </div>
        </Layout>
    );
};

export default StudentAttendance;
