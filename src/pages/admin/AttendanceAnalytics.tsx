import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { Users, UserCheck, UserX, Clock, Calendar, BarChart3 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";

export const AttendanceAnalytics = () => {
    const [stats, setStats] = useState({
        totalStudents: 0,
        present: 0,
        absent: 0,
        leave: 0,
        markedCount: 0
    });
    const [absentStudents, setAbsentStudents] = useState<any[]>([]);
    const [leaveStudents, setLeaveStudents] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const today = format(new Date(), "yyyy-MM-dd");

    useEffect(() => {
        fetchStats();
    }, []);

    const fetchStats = async () => {
        try {
            setLoading(true);

            // 1. Get total students count
            const { count: totalStudents, error: countError } = await supabase
                .from("students")
                .select("*", { count: "exact", head: true });

            if (countError) throw countError;

            // 2. Get today's attendance records
            const { data: records, error: attendanceError } = await supabase
                .from("attendance")
                .select(`
          status,
          student_id,
          students (full_name, reg_no, room_id, rooms(room_number), hostel_id, hostels(name))
        `)
                .eq("date", today);

            if (attendanceError) throw attendanceError;

            // 3. Process stats
            const present = records?.filter(r => r.status === 'present').length || 0;
            const absent = records?.filter(r => r.status === 'absent').length || 0;
            const leave = records?.filter(r => r.status === 'leave').length || 0;

            setStats({
                totalStudents: totalStudents || 0,
                present,
                absent,
                leave,
                markedCount: records?.length || 0
            });

            // 4. Filter absent and leave students
            const absentees = records
                ?.filter(r => r.status === 'absent')
                .map(r => ({
                    student_id: r.student_id,
                    name: r.students?.full_name,
                    reg_no: r.students?.reg_no,
                    room: r.students?.rooms?.room_number,
                    hostel: r.students?.hostels?.name
                })) || [];

            const leaves = records
                ?.filter(r => r.status === 'leave')
                .map(r => ({
                    student_id: r.student_id,
                    name: r.students?.full_name,
                    reg_no: r.students?.reg_no,
                    room: r.students?.rooms?.room_number,
                    hostel: r.students?.hostels?.name
                })) || [];

            setAbsentStudents(absentees);
            setLeaveStudents(leaves);

        } catch (error) {
            console.error("Error fetching attendance stats:", error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="flex justify-center p-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    const percentage = stats.totalStudents > 0
        ? Math.round((stats.present / stats.totalStudents) * 100)
        : 0;

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex items-center gap-2 mb-6">
                <BarChart3 className="h-8 w-8 text-primary" />
                <div>
                    <h1 className="text-3xl font-bold">Attendance Overview</h1>
                    <p className="text-muted-foreground">Statistics for Today ({format(new Date(), "MMM dd, yyyy")})</p>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
                    <CardContent className="pt-6">
                        <div className="flex justify-between items-center">
                            <div>
                                <p className="text-sm font-medium text-blue-600">Total Students</p>
                                <p className="text-3xl font-bold text-blue-700">{stats.totalStudents}</p>
                                <p className="text-xs text-blue-600 mt-1">Marked: {stats.markedCount}</p>
                            </div>
                            <Users className="h-10 w-10 text-blue-500 opacity-50" />
                        </div>
                    </CardContent>
                </Card>

                <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
                    <CardContent className="pt-6">
                        <div className="flex justify-between items-center">
                            <div>
                                <p className="text-sm font-medium text-green-600">Present</p>
                                <p className="text-3xl font-bold text-green-700">{stats.present}</p>
                                <p className="text-xs text-green-600 mt-1">{percentage}% Rate</p>
                            </div>
                            <UserCheck className="h-10 w-10 text-green-500 opacity-50" />
                        </div>
                    </CardContent>
                </Card>

                <Card className="bg-gradient-to-br from-red-50 to-red-100 border-red-200">
                    <CardContent className="pt-6">
                        <div className="flex justify-between items-center">
                            <div>
                                <p className="text-sm font-medium text-red-600">Absent</p>
                                <p className="text-3xl font-bold text-red-700">{stats.absent}</p>
                            </div>
                            <UserX className="h-10 w-10 text-red-500 opacity-50" />
                        </div>
                    </CardContent>
                </Card>

                <Card className="bg-gradient-to-br from-amber-50 to-amber-100 border-amber-200">
                    <CardContent className="pt-6">
                        <div className="flex justify-between items-center">
                            <div>
                                <p className="text-sm font-medium text-amber-600">On Leave</p>
                                <p className="text-3xl font-bold text-amber-700">{stats.leave}</p>
                            </div>
                            <Clock className="h-10 w-10 text-amber-500 opacity-50" />
                        </div>
                    </CardContent>
                </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Absent List */}
                <Card className="shadow-md border-t-4 border-t-red-500">
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <UserX className="h-5 w-5 text-red-500" />
                            Absent Students ({absentStudents.length})
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {absentStudents.length === 0 ? (
                            <p className="text-muted-foreground text-center py-8">No students marked absent today.</p>
                        ) : (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Student Name</TableHead>
                                        <TableHead>Reg No</TableHead>
                                        <TableHead>Room</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {absentStudents.map((stud) => (
                                        <TableRow key={stud.student_id}>
                                            <TableCell className="font-medium">
                                                {stud.name}
                                                <div className="text-xs text-muted-foreground">{stud.hostel}</div>
                                            </TableCell>
                                            <TableCell>{stud.reg_no}</TableCell>
                                            <TableCell>{stud.room}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        )}
                    </CardContent>
                </Card>

                {/* Leave List */}
                <Card className="shadow-md border-t-4 border-t-amber-500">
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Clock className="h-5 w-5 text-amber-500" />
                            Students on Leave ({leaveStudents.length})
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {leaveStudents.length === 0 ? (
                            <p className="text-muted-foreground text-center py-8">No students marked as on leave today.</p>
                        ) : (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Student Name</TableHead>
                                        <TableHead>Reg No</TableHead>
                                        <TableHead>Room</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {leaveStudents.map((stud) => (
                                        <TableRow key={stud.student_id}>
                                            <TableCell className="font-medium">
                                                {stud.name}
                                                <div className="text-xs text-muted-foreground">{stud.hostel}</div>
                                            </TableCell>
                                            <TableCell>{stud.reg_no}</TableCell>
                                            <TableCell>{stud.room}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};
