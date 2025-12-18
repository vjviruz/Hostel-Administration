import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ArrowLeft, Building2, Home, Users, Plus, Trash2, Edit } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

interface Hostel {
  id: string;
  name: string;
  address: string | null;
  capacity: number;
  created_at: string;
}

interface Room {
  id: string;
  room_number: string;
  floor: number;
  capacity: number;
  occupied_count: number;
  status: string;
  hostel_id: string | null;
}

interface Student {
  id: string;
  full_name: string;
  reg_no: string;
  email: string;
  department: string;
}

const HostelDetails = () => {
  const navigate = useNavigate();
  const { hostelId } = useParams<{ hostelId: string }>();
  const [hostel, setHostel] = useState<Hostel | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [addRoomDialogOpen, setAddRoomDialogOpen] = useState(false);
  const [editRoomDialogOpen, setEditRoomDialogOpen] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [roomStudents, setRoomStudents] = useState<Student[]>([]);
  const [viewStudentsDialogOpen, setViewStudentsDialogOpen] = useState(false);
  const [newRoom, setNewRoom] = useState({
    room_number: "",
    floor: "",
    capacity: "2",
  });
  const [editRoom, setEditRoom] = useState({
    room_number: "",
    floor: "",
    capacity: "",
  });

  useEffect(() => {
    checkAuth();
  }, [hostelId]);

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

    fetchHostel();
    fetchRooms();
  };

  const fetchHostel = async () => {
    if (!hostelId) return;

    const { data, error } = await supabase
      .from("hostels")
      .select("*")
      .eq("id", hostelId)
      .single();

    if (error) {
      toast.error("Hostel not found");
      navigate("/admin/hostels");
      return;
    }

    setHostel(data);
  };

  const fetchRooms = async () => {
    if (!hostelId) return;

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
    } finally {
      setLoading(false);
    }
  };

  const fetchRoomStudents = async (roomId: string) => {
    try {
      const { data, error } = await supabase
        .from("students")
        .select("id, full_name, reg_no, email, department")
        .eq("room_id", roomId);

      if (error) throw error;
      setRoomStudents(data || []);
    } catch (error: any) {
      toast.error("Error fetching room students");
    }
  };

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newRoom.room_number.trim()) {
      toast.error("Room number is required");
      return;
    }

    if (!newRoom.floor || parseInt(newRoom.floor) < 0) {
      toast.error("Valid floor number is required");
      return;
    }

    if (!newRoom.capacity || parseInt(newRoom.capacity) < 1) {
      toast.error("Capacity must be at least 1");
      return;
    }

    try {
      const { error } = await supabase.from("rooms").insert([
        {
          room_number: newRoom.room_number.trim(),
          floor: parseInt(newRoom.floor),
          capacity: parseInt(newRoom.capacity),
          occupied_count: 0,
          status: "available",
          hostel_id: hostelId,
        },
      ]);

      if (error) throw error;

      toast.success("Room added successfully");
      setAddRoomDialogOpen(false);
      setNewRoom({ room_number: "", floor: "", capacity: "2" });
      fetchRooms();
    } catch (error: any) {
      toast.error(error.message || "Error adding room");
    }
  };

  const handleEditRoom = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedRoom) return;

    if (!editRoom.room_number.trim()) {
      toast.error("Room number is required");
      return;
    }

    try {
      const { error } = await supabase
        .from("rooms")
        .update({
          room_number: editRoom.room_number.trim(),
          floor: parseInt(editRoom.floor),
          capacity: parseInt(editRoom.capacity),
        })
        .eq("id", selectedRoom.id);

      if (error) throw error;

      toast.success("Room updated successfully");
      setEditRoomDialogOpen(false);
      setSelectedRoom(null);
      fetchRooms();
    } catch (error: any) {
      toast.error(error.message || "Error updating room");
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    try {
      const { error } = await supabase
        .from("rooms")
        .delete()
        .eq("id", roomId);

      if (error) throw error;

      toast.success("Room deleted successfully");
      fetchRooms();
    } catch (error: any) {
      toast.error(error.message || "Error deleting room");
    }
  };

  const openEditDialog = (room: Room) => {
    setSelectedRoom(room);
    setEditRoom({
      room_number: room.room_number,
      floor: room.floor.toString(),
      capacity: room.capacity.toString(),
    });
    setEditRoomDialogOpen(true);
  };

  const openViewStudentsDialog = async (room: Room) => {
    setSelectedRoom(room);
    await fetchRoomStudents(room.id);
    setViewStudentsDialogOpen(true);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "available":
        return "bg-success";
      case "occupied":
        return "bg-warning";
      case "maintenance":
        return "bg-destructive";
      default:
        return "bg-muted";
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-muted-foreground">Loading hostel details...</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <Button
            variant="ghost"
            className="mb-4"
            onClick={() => navigate("/admin/hostels")}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Hostels
          </Button>

          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
                <Building2 className="w-8 h-8 text-primary" />
                {hostel?.name}
              </h1>
              {hostel?.address && (
                <p className="text-muted-foreground">{hostel.address}</p>
              )}
              <p className="text-sm text-muted-foreground mt-1">
                Total Capacity: {hostel?.capacity} students
              </p>
            </div>
            <Button onClick={() => setAddRoomDialogOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add Room
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card className="shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Total Rooms</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">{rooms.length}</div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Available</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">
                {rooms.filter(r => r.status === "available").length}
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Occupied</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-warning">
                {rooms.filter(r => r.status === "occupied").length}
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Total Beds</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-secondary">
                {rooms.reduce((sum, room) => sum + room.capacity, 0)}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Rooms Grid */}
        {rooms.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Home className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Rooms Yet</h3>
              <p className="text-muted-foreground mb-4">
                Create your first room for this hostel
              </p>
              <Button onClick={() => setAddRoomDialogOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Add Room
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rooms.map((room) => (
              <Card
                key={room.id}
                className="shadow-card hover:shadow-glow transition-all"
              >
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xl">Room {room.room_number}</CardTitle>
                    <Badge className={getStatusColor(room.status)}>
                      {room.status}
                    </Badge>
                  </div>
                  <CardDescription>Floor {room.floor}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Occupancy</span>
                      <span className="font-semibold">
                        {room.occupied_count}/{room.capacity}
                      </span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2">
                      <div
                        className={`h-2 rounded-full transition-all ${
                          room.occupied_count >= room.capacity
                            ? "bg-warning"
                            : "bg-gradient-secondary"
                        }`}
                        style={{
                          width: `${(room.occupied_count / room.capacity) * 100}%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-2 pt-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => openViewStudentsDialog(room)}
                      >
                        <Users className="w-4 h-4 mr-1" />
                        Students
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditDialog(room)}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline" size="sm" className="text-destructive">
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Room?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to delete Room {room.room_number}? This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleDeleteRoom(room.id)}
                              className="bg-destructive text-destructive-foreground"
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Add Room Dialog */}
        <Dialog open={addRoomDialogOpen} onOpenChange={setAddRoomDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Room</DialogTitle>
              <DialogDescription>
                Create a new room for {hostel?.name}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddRoom} className="space-y-4">
              <div className="space-y-2">
                <Label>Room Number *</Label>
                <Input
                  value={newRoom.room_number}
                  onChange={(e) => setNewRoom({ ...newRoom, room_number: e.target.value })}
                  placeholder="e.g., 101, A-201"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>Floor *</Label>
                <Input
                  type="number"
                  min="0"
                  value={newRoom.floor}
                  onChange={(e) => setNewRoom({ ...newRoom, floor: e.target.value })}
                  placeholder="Floor number"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>Capacity *</Label>
                <Input
                  type="number"
                  min="1"
                  max="10"
                  value={newRoom.capacity}
                  onChange={(e) => setNewRoom({ ...newRoom, capacity: e.target.value })}
                  placeholder="Number of beds"
                  required
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAddRoomDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Add Room</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Edit Room Dialog */}
        <Dialog open={editRoomDialogOpen} onOpenChange={setEditRoomDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Room</DialogTitle>
              <DialogDescription>
                Update room details
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleEditRoom} className="space-y-4">
              <div className="space-y-2">
                <Label>Room Number *</Label>
                <Input
                  value={editRoom.room_number}
                  onChange={(e) => setEditRoom({ ...editRoom, room_number: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>Floor *</Label>
                <Input
                  type="number"
                  min="0"
                  value={editRoom.floor}
                  onChange={(e) => setEditRoom({ ...editRoom, floor: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>Capacity *</Label>
                <Input
                  type="number"
                  min="1"
                  max="10"
                  value={editRoom.capacity}
                  onChange={(e) => setEditRoom({ ...editRoom, capacity: e.target.value })}
                  required
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditRoomDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Save Changes</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* View Students Dialog */}
        <Dialog open={viewStudentsDialogOpen} onOpenChange={setViewStudentsDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Room {selectedRoom?.room_number} Students</DialogTitle>
              <DialogDescription>
                {selectedRoom?.occupied_count}/{selectedRoom?.capacity} students assigned
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              {roomStudents.length > 0 ? (
                <div className="space-y-3">
                  {roomStudents.map((student) => (
                    <div key={student.id} className="border rounded-lg p-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold">{student.full_name}</p>
                          <p className="text-sm text-muted-foreground">{student.reg_no}</p>
                        </div>
                        <Badge variant="outline">{student.department}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-2">{student.email}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  No students assigned to this room
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
};

export default HostelDetails;
