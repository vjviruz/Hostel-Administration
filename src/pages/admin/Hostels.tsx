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
  type: string;
  category: string; // general, deluxe, international
  roomCount?: number;
}

// Hostel category options with colors
const HOSTEL_CATEGORIES = [
  { value: "general", label: "General", color: "bg-green-100 text-green-700 border-green-200" },
  { value: "deluxe", label: "Deluxe", color: "bg-amber-100 text-amber-700 border-amber-200" },
  { value: "international", label: "International", color: "bg-blue-100 text-blue-700 border-blue-200" },
];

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
    type: "boys",
    category: "general",
  });
  const [editFormData, setEditFormData] = useState({
    name: "",
    address: "",
    capacity: "",
    type: "boys",
    category: "general",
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
    try {
      // Single query with aggregated room count (fixes N+1 problem)
      const { data: hostelsData, error } = await supabase
        .from("hostels")
        .select(`
          *,
          rooms(count)
        `)
        .order("created_at", { ascending: false });

      if (error) {
        toast({
          title: "Error",
          description: "Failed to load hostels",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      if (hostelsData) {
        // Map the aggregated count to roomCount property
        const formattedHostels = hostelsData.map((hostel: any) => ({
          ...hostel,
          roomCount: hostel.rooms?.[0]?.count || 0,
          rooms: undefined, // Remove the rooms property after extracting count
        }));

        setHostels(formattedHostels);
      }
    } catch (error) {
      console.error("Error fetching hostels:", error);
      toast({
        title: "Error",
        description: "An error occurred while loading hostels",
        variant: "destructive",
      });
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
      type: formData.type,
      category: formData.category,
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
    setFormData({ name: "", address: "", capacity: "", type: "boys", category: "general" });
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
        type: editFormData.type,
        category: editFormData.category,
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
      type: hostel.type,
      category: hostel.category || "general",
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
      <div className="container mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8 max-w-7xl">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 sm:gap-4 mb-4 sm:mb-6">
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground flex items-center gap-2">
              <Building2 className="h-6 w-6 sm:h-8 sm:h-8 flex-shrink-0" />
              <span className="truncate">Hostel Management</span>
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground mt-1">
              Create and manage hostels, then add rooms inside each hostel
            </p>
          </div>
          <Button
            onClick={() => setShowForm(!showForm)}
            className="w-full sm:w-auto touch-manipulation"
          >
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
                <div>
                  <Label>Hostel Type</Label>
                  <div className="flex flex-wrap gap-3 sm:gap-4 mt-2">
                    {["boys", "girls", "co-ed"].map((type) => (
                      <div key={type} className="flex items-center space-x-2">
                        <input
                          type="radio"
                          id={`type-${type}`}
                          name="hostelType"
                          value={type}
                          checked={formData.type === type}
                          onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                          className="accent-primary"
                        />
                        <Label htmlFor={`type-${type}`} className="capitalize cursor-pointer">{type}</Label>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <Label>Hostel Category</Label>
                  <div className="flex flex-wrap gap-3 sm:gap-4 mt-2">
                    {HOSTEL_CATEGORIES.map((cat) => (
                      <div key={cat.value} className="flex items-center space-x-2">
                        <input
                          type="radio"
                          id={`category-${cat.value}`}
                          name="hostelCategory"
                          value={cat.value}
                          checked={formData.category === cat.value}
                          onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                          className="accent-primary"
                        />
                        <Label htmlFor={`category-${cat.value}`} className="cursor-pointer">{cat.label}</Label>
                      </div>
                    ))}
                  </div>
                </div>
                <Button type="submit" className="w-full touch-manipulation">
                  Create Hostel
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
              <Card key={hostel.id} className="shadow-card hover:shadow-glow transition-all touch-manipulation">
                <CardContent className="pt-4 sm:pt-6">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
                        <h3 className="font-bold text-base sm:text-lg break-words">{hostel.name}</h3>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full uppercase font-bold border flex-shrink-0 ${hostel.type === 'girls' ? 'bg-pink-100 text-pink-600 border-pink-200' :
                          hostel.type === 'boys' ? 'bg-blue-100 text-blue-600 border-blue-200' :
                            'bg-purple-100 text-purple-600 border-purple-200'
                          }`}>
                          {hostel.type}
                        </span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full uppercase font-bold border flex-shrink-0 ${HOSTEL_CATEGORIES.find(c => c.value === hostel.category)?.color || 'bg-green-100 text-green-700 border-green-200'
                          }`}>
                          {hostel.category || 'general'}
                        </span>
                      </div>
                    </div>
                    <div className="space-y-2 text-xs sm:text-sm">
                      {hostel.address && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <MapPin className="h-4 w-4 flex-shrink-0" />
                          <span className="break-words">{hostel.address}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Users className="h-4 w-4 flex-shrink-0" />
                        Capacity: {hostel.capacity}
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Home className="h-4 w-4 flex-shrink-0" />
                        Rooms: {hostel.roomCount}
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2">
                      <Button
                        variant="default"
                        size="sm"
                        className="flex-1 touch-manipulation min-h-[44px]"
                        onClick={() => navigate(`/admin/hostels/${hostel.id}`)}
                      >
                        Manage Rooms
                        <ArrowRight className="w-4 h-4 ml-1" />
                      </Button>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDialog(hostel)}
                          className="flex-1 sm:flex-initial touch-manipulation min-h-[44px]"
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              className="flex-1 sm:flex-initial text-destructive touch-manipulation min-h-[44px]"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent className="max-w-[95vw] sm:max-w-[425px]">
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Hostel?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to delete {hostel.name}? This will also delete all rooms in this hostel. This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter className="flex-col-reverse sm:flex-row gap-2">
                              <AlertDialogCancel className="w-full sm:w-auto">Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDelete(hostel.id)}
                                className="w-full sm:w-auto bg-destructive text-destructive-foreground"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Edit Hostel Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="max-w-[95vw] sm:max-w-[425px]">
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
              <div className="space-y-2">
                <Label>Hostel Category</Label>
                <div className="flex flex-wrap gap-3 sm:gap-4">
                  {HOSTEL_CATEGORIES.map((cat) => (
                    <div key={cat.value} className="flex items-center space-x-2">
                      <input
                        type="radio"
                        id={`edit-category-${cat.value}`}
                        name="editHostelCategory"
                        value={cat.value}
                        checked={editFormData.category === cat.value}
                        onChange={(e) => setEditFormData({ ...editFormData, category: e.target.value })}
                        className="accent-primary"
                      />
                      <Label htmlFor={`edit-category-${cat.value}`} className="cursor-pointer">{cat.label}</Label>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditDialogOpen(false)}
                  className="w-full sm:w-auto"
                >
                  Cancel
                </Button>
                <Button type="submit" className="w-full sm:w-auto">Save Changes</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
