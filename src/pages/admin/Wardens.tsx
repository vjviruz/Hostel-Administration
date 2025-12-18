import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Shield, Mail, Phone, Building, Pencil, Trash2, User, Copy, Check } from "lucide-react";

interface Warden {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  department: string;
  address: string | null;
  photo_url: string | null;
  hostel_id: string | null;
  hostels?: { name: string } | null;
}

export default function Wardens() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [wardens, setWardens] = useState<Warden[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingWarden, setEditingWarden] = useState<Warden | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [wardenToDelete, setWardenToDelete] = useState<Warden | null>(null);
  const [hostels, setHostels] = useState<any[]>([]);
  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    phone: "",
    address: "",
    hostel_id: "",
    password: "",
  });
  const [createdCredentials, setCreatedCredentials] = useState<{
    email: string;
    password: string;
    hostelName: string;
    wardenName: string;
  } | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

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

    fetchWardens();
  };

  const fetchWardens = async () => {
    const { data: wardenRoles } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "warden");

    if (wardenRoles && wardenRoles.length > 0) {
      const wardenIds = wardenRoles.map((r) => r.user_id);
      const { data, error } = await supabase
        .from("profiles")
        .select("*, hostels(name)")
        .in("id", wardenIds);

      if (!error && data) {
        setWardens(data);
      }
    } else {
      setWardens([]);
    }
    setLoading(false);
  };

  const fetchHostels = async () => {
    const { data } = await supabase
      .from("hostels")
      .select("*")
      .order("name");

    setHostels(data || []);
  };

  useEffect(() => {
    fetchHostels();
  }, []);

  const resetForm = () => {
    setFormData({
      full_name: "",
      email: "",
      phone: "",
      address: "",
      hostel_id: "",
      password: "",
    });
    setEditingWarden(null);
    setShowForm(false);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      toast({
        title: "Invalid Email",
        description: "Please enter a valid email address",
        variant: "destructive",
      });
      return;
    }

    // Save current admin session before creating new user
    const { data: { session: adminSession } } = await supabase.auth.getSession();

    // Create auth user
    const { data: authData, error: signUpError } = await supabase.auth.signUp({
      email: formData.email,
      password: formData.password,
      options: {
        data: {
          full_name: formData.full_name,
          phone: formData.phone,
          address: formData.address,
          department: "Warden",
        },
        emailRedirectTo: `${window.location.origin}/dashboard`,
      },
    });

    // Immediately restore admin session
    if (adminSession) {
      await supabase.auth.setSession({
        access_token: adminSession.access_token,
        refresh_token: adminSession.refresh_token,
      });
    }

    if (signUpError) {
      toast({
        title: "Error",
        description: signUpError.message,
        variant: "destructive",
      });
      return;
    }

    if (authData.user) {
      // Add warden role
      const { error: roleError } = await supabase.from("user_roles").insert({
        user_id: authData.user.id,
        role: "warden",
      });

      if (roleError) {
        toast({
          title: "Error",
          description: "Failed to assign warden role: " + roleError.message,
          variant: "destructive",
        });
        return;
      }

      // Update profile with hostel_id - use upsert in case profile doesn't exist yet
      const hostelName = hostels.find(h => h.id === formData.hostel_id)?.name || "Assigned Hostel";

      if (formData.hostel_id) {
        const { error: profileError } = await supabase
          .from("profiles")
          .upsert({
            id: authData.user.id,
            email: formData.email,
            full_name: formData.full_name,
            phone: formData.phone,
            hostel_id: formData.hostel_id,
            address: formData.address,
            department: "Warden",
          }, { onConflict: 'id' });

        if (profileError) {
          console.error("Profile update error:", profileError);
          toast({
            title: "Warning",
            description: "Warden created but hostel assignment failed. Please edit to assign hostel.",
            variant: "destructive",
          });
        }
      }

      // Send email notification to warden (will work once Resend is set up)
      try {
        await supabase.functions.invoke("send-warden-email", {
          body: {
            to: formData.email,
            wardenName: formData.full_name,
            hostelName: hostelName,
            password: formData.password,
          },
        });
        console.log("Warden email sent successfully");
      } catch (emailError) {
        console.error("Email notification failed:", emailError);
        // Email is optional, continue even if it fails
      }

      // Show credentials dialog
      setCreatedCredentials({
        email: formData.email,
        password: formData.password,
        hostelName: hostelName,
        wardenName: formData.full_name,
      });

      toast({
        title: "Success",
        description: "Warden account created successfully!",
      });

      resetForm();
      fetchWardens();
    }
  };

  const handleEdit = (warden: Warden) => {
    setEditingWarden(warden);
    setFormData({
      full_name: warden.full_name || "",
      email: warden.email || "",
      phone: warden.phone || "",
      address: warden.address || "",
      hostel_id: warden.hostel_id || "",
      password: "",
    });
    setShowForm(true);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!editingWarden) return;

    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: formData.full_name,
        phone: formData.phone,
        address: formData.address,
        hostel_id: formData.hostel_id || null,
      })
      .eq("id", editingWarden.id);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to update warden details",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Success",
      description: "Warden details updated successfully",
    });

    resetForm();
    fetchWardens();
  };

  const handleDeleteClick = (warden: Warden) => {
    setWardenToDelete(warden);
    setDeleteDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!wardenToDelete) return;

    try {
      // Remove warden role
      const { error: roleError } = await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", wardenToDelete.id)
        .eq("role", "warden");

      if (roleError) {
        console.error("Role delete error:", roleError);
        throw roleError;
      }

      // Delete profile
      await supabase
        .from("profiles")
        .delete()
        .eq("id", wardenToDelete.id);

      // Delete user from auth.users completely using edge function
      try {
        const { error: deleteError } = await supabase.functions.invoke("delete-user", {
          body: { userId: wardenToDelete.id },
        });

        if (deleteError) {
          console.error("Auth user delete error:", deleteError);
        }
      } catch (authDeleteError) {
        console.error("Failed to delete auth user:", authDeleteError);
      }

      toast({
        title: "Success",
        description: "Warden deleted permanently",
      });

      setDeleteDialogOpen(false);
      setWardenToDelete(null);
      fetchWardens();
    } catch (error: any) {
      console.error("Delete error:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to delete warden",
        variant: "destructive",
      });
    }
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
              <Shield className="h-8 w-8" />
              Warden Management
            </h1>
            <p className="text-muted-foreground mt-1">
              Create and manage warden accounts
            </p>
          </div>
          <Button onClick={() => {
            if (showForm) {
              resetForm();
            } else {
              setShowForm(true);
            }
          }}>
            {showForm ? "Cancel" : "Create Warden"}
          </Button>
        </div>

        {showForm && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>{editingWarden ? "Edit Warden" : "Create Warden Account"}</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={editingWarden ? handleUpdate : handleCreate} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="full_name">Full Name*</Label>
                    <Input
                      id="full_name"
                      value={formData.full_name}
                      onChange={(e) =>
                        setFormData({ ...formData, full_name: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="email">Email*</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) =>
                        setFormData({ ...formData, email: e.target.value })
                      }
                      required
                      disabled={!!editingWarden}
                    />
                    {editingWarden && (
                      <p className="text-xs text-muted-foreground mt-1">Email cannot be changed</p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="phone">Phone Number*</Label>
                    <Input
                      id="phone"
                      value={formData.phone}
                      onChange={(e) =>
                        setFormData({ ...formData, phone: e.target.value })
                      }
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
                    />
                  </div>
                  <div>
                    <Label htmlFor="hostel_id">Hostel Assigned To*</Label>
                    <select
                      id="hostel_id"
                      value={formData.hostel_id}
                      onChange={(e) =>
                        setFormData({ ...formData, hostel_id: e.target.value })
                      }
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      required
                    >
                      <option value="">Select Hostel</option>
                      {hostels.map((hostel) => (
                        <option key={hostel.id} value={hostel.id}>
                          {hostel.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  {!editingWarden && (
                    <div className="col-span-2">
                      <Label htmlFor="password">Password*</Label>
                      <Input
                        id="password"
                        type="password"
                        value={formData.password}
                        onChange={(e) =>
                          setFormData({ ...formData, password: e.target.value })
                        }
                        minLength={6}
                        required
                      />
                      <p className="text-sm text-muted-foreground mt-1">
                        Minimum 6 characters. Warden will verify email before access.
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button type="submit" className="flex-1">
                    {editingWarden ? "Update Warden" : "Create Warden Account"}
                  </Button>
                  {editingWarden && (
                    <Button type="button" variant="outline" onClick={resetForm}>
                      Cancel Edit
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {wardens.length === 0 ? (
            <Card className="col-span-full">
              <CardContent className="pt-6 text-center text-muted-foreground">
                No wardens created yet
              </CardContent>
            </Card>
          ) : (
            wardens.map((warden) => (
              <Card key={warden.id} className="hover:shadow-md transition-shadow">
                <CardContent className="pt-6">
                  <div className="space-y-3">
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-2">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <User className="h-5 w-5 text-primary" />
                        </div>
                        <h3 className="font-bold text-lg">{warden.full_name}</h3>
                      </div>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(warden)}
                          title="Edit Warden"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteClick(warden)}
                          className="text-destructive hover:text-destructive"
                          title="Delete Warden"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Mail className="h-4 w-4" />
                        {warden.email}
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Phone className="h-4 w-4" />
                        {warden.phone || "No phone"}
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Building className="h-4 w-4" />
                        {warden.hostels?.name || "No hostel assigned"}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Delete Confirmation Dialog */}
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Warden</DialogTitle>
              <DialogDescription>
                Are you sure you want to remove <strong>{wardenToDelete?.full_name}</strong> as a warden?
                This will revoke their warden access to the system.
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-end gap-2 mt-4">
              <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleDelete}>
                Delete Warden
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Credentials Success Dialog */}
        <Dialog open={!!createdCredentials} onOpenChange={(open) => !open && setCreatedCredentials(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-center text-xl">🎉 Warden Created Successfully!</DialogTitle>
              <DialogDescription className="text-center">
                Share these credentials with {createdCredentials?.wardenName}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-700 font-medium mb-1">🏢 Assigned Hostel</p>
                <p className="text-lg font-bold text-blue-900">{createdCredentials?.hostelName}</p>
              </div>

              <div className="p-4 bg-gray-50 border rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Email</p>
                    <p className="font-mono font-medium">{createdCredentials?.email}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(createdCredentials?.email || "");
                      setCopiedField("email");
                      setTimeout(() => setCopiedField(null), 2000);
                    }}
                  >
                    {copiedField === "email" ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Password</p>
                    <p className="font-mono font-medium text-lg">{createdCredentials?.password}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(createdCredentials?.password || "");
                      setCopiedField("password");
                      setTimeout(() => setCopiedField(null), 2000);
                    }}
                  >
                    {copiedField === "password" ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <p className="text-xs text-center text-muted-foreground">
                ⚠️ Make sure to save these credentials. The password cannot be retrieved later.
              </p>

              <Button
                className="w-full"
                onClick={() => setCreatedCredentials(null)}
              >
                Done
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
