import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { User as UserIcon, Mail, Phone, Building2, Building } from "lucide-react";
import { User } from "@supabase/supabase-js";

interface Profile {
    full_name: string;
    email: string;
    phone: string;
    department: string;
    hostel_id: string | null;
    hostels?: { name: string } | null;
}

const WardenProfile = () => {
    const navigate = useNavigate();
    const [user, setUser] = useState<User | null>(null);
    const [profile, setProfile] = useState<Profile>({
        full_name: "",
        email: "",
        phone: "",
        department: "",
        hostel_id: null,
    });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        checkAuthAndFetchProfile();
    }, []);

    const checkAuthAndFetchProfile = async () => {
        const { data: { session } } = await supabase.auth.getSession();

        if (!session) {
            navigate("/auth");
            return;
        }

        setUser(session.user);

        try {
            const { data: roleData } = await supabase
                .from("user_roles")
                .select("role")
                .eq("user_id", session.user.id)
                .single();

            if (roleData?.role !== "warden") {
                navigate("/dashboard");
                return;
            }

            const { data, error } = await supabase
                .from("profiles")
                .select("*, hostels(name)")
                .eq("id", session.user.id)
                .single();

            if (error) throw error;

            if (data) {
                setProfile({
                    full_name: data.full_name || "",
                    email: data.email || "",
                    phone: data.phone || "",
                    department: data.department || "",
                    hostel_id: data.hostel_id,
                    hostels: data.hostels,
                });
            }
        } catch (error: any) {
            console.error("Error loading profile:", error);
            toast.error("Error loading profile data");
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);

        try {
            if (!user) return;

            const { error } = await supabase
                .from("profiles")
                .update({
                    full_name: profile.full_name,
                    phone: profile.phone,
                    department: profile.department,
                })
                .eq("id", user.id);

            if (error) throw error;

            toast.success("Profile updated successfully");
        } catch (error: any) {
            toast.error(error.message || "Error updating profile");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <Layout>
                <div className="flex items-center justify-center min-h-[60vh]">
                    <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
                        <p className="mt-4 text-muted-foreground">Loading profile...</p>
                    </div>
                </div>
            </Layout>
        );
    }

    return (
        <Layout>
            <div className="container mx-auto px-4 py-8 max-w-3xl">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                    <div>
                        <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
                            <UserIcon className="w-8 h-8 text-primary" />
                            My Profile
                        </h1>
                        <p className="text-muted-foreground">Warden Account Settings</p>
                    </div>
                    <div className="mt-2 md:mt-0">
                        <Badge className="bg-blue-500 hover:bg-blue-600"><Building className="w-3 h-3 mr-1" /> Warden</Badge>
                    </div>
                </div>

                <div className="grid gap-6">
                    <Card className="shadow-md border-t-4 border-t-primary">
                        <CardHeader>
                            <CardTitle>Personal Information</CardTitle>
                            <CardDescription>Update your basic profile details</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleSave} className="space-y-6">
                                <div className="grid md:grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <Label htmlFor="full_name">Full Name</Label>
                                        <div className="relative">
                                            <UserIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                            <Input
                                                id="full_name"
                                                value={profile.full_name}
                                                onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                                                placeholder="Enter your full name"
                                                className="pl-10"
                                                required
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="email">Email Address</Label>
                                        <div className="relative">
                                            <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                            <Input
                                                id="email"
                                                type="email"
                                                value={profile.email}
                                                className="pl-10 bg-muted/50 font-medium text-muted-foreground"
                                                disabled
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="phone">Phone Number</Label>
                                        <div className="relative">
                                            <Phone className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                            <Input
                                                id="phone"
                                                type="tel"
                                                value={profile.phone}
                                                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                                                placeholder="Enter your phone number"
                                                className="pl-10"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="department">Department / Office</Label>
                                        <div className="relative">
                                            <Building2 className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                            <Input
                                                id="department"
                                                value={profile.department}
                                                onChange={(e) => setProfile({ ...profile, department: e.target.value })}
                                                placeholder="e.g. Administration"
                                                className="pl-10"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {profile.hostels && (
                                    <div className="mt-6 p-4 bg-blue-50/50 border border-blue-100 rounded-lg">
                                        <h3 className="font-semibold text-blue-900 flex items-center gap-2 mb-2">
                                            <Building className="w-4 h-4" /> Assigned Hostel
                                        </h3>
                                        <p className="text-blue-700">You are currently assigned as the warden for <strong>{profile.hostels.name}</strong>.</p>
                                    </div>
                                )}

                                <div className="flex justify-end pt-4 border-t mt-6">
                                    <Button
                                        type="submit"
                                        disabled={saving}
                                        className="w-full sm:w-auto min-w-[140px]"
                                    >
                                        {saving ? "Saving Changes..." : "Save Changes"}
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </Layout>
    );
};

export default WardenProfile;
