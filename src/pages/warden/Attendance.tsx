import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download } from "lucide-react";
import * as XLSX from "xlsx";

const WardenAttendance = () => {
    const navigate = useNavigate();
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [rooms, setRooms] = useState<any[]>([]);
    const [selectedRoom, setSelectedRoom] = useState<string>("");
    const [selectedFloor, setSelectedFloor] = useState<string>("");
    const [availableFloors, setAvailableFloors] = useState<any[]>([]);
    const [students, setStudents] = useState<any[]>([]);
    const [selectedDate, setSelectedDate] = useState(format(new Date(), "yyyy-MM-dd"));
    const [attendance, setAttendance] = useState<Record<string, string>>({});
    const [wardenHostelId, setWardenHostelId] = useState<string | null>(null);

    useEffect(() => {
        checkAuth();
    }, []);

    useEffect(() => {
        if (selectedRoom) {
            fetchStudentsByRoom();
        }
    }, [selectedRoom, selectedDate]);

    const checkAuth = async () => {
        const { data: { session } } = await supabase.auth.getSession();

        if (!session) {
            navigate("/auth");
            return;
        }

        const { data: roleData } = await supabase
            .from("user_roles")
            .select("role")
            .eq("user_id", session.user.id)
            .single();

        if (!roleData || roleData.role !== "warden") {
            navigate("/dashboard");
            return;
        }

        const { data: profile } = await supabase
            .from("profiles")
            .select("hostel_id")
            .eq("id", session.user.id)
            .single();

        if (profile?.hostel_id) {
            setWardenHostelId(profile.hostel_id);
            fetchRooms(profile.hostel_id);
        } else {
            toast({
                title: "Error",
                description: "You are not assigned to any hostel",
                variant: "destructive"
            });
        }
    };

    const fetchRooms = async (hostelId: string) => {
        try {
            let query = supabase
                .from("rooms")
                .select("*, hostels(name)")
                .eq("hostel_id", hostelId)
                .order("room_number");

            const { data, error } = await query;

            if (error) throw error;

            // Extract unique floors
            const floors = Array.from(new Set((data || []).map((r: any) => r.floor))).filter(Boolean).sort();
            setAvailableFloors(floors);

            setRooms(data || []);
        } catch (error) {
            console.error("Error fetching rooms:", error);
        }
    };

    const fetchStudentsByRoom = async () => {
        try {
            const { data, error } = await supabase
                .from("students")
                .select("*")
                .eq("room_id", selectedRoom)
                .order("full_name");

            if (error) throw error;
            setStudents(data || []);

            // Fetch existing attendance for selected date and room
            const { data: attendanceData } = await supabase
                .from("attendance")
                .select("*")
                .eq("date", selectedDate)
                .in("student_id", data?.map(s => s.id) || []);

            const attendanceMap: Record<string, string> = {};
            attendanceData?.forEach((record) => {
                attendanceMap[record.student_id] = record.status;
            });
            setAttendance(attendanceMap);
        } catch (error) {
            console.error("Error fetching students:", error);
        }
    };

    const toggleAttendance = (studentId: string, status: string) => {
        setAttendance((prev) => ({
            ...prev,
            [studentId]: prev[studentId] === status ? "" : status,
        }));
    };

    const handleSave = async () => {
        if (!selectedRoom) {
            toast({
                title: "Error",
                description: "Please select a room first",
                variant: "destructive",
            });
            return;
        }

        setLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error("Not authenticated");

            // Delete existing attendance for this date and these students
            await supabase
                .from("attendance")
                .delete()
                .eq("date", selectedDate)
                .in("student_id", students.map(s => s.id));

            // Insert new attendance records
            const records = Object.entries(attendance).map(([studentId, status]) => ({
                student_id: studentId,
                date: selectedDate,
                status,
                marked_by: user.id,
            }));

            const { error } = await supabase
                .from("attendance")
                .upsert(records, { onConflict: "student_id, date" });

            if (error) throw error;

            // Calculate room percentage
            const roomTotal = students.length;
            const roomPresent = Object.values(attendance).filter(status => status === "present").length;
            const percentage = roomTotal > 0 ? Math.round((roomPresent / roomTotal) * 100) : 0;

            toast({
                title: "Success",
                description: `Attendance marked for Room ${rooms.find(r => r.id === selectedRoom)?.room_number}. ${percentage}% present.`,
            });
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

    const handleExportToExcel = async () => {
        if (!selectedRoom) {
            toast({
                title: "Error",
                description: "Please select a room first",
                variant: "destructive",
            });
            return;
        }

        try {
            if (!wardenHostelId) return;

            // Get students for the selected room, filtered by hostel (redundant check but safe)
            let studentsQuery = supabase
                .from("students")
                .select("id")
                .eq("room_id", selectedRoom)
                .eq("hostel_id", wardenHostelId);

            const { data: studentsInRoom } = await studentsQuery;
            const studentIds = studentsInRoom?.map(s => s.id) || [];

            if (studentIds.length === 0) {
                toast({
                    title: "No Data",
                    description: "No students found in this room",
                    variant: "destructive",
                });
                return;
            }

            // Fetch all attendance records for the selected date and room
            const { data: attendanceRecords, error } = await supabase
                .from("attendance")
                .select(`
          *,
          students (full_name, reg_no, department)
        `)
                .eq("date", selectedDate)
                .in("student_id", studentIds)
                .order("student_id");

            if (error) throw error;

            // Prepare data for Excel
            const excelData = attendanceRecords?.map((record: any) => ({
                "Registration No": record.students.reg_no,
                "Student Name": record.students.full_name,
                "Department": record.students.department,
                "Date": format(new Date(record.date), "dd/MM/yyyy"),
                "Status": record.status.charAt(0).toUpperCase() + record.status.slice(1),
                "Marked At": format(new Date(record.marked_at), "dd/MM/yyyy HH:mm"),
            })) || [];

            if (excelData.length === 0) {
                toast({
                    title: "No Data",
                    description: "No attendance records found for export",
                    variant: "destructive",
                });
                return;
            }

            // Create workbook and worksheet
            const wb = XLSX.utils.book_new();
            const ws = XLSX.utils.json_to_sheet(excelData);

            // Set column widths
            ws['!cols'] = [
                { wch: 15 },
                { wch: 25 },
                { wch: 20 },
                { wch: 12 },
                { wch: 10 },
                { wch: 18 },
            ];

            XLSX.utils.book_append_sheet(wb, ws, "Attendance");

            // Generate filename
            const roomData = rooms.find(r => r.id === selectedRoom);
            const fileName = `Attendance_Room${roomData?.room_number}_${format(new Date(selectedDate), "dd-MM-yyyy")}.xlsx`;

            // Download file
            XLSX.writeFile(wb, fileName);

            toast({
                title: "Success",
                description: "Attendance exported successfully",
            });
        } catch (error: any) {
            console.error("Error exporting attendance:", error);
            toast({
                title: "Error",
                description: error.message || "Failed to export attendance",
                variant: "destructive",
            });
        }
    };

    return (
        <Layout>
            <div className="container mx-auto px-4 py-8">
                <h1 className="text-3xl font-bold mb-8">Attendance Management</h1>

                <Card>
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <div>
                                <CardTitle>Mark Attendance</CardTitle>
                                <CardDescription>Mark daily attendance room by room</CardDescription>
                            </div>
                            {selectedRoom && students.length > 0 && (
                                <Button
                                    onClick={handleExportToExcel}
                                    variant="outline"
                                    className="gap-2"
                                >
                                    <Download className="w-4 h-4" />
                                    Export to Excel
                                </Button>
                            )}
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            <div>
                                <Label htmlFor="date">Date</Label>
                                <Input
                                    id="date"
                                    type="date"
                                    value={selectedDate}
                                    onChange={(e) => setSelectedDate(e.target.value)}
                                />
                            </div>

                            {/* Floor Selection */}
                            <div className="space-y-2">
                                <Label>Select Floor</Label>
                                <Select
                                    value={selectedFloor}
                                    onValueChange={(value) => {
                                        setSelectedFloor(value);
                                        setSelectedRoom(""); // Reset room when floor changes
                                    }}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select a floor" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {availableFloors.map((floor) => (
                                            <SelectItem key={floor} value={String(floor)}>
                                                {floor === '0' ? 'Ground Floor' : `Floor ${floor}`}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <Label>Select Room</Label>
                                <Select
                                    value={selectedRoom}
                                    onValueChange={setSelectedRoom}
                                    disabled={!selectedFloor}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder={selectedFloor ? "Select a room" : "Select a floor first"} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {rooms
                                            .filter(room => String(room.floor) === String(selectedFloor))
                                            .map((room) => (
                                                <SelectItem key={room.id} value={room.id}>
                                                    Room {room.room_number} {room.type ? `(${room.type})` : ""}
                                                </SelectItem>
                                            ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            {!selectedRoom ? (
                                <p className="text-muted-foreground text-center py-8">
                                    Please select a room to mark attendance
                                </p>
                            ) : students.length === 0 ? (
                                <p className="text-muted-foreground text-center py-8">
                                    No students assigned to this room
                                </p>
                            ) : (
                                <div className="border rounded-lg divide-y max-h-96 overflow-y-auto">
                                    {students.map((student) => (
                                        <div key={student.id} className="p-4 flex items-center justify-between">
                                            <div>
                                                <p className="font-medium">{student.full_name}</p>
                                                <p className="text-sm text-muted-foreground">{student.reg_no}</p>
                                            </div>
                                            <div className="flex gap-2">
                                                <Button
                                                    size="sm"
                                                    variant={attendance[student.id] === "present" ? "default" : "outline"}
                                                    onClick={() => toggleAttendance(student.id, "present")}
                                                >
                                                    Present
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant={attendance[student.id] === "absent" ? "destructive" : "outline"}
                                                    onClick={() => toggleAttendance(student.id, "absent")}
                                                >
                                                    Absent
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant={attendance[student.id] === "leave" ? "secondary" : "outline"}
                                                    onClick={() => toggleAttendance(student.id, "leave")}
                                                >
                                                    Leave
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <Button
                                onClick={handleSave}
                                disabled={loading || !selectedRoom || students.length === 0}
                                className="w-full"
                            >
                                {loading ? "Saving..." : "Save Attendance"}
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </Layout>
    );
};

export default WardenAttendance;
