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
import { Users, Search, Plus, Edit, Home } from "lucide-react";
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

const Students = () => {
  const navigate = useNavigate();
  const [students, setStudents] = useState<Student[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [hostels, setHostels] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [assignRoomDialogOpen, setAssignRoomDialogOpen] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");
  const [selectedHostelId, setSelectedHostelId] = useState<string>("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [wardenHostelId, setWardenHostelId] = useState<string | null>(null);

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

    const adminRole = roles?.some((r) => r.role === "admin");
    const wardenRole = roles?.some((r) => r.role === "warden");

    if (!adminRole && !wardenRole) {
      navigate("/dashboard");
      return;
    }

    setIsAdmin(adminRole || false);

    // If warden, get their hostel
    if (wardenRole && !adminRole) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("hostel_id")
        .eq("id", session.user.id)
        .single();

      setWardenHostelId(profile?.hostel_id || null);
    }

    fetchStudents();
    fetchRooms();
    fetchHostels();
  };

  const fetchStudents = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id);

      const adminRole = roles?.some((r) => r.role === "admin");

      // Get warden's hostel if warden
      let hostelId: string | null = null;
      if (!adminRole) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("hostel_id")
          .eq("id", session.user.id)
          .single();
        hostelId = profile?.hostel_id || null;
      }

      // Get only users with student role
      let query = supabase
        .from("students")
        .select(`
          *,
          rooms (room_number),
          hostels (name)
        `)
        .order("created_at", { ascending: false });

      // Filter by hostel for wardens
      if (!adminRole && hostelId) {
        query = query.eq("hostel_id", hostelId);
      }

      const { data, error } = await query;

      if (error) throw error;
      setStudents(data || []);
    } catch (error: any) {
      toast.error("Error fetching students");
    } finally {
      setLoading(false);
    }
  };

  const fetchRooms = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id);

      const adminRole = roles?.some((r) => r.role === "admin");

      // Get warden's hostel if warden
      let hostelId: string | null = null;
      if (!adminRole) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("hostel_id")
          .eq("id", session.user.id)
          .single();
        hostelId = profile?.hostel_id || null;
      }

      let query = supabase
        .from("rooms")
        .select("*")
        .order("room_number");

      // Filter by hostel for wardens
      if (!adminRole && hostelId) {
        query = query.eq("hostel_id", hostelId);
      }

      const { data, error } = await query;

      if (error) throw error;
      setRooms(data || []);
    } catch (error: any) {
      toast.error("Error fetching rooms");
    }
  };

  const fetchHostels = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id);

      const adminRole = roles?.some((r) => r.role === "admin");

      let query = supabase
        .from("hostels")
        .select("*")
        .order("name");

      // For wardens, only show their assigned hostel
      if (!adminRole) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("hostel_id")
          .eq("id", session.user.id)
          .single();

        if (profile?.hostel_id) {
          query = query.eq("id", profile.hostel_id);
        }
      }

      const { data, error } = await query;

      if (error) throw error;
      setHostels(data || []);
    } catch (error: any) {
      toast.error("Error fetching hostels");
    }
  };

  const fetchRoomsForHostel = async (hostelId: string) => {
    try {
      const { data, error } = await supabase
        .from("rooms")
        .select("*")
        .eq("hostel_id", hostelId)
        .order("room_number");

      if (error) throw error;
      setRooms(data || []);
    } catch (error: any) {
      toast.error("Error fetching rooms");
    }
  };

  const handleAssignRoom = async () => {
    if (!selectedStudent || !selectedRoomId) return;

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
          hostel_id: selectedHostelId || selectedStudent.hostel_id
        })
        .eq("id", selectedStudent.id);

      if (error) throw error;

      toast.success("Room assigned successfully");
      setAssignRoomDialogOpen(false);
      fetchStudents();
      fetchRooms();
    } catch (error: any) {
      toast.error(error.message || "Error assigning room");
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
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
            <Users className="w-8 h-8 text-primary" />
            Student Management
          </h1>
          <p className="text-muted-foreground">View and manage student records</p>
        </div>

        {/* Search Bar */}
        <Card className="mb-6 shadow-card">
          <CardContent className="pt-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-5 h-5" />
              <Input
                placeholder="Search by name, registration number, or department..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card className="shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Total Students</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">{students.length}</div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">With Rooms</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-secondary">
                {students.filter(s => s.room_id).length}
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Without Rooms</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-warning">
                {students.filter(s => !s.room_id).length}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Students List */}
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle>All Students</CardTitle>
            <CardDescription>Manage student information and room assignments</CardDescription>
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
                    className="border rounded-lg p-4 hover:shadow-md transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="font-semibold text-lg">{student.full_name}</h3>
                          <Badge variant="outline">{student.reg_no}</Badge>
                          {student.room_id && student.rooms && (
                            <Badge className="bg-gradient-secondary">
                              <Home className="w-3 h-3 mr-1" />
                              Room {student.rooms.room_number}
                            </Badge>
                          )}
                        </div>
                        <div className="text-sm text-muted-foreground space-y-1">
                          <p>📧 {student.email}</p>
                          <p>📱 {student.phone}</p>
                          <p>🏛️ {student.department}</p>
                          {student.hostels && (
                            <p>🏨 {(student as any).hostels.name}</p>
                          )}
                        </div>
                      </div>
                      <Button
                        onClick={() => {
                          setSelectedStudent(student);
                          setSelectedRoomId(student.room_id || "");
                          setSelectedHostelId(student.hostel_id || "");
                          setAssignRoomDialogOpen(true);
                        }}
                        variant="outline"
                      >
                        <Home className="w-4 h-4 mr-2" />
                        Assign
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Assign Room Dialog */}
        <Dialog open={assignRoomDialogOpen} onOpenChange={setAssignRoomDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Assign Student</DialogTitle>
              <DialogDescription>
                Assign hostel and room to {selectedStudent?.full_name}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Select Hostel</Label>
                <Select value={selectedHostelId} onValueChange={setSelectedHostelId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a hostel" />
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
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setAssignRoomDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleAssignRoom}>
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

export default Students;
