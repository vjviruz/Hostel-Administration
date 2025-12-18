import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Building2, MapPin, Users, Home, Plus, Edit, Trash2, ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

interface Hostel {
  id: string;
  name: string;
  address: string | null;
  capacity: number;
  created_at: string;
  roomCount?: number;
}

export default function Hostels() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedHostel, setSelectedHostel] = useState<Hostel | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    address: "",
    capacity: "",
  });
  const [editFormData, setEditFormData] = useState({
    name: "",
    address: "",
    capacity: "",
  });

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

    const isAdmin = roles?.some((r) => r.role === "admin");
    if (!isAdmin) {
      navigate("/dashboard");
      return;
    }

    fetchHostels();
  };

  const fetchHostels = async () => {
    const { data: hostelsData, error } = await supabase
      .from("hostels")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && hostelsData) {
      // Get room counts for each hostel
      const hostelsWithRooms = await Promise.all(
        hostelsData.map(async (hostel) => {
          const { count } = await supabase
            .from("rooms")
            .select("*", { count: "exact", head: true })
            .eq("hostel_id", hostel.id);
          return { ...hostel, roomCount: count || 0 };
        })
      );
      setHostels(hostelsWithRooms);
    }
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast({
        title: "Error",
        description: "Hostel name is required",
        variant: "destructive",
      });
      return;
    }

    if (formData.capacity && parseInt(formData.capacity) < 0) {
      toast({
        title: "Error",
        description: "Capacity must be a positive number",
        variant: "destructive",
      });
      return;
    }

    const { error } = await supabase.from("hostels").insert({
      name: formData.name.trim(),
      address: formData.address.trim() || null,
      capacity: parseInt(formData.capacity) || 0,
    });

    if (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Success",
      description: "Hostel created successfully",
    });

    setShowForm(false);
    setFormData({ name: "", address: "", capacity: "" });
    fetchHostels();
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedHostel) return;

    if (!editFormData.name.trim()) {
      toast({
        title: "Error",
        description: "Hostel name is required",
        variant: "destructive",
      });
      return;
    }

    const { error } = await supabase
      .from("hostels")
      .update({
        name: editFormData.name.trim(),
        address: editFormData.address.trim() || null,
        capacity: parseInt(editFormData.capacity) || 0,
      })
      .eq("id", selectedHostel.id);

    if (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Success",
      description: "Hostel updated successfully",
    });

    setEditDialogOpen(false);
    setSelectedHostel(null);
    fetchHostels();
  };

  const handleDelete = async (hostelId: string) => {
    const { error } = await supabase
      .from("hostels")
      .delete()
      .eq("id", hostelId);

    if (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Success",
      description: "Hostel deleted successfully",
    });

    fetchHostels();
  };

  const openEditDialog = (hostel: Hostel) => {
    setSelectedHostel(hostel);
    setEditFormData({
      name: hostel.name,
      address: hostel.address || "",
      capacity: hostel.capacity.toString(),
    });
    setEditDialogOpen(true);
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex justify-center items-center min-h-screen">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto p-6 max-w-7xl">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
              <Building2 className="h-8 w-8" />
              Hostel Management
            </h1>
            <p className="text-muted-foreground mt-1">
              Create and manage hostels, then add rooms inside each hostel
            </p>
          </div>
          <Button onClick={() => setShowForm(!showForm)}>
            <Plus className="w-4 h-4 mr-2" />
            {showForm ? "Cancel" : "Create Hostel"}
          </Button>
        </div>

        {showForm && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Create New Hostel</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="name">Hostel Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    placeholder="Enter hostel name"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="address">Address</Label>
                  <Input
                    id="address"
                    value={formData.address}
                    onChange={(e) =>
                      setFormData({ ...formData, address: e.target.value })
                    }
                    placeholder="Enter hostel address"
                  />
                </div>
                <div>
                  <Label htmlFor="capacity">Total Capacity</Label>
                  <Input
                    id="capacity"
                    type="number"
                    min="0"
                    value={formData.capacity}
                    onChange={(e) =>
                      setFormData({ ...formData, capacity: e.target.value })
                    }
                    placeholder="Maximum number of students"
                  />
                </div>
                <Button type="submit" className="w-full">
                  Create Hostel
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {hostels.length === 0 ? (
            <Card className="col-span-full">
              <CardContent className="pt-6 text-center">
                <Building2 className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Hostels Created</h3>
                <p className="text-muted-foreground mb-4">
                  Create your first hostel to get started
                </p>
                <Button onClick={() => setShowForm(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  Create Hostel
                </Button>
              </CardContent>
            </Card>
          ) : (
            hostels.map((hostel) => (
              <Card key={hostel.id} className="shadow-card hover:shadow-glow transition-all">
                <CardContent className="pt-6">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <h3 className="font-bold text-lg">{hostel.name}</h3>
                    </div>
                    <div className="space-y-2 text-sm">
                      {hostel.address && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <MapPin className="h-4 w-4" />
                          {hostel.address}
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Users className="h-4 w-4" />
                        Capacity: {hostel.capacity}
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Home className="h-4 w-4" />
                        Rooms: {hostel.roomCount}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-2">
                      <Button
                        variant="default"
                        size="sm"
                        className="flex-1"
                        onClick={() => navigate(`/admin/hostels/${hostel.id}`)}
                      >
                        Manage Rooms
                        <ArrowRight className="w-4 h-4 ml-1" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditDialog(hostel)}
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
                            <AlertDialogTitle>Delete Hostel?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to delete {hostel.name}? This will also delete all rooms in this hostel. This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleDelete(hostel.id)}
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
            ))
          )}
        </div>

        {/* Edit Hostel Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Hostel</DialogTitle>
              <DialogDescription>
                Update hostel details
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleEdit} className="space-y-4">
              <div className="space-y-2">
                <Label>Hostel Name *</Label>
                <Input
                  value={editFormData.name}
                  onChange={(e) =>
                    setEditFormData({ ...editFormData, name: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Address</Label>
                <Input
                  value={editFormData.address}
                  onChange={(e) =>
                    setEditFormData({ ...editFormData, address: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Capacity</Label>
                <Input
                  type="number"
                  min="0"
                  value={editFormData.capacity}
                  onChange={(e) =>
                    setEditFormData({ ...editFormData, capacity: e.target.value })
                  }
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Save Changes</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
