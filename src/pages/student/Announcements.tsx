import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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

export default function StudentAnnouncements() {
    const navigate = useNavigate();
    const { toast } = useToast();
    const [loading, setLoading] = useState(true);
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);
    const [searchQuery, setSearchQuery] = useState("");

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

        const isStudent = roles?.some((r) => r.role === "student");
        if (!isStudent) {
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
            if (data && data.length > 0) {
                markAsRead(data);
            }
        }
        setLoading(false);
    };

    const markAsRead = async (announcements: Announcement[]) => {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;

        const announcementIds = announcements.map(a => a.id);

        const { data: readData } = await supabase
            .from("announcement_reads" as any)
            .select("announcement_id")
            .eq("user_id", session.user.id)
            .in("announcement_id", announcementIds);

        const readIds = new Set(readData?.map((r: any) => r.announcement_id));
        const unreadIds = announcementIds.filter(id => !readIds.has(id));

        if (unreadIds.length === 0) return;

        const inserts = unreadIds.map(id => ({
            user_id: session.user.id,
            announcement_id: id
        }));

        const { error } = await supabase
            .from("announcement_reads" as any)
            .insert(inserts);

        if (error) {
            console.error("Failed to mark announcements as read:", error);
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
                <div className="mb-6 md:mb-8">
                    <h1 className="text-2xl sm:text-3xl font-bold text-foreground flex items-center gap-2">
                        <Megaphone className="h-6 w-6 sm:h-8 sm:w-8 flex-shrink-0" />
                        <span className="truncate">Announcements</span>
                    </h1>
                    <p className="text-sm sm:text-base text-muted-foreground mt-1">
                        Latest news and updates
                    </p>
                </div>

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
