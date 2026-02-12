import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Users, Search, Plus, Edit, Home, UserMinus, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface Student {
    id: string;
    reg_no: string;
    full_name: string;
    email: string;
    phone: string;
    department: string;
    room_id: string | null;
    hostel_id: string | null;
    rooms?: { room_number: string };
    hostels?: { name: string };
}

interface Room {
    id: string;
    room_number: string;
    floor: number;
    capacity: number;
    occupied_count: number;
    status: string;
}

const WardenStudents = () => {
    const navigate = useNavigate();
    const [students, setStudents] = useState<Student[]>([]);
    const [rooms, setRooms] = useState<Room[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [loading, setLoading] = useState(true);
    const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
    const [assignRoomDialogOpen, setAssignRoomDialogOpen] = useState(false);
    const [selectedRoomId, setSelectedRoomId] = useState<string>("");
    const [wardenHostelId, setWardenHostelId] = useState<string | null>(null);
    const [wardenHostelName, setWardenHostelName] = useState<string>("");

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

        const isWarden = roles?.some((r) => r.role === "warden");

        if (!isWarden) {
            navigate("/dashboard");
            return;
        }

        const { data: profile } = await supabase
            .from("profiles")
            .select("hostel_id, hostels(name)")
            .eq("id", session.user.id)
            .single();

        if (profile?.hostel_id) {
            setWardenHostelId(profile.hostel_id);
            setWardenHostelName((profile.hostels as any)?.name || "");
            fetchData(profile.hostel_id);
        } else {
            toast.error("You are not assigned to any hostel");
            setLoading(false);
        }
    };

    const fetchData = async (hostelId: string) => {
        try {
            await Promise.all([
                fetchStudents(hostelId),
                fetchRooms(hostelId)
            ]);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const fetchStudents = async (hostelId: string) => {
        try {
            let query = supabase
                .from("students")
                .select(`
          *,
          rooms (room_number),
          hostels (name)
        `)
                .eq("hostel_id", hostelId)
                .order("created_at", { ascending: false });

            const { data, error } = await query;

            if (error) throw error;
            setStudents(data || []);
        } catch (error: any) {
            toast.error("Error fetching students");
        }
    };

    const fetchRooms = async (hostelId: string) => {
        try {
            let query = supabase
                .from("rooms")
                .select("*")
                .eq("hostel_id", hostelId)
                .order("room_number");

            const { data, error } = await query;

            if (error) throw error;
            setRooms(data || []);
        } catch (error: any) {
            toast.error("Error fetching rooms");
        }
    };

    const handleAssignRoom = async () => {
        if (!selectedStudent || !selectedRoomId || !wardenHostelId) return;

        try {
            const room = rooms.find(r => r.id === selectedRoomId);
            if (!room) return;

            if (room.occupied_count >= room.capacity) {
                toast.error("Room is full");
                return;
            }

            const { error } = await supabase
                .from("students")
                .update({
                    room_id: selectedRoomId,
                    hostel_id: wardenHostelId // Ensure student is in warden's hostel
                })
                .eq("id", selectedStudent.id);

            if (error) throw error;

            // Send email notification
            if (selectedStudent.email) {
                try {
                    const { error: emailError } = await supabase.functions.invoke("send-hostel-notification", {
                        body: {
                            type: "room_change",
                            to: selectedStudent.email,
                            studentName: selectedStudent.full_name,
                            hostelName: wardenHostelName,
                            roomNumber: room.room_number,
                            floor: room.floor
                        }
                    });
                    if (emailError) console.error("Email notification failed:", emailError);
                } catch (mailErr) {
                    console.error("Failed to call email function:", mailErr);
                }
            }

            toast.success("Room assigned successfully");
            setAssignRoomDialogOpen(false);
            fetchStudents(wardenHostelId);
            fetchRooms(wardenHostelId);
        } catch (error: any) {
            toast.error(error.message || "Error assigning room");
        }
    };

    const handleUnassignRoom = async (student: Student) => {
        if (!confirm(`Are you sure you want to unassign ${student.full_name} from Room ${student.rooms?.room_number}?`)) {
            return;
        }

        try {
            const { error } = await supabase
                .from("students")
                .update({
                    room_id: null
                })
                .eq("id", student.id);

            if (error) throw error;

            toast.success(`${student.full_name} has been unassigned from the room`);
            if (wardenHostelId) {
                fetchStudents(wardenHostelId);
                fetchRooms(wardenHostelId);
            }
        } catch (error: any) {
            toast.error(error.message || "Error unassigning room");
        }
    };

    const filteredStudents = students.filter(
        (student) =>
            student.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            student.reg_no.toLowerCase().includes(searchQuery.toLowerCase()) ||
            student.department.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (loading) {
        return (
            <Layout>
                <div className="flex items-center justify-center min-h-[60vh]">
                    <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
                        <p className="mt-4 text-muted-foreground">Loading students...</p>
                    </div>
                </div>
            </Layout>
        );
    }

    return (
        <Layout>
            <div className="container mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8">
                <div className="mb-6 md:mb-8">
                    <h1 className="text-2xl sm:text-3xl font-bold mb-2 flex items-center gap-2">
                        <Users className="w-6 h-6 sm:w-8 sm:h-8 text-primary flex-shrink-0" />
                        <span className="truncate">My Hostel Students</span>
                    </h1>
                    <p className="text-sm sm:text-base text-muted-foreground">Manage students in {wardenHostelName}</p>
                </div>

                {/* Search Bar */}
                <Card className="mb-4 sm:mb-6 shadow-card">
                    <CardContent className="pt-4 sm:pt-6">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4 sm:w-5 sm:h-5" />
                            <Input
                                placeholder="Search students..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="pl-9 sm:pl-10 text-sm sm:text-base"
                            />
                        </div>
                    </CardContent>
                </Card>

                {/* Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-4 sm:mb-6">
                    <Card className="shadow-card">
                        <CardHeader className="pb-2 sm:pb-3">
                            <CardTitle className="text-xs sm:text-sm font-medium">Total Students</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-xl sm:text-2xl font-bold text-primary">{students.length}</div>
                        </CardContent>
                    </Card>

                    <Card className="shadow-card">
                        <CardHeader className="pb-2 sm:pb-3">
                            <CardTitle className="text-xs sm:text-sm font-medium">With Rooms</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-xl sm:text-2xl font-bold text-secondary">
                                {students.filter(s => s.room_id).length}
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="shadow-card">
                        <CardHeader className="pb-2 sm:pb-3">
                            <CardTitle className="text-xs sm:text-sm font-medium">Without Rooms</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-xl sm:text-2xl font-bold text-warning">
                                {students.filter(s => !s.room_id).length}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Students List */}
                <Card className="shadow-lg">
                    <CardHeader>
                        <CardTitle>Students List</CardTitle>
                        <CardDescription>Manage room assignments</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            {filteredStudents.length === 0 ? (
                                <div className="text-center py-8 text-muted-foreground">
                                    No students found
                                </div>
                            ) : (
                                filteredStudents.map((student) => (
                                    <div
                                        key={student.id}
                                        className="border rounded-lg p-3 sm:p-4 hover:shadow-md transition-all"
                                    >
                                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                            <div className="flex-1 min-w-0">
                                                <div className="flex flex-wrap items-center gap-2 mb-2">
                                                    <h3 className="font-semibold text-base sm:text-lg break-words">{student.full_name}</h3>
                                                    <Badge variant="outline" className="text-xs">{student.reg_no}</Badge>
                                                    {student.room_id && student.rooms && (
                                                        <Badge className="bg-gradient-secondary text-xs">
                                                            <Home className="w-3 h-3 mr-1 flex-shrink-0" />
                                                            Room {student.rooms.room_number}
                                                        </Badge>
                                                    )}
                                                </div>
                                                <div className="text-xs sm:text-sm text-muted-foreground space-y-1">
                                                    <p className="truncate">📧 {student.email}</p>
                                                    <p>📱 {student.phone}</p>
                                                    <p className="truncate">🏛️ {student.department}</p>
                                                </div>
                                            </div>
                                            <div className="flex gap-2 w-full sm:w-auto">
                                                <Button
                                                    onClick={() => {
                                                        setSelectedStudent(student);
                                                        setSelectedRoomId(student.room_id || "");
                                                        setAssignRoomDialogOpen(true);
                                                    }}
                                                    variant="outline"
                                                    size="sm"
                                                    className="flex-1 sm:flex-initial touch-manipulation min-h-[44px]"
                                                >
                                                    {student.room_id ? (
                                                        <>
                                                            <RefreshCw className="w-4 h-4 mr-1 flex-shrink-0" />
                                                            <span className="hidden sm:inline">Change</span>
                                                            <span className="sm:hidden">Change</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Home className="w-4 h-4 mr-1 flex-shrink-0" />
                                                            <span className="hidden sm:inline">Assign</span>
                                                            <span className="sm:hidden">Assign</span>
                                                        </>
                                                    )}
                                                </Button>
                                                {student.room_id && (
                                                    <Button
                                                        onClick={() => handleUnassignRoom(student)}
                                                        variant="outline"
                                                        size="sm"
                                                        className="flex-1 sm:flex-initial text-red-600 hover:text-red-700 hover:bg-red-50 touch-manipulation min-h-[44px]"
                                                    >
                                                        <UserMinus className="w-4 h-4 mr-1 flex-shrink-0" />
                                                        <span className="hidden sm:inline">Unassign</span>
                                                        <span className="sm:hidden">Remove</span>
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Assign Room Dialog */}
                <Dialog open={assignRoomDialogOpen} onOpenChange={setAssignRoomDialogOpen}>
                    <DialogContent className="max-w-[95vw] sm:max-w-[425px]">
                        <DialogHeader>
                            <DialogTitle>Assign Student</DialogTitle>
                            <DialogDescription>
                                Assign room in {wardenHostelName} to {selectedStudent?.full_name}
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <Label>Select Room</Label>
                                <Select value={selectedRoomId} onValueChange={setSelectedRoomId}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Choose a room" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {rooms.map((room) => (
                                            <SelectItem
                                                key={room.id}
                                                value={room.id}
                                                disabled={room.occupied_count >= room.capacity}
                                            >
                                                Room {room.room_number} - Floor {room.floor} ({room.occupied_count}/{room.capacity})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
                                <Button
                                    variant="outline"
                                    onClick={() => setAssignRoomDialogOpen(false)}
                                    className="w-full sm:w-auto"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    onClick={handleAssignRoom}
                                    className="w-full sm:w-auto"
                                >
                                    Assign
                                </Button>
                            </div>
                        </div>
                    </DialogContent>
                </Dialog>
            </div>
        </Layout>
    );
};

export default WardenStudents;
