import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Megaphone, Search, Calendar } from "lucide-react";
import { format } from "date-fns";

interface Announcement {
    id: string;
    title: string;
    content: string;
    priority: string;
    expires_at: string | null;
    created_at: string;
    created_by: string;
}

export default function WardenAnnouncements() {
    const navigate = useNavigate();
    const { toast } = useToast();
    const [loading, setLoading] = useState(true);
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState({
        title: "",
        content: "",
        priority: "normal",
        expires_at: "",
    });

    useEffect(() => {
        checkAuth();

        const channelName = `announcements-changes-${Math.random()}`;
        const channel = supabase
            .channel(channelName)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "announcements",
                },
                () => {
                    fetchAnnouncements();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel).catch(() => { });
        };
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

        fetchAnnouncements();
    };

    const fetchAnnouncements = async () => {
        const { data, error } = await supabase
            .from("announcements")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            toast({
                title: "Error",
                description: "Failed to fetch announcements",
                variant: "destructive",
            });
        } else {
            setAnnouncements(data || []);
        }
        setLoading(false);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;

        const { error } = await supabase.from("announcements").insert({
            ...formData,
            created_by: session.user.id,
            expires_at: formData.expires_at || null,
        });

        if (error) {
            toast({
                title: "Error",
                description: "Failed to create announcement",
                variant: "destructive",
            });
        } else {
            toast({
                title: "Success",
                description: "Announcement posted successfully",
            });
            setShowForm(false);
            setFormData({
                title: "",
                content: "",
                priority: "normal",
                expires_at: "",
            });
        }
    };

    const filteredAnnouncements = announcements.filter(
        (a) =>
            a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            a.content.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const getPriorityColor = (priority: string) => {
        switch (priority) {
            case "urgent":
                return "destructive";
            case "high":
                return "default";
            default:
                return "secondary";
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
            <div className="container mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8 max-w-7xl">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 sm:gap-4 mb-4 sm:mb-6">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-bold text-foreground flex items-center gap-2">
                            <Megaphone className="h-6 w-6 sm:h-8 sm:w-8 flex-shrink-0" />
                            <span className="truncate">Announcements (Warden)</span>
                        </h1>
                        <p className="text-sm sm:text-base text-muted-foreground mt-1">
                            Post notices for your students
                        </p>
                    </div>
                    <Button
                        onClick={() => setShowForm(!showForm)}
                        className="w-full sm:w-auto touch-manipulation"
                    >
                        {showForm ? "Cancel" : "New Announcement"}
                    </Button>
                </div>

                {showForm && (
                    <Card className="mb-6">
                        <CardHeader>
                            <CardTitle>Create Announcement</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <Label htmlFor="title">Title*</Label>
                                    <Input
                                        id="title"
                                        value={formData.title}
                                        onChange={(e) =>
                                            setFormData({ ...formData, title: e.target.value })
                                        }
                                        required
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="content">Content*</Label>
                                    <Textarea
                                        id="content"
                                        value={formData.content}
                                        onChange={(e) =>
                                            setFormData({ ...formData, content: e.target.value })
                                        }
                                        rows={5}
                                        required
                                    />
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                                    <div>
                                        <Label htmlFor="priority">Priority</Label>
                                        <select
                                            id="priority"
                                            value={formData.priority}
                                            onChange={(e) =>
                                                setFormData({ ...formData, priority: e.target.value })
                                            }
                                            className="w-full rounded-md border border-input bg-background px-3 py-2"
                                        >
                                            <option value="normal">Normal</option>
                                            <option value="high">High</option>
                                            <option value="urgent">Urgent</option>
                                        </select>
                                    </div>
                                    <div>
                                        <Label htmlFor="expires_at">Expiry Date (Optional)</Label>
                                        <Input
                                            id="expires_at"
                                            type="date"
                                            value={formData.expires_at}
                                            onChange={(e) =>
                                                setFormData({ ...formData, expires_at: e.target.value })
                                            }
                                        />
                                    </div>
                                </div>
                                <Button type="submit" className="w-full touch-manipulation">
                                    Post Announcement
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                )}

                <Card className="mb-4">
                    <CardContent className="pt-6">
                        <div className="relative">
                            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search announcements..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="pl-10"
                            />
                        </div>
                    </CardContent>
                </Card>

                <div className="grid gap-4">
                    {filteredAnnouncements.length === 0 ? (
                        <Card>
                            <CardContent className="pt-6 text-center text-muted-foreground">
                                No announcements available
                            </CardContent>
                        </Card>
                    ) : (
                        filteredAnnouncements.map((announcement) => (
                            <Card key={announcement.id} className="hover:shadow-lg transition-shadow touch-manipulation">
                                <CardContent className="pt-4 sm:pt-6">
                                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3 mb-3 sm:mb-4">
                                        <div className="flex-1 min-w-0">
                                            <h3 className="text-lg sm:text-xl font-bold mb-2 break-words">{announcement.title}</h3>
                                            <Badge variant={getPriorityColor(announcement.priority)} className="text-xs">
                                                {announcement.priority.toUpperCase()}
                                            </Badge>
                                        </div>
                                    </div>
                                    <p className="text-sm sm:text-base text-muted-foreground whitespace-pre-wrap mb-3 sm:mb-4">
                                        {announcement.content}
                                    </p>
                                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-xs sm:text-sm text-muted-foreground">
                                        <div className="flex items-center gap-1">
                                            <Calendar className="h-3 w-3 sm:h-4 sm:w-4 flex-shrink-0" />
                                            {format(new Date(announcement.created_at), "MMM dd, yyyy")}
                                        </div>
                                        {announcement.expires_at && (
                                            <div>
                                                Expires: {format(new Date(announcement.expires_at), "MMM dd, yyyy")}
                                            </div>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        ))
                    )}
                </div>
            </div>
        </Layout>
    );
}
