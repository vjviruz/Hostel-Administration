
import { useState, useEffect } from "react";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, User as UserIcon, BedDouble, Building2, Users, Phone, Mail } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

interface RoomDetails {
    id: string;
    room_number: string;
    floor: number;
    type?: string; // Make optional as it might be missing
    capacity: number;
    occupied_count: number;
    hostels: {
        name: string;
    };
}

interface Roommate {
    id: string;
    full_name: string;
    email: string;
    phone: string;
    department: string;
    year?: number; // It is likely 'year' in DB, not course_year
}

const MyRoom = () => {
    const [loading, setLoading] = useState(true);
    const [room, setRoom] = useState<RoomDetails | null>(null);
    const [roommates, setRoommates] = useState<Roommate[]>([]);
    const [hasRoom, setHasRoom] = useState(false);

    useEffect(() => {
        fetchRoomDetails();
    }, []);

    const fetchRoomDetails = async () => {
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) return;

            // 1. Get student's room_id
            const { data: student, error: studentError } = await supabase
                .from("students")
                .select("room_id")
                .eq("user_id", session.user.id)
                .single();

            if (studentError) throw studentError;

            if (!student?.room_id) {
                setHasRoom(false);
                setLoading(false);
                return;
            }

            setHasRoom(true);

            // 2. Get Room Details
            const { data: roomData, error: roomError } = await supabase
                .from("rooms")
                .select("*, hostels(name)")
                .eq("id", student.room_id)
                .single();

            if (roomError) throw roomError;
            setRoom(roomData);

            // 3. Get Roommates
            const { data: roommatesData, error: roommatesError } = await supabase
                .from("students")
                .select("*")
                .eq("room_id", student.room_id)
                .neq("id", session.user.id); // Exclude self

            if (roommatesError) throw roommatesError;
            setRoommates(roommatesData || []);

        } catch (error) {
            console.error("Error fetching room details:", error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <Layout>
                <div className="flex h-[80vh] items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
            </Layout>
        );
    }

    if (!hasRoom) {
        return (
            <Layout>
                <div className="container mx-auto p-6">
                    <Card className="text-center p-12">
                        <div className="flex justify-center mb-4">
                            <BedDouble className="h-16 w-16 text-muted-foreground" />
                        </div>
                        <h2 className="text-2xl font-bold mb-2">No Room Assigned</h2>
                        <p className="text-muted-foreground">You have not been assigned a room yet. Please contact the warden.</p>
                    </Card>
                </div>
            </Layout>
        );
    }

    return (
        <Layout>
            <div className="container mx-auto p-6 space-y-8">
                <div>
                    <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
                        <BedDouble className="h-8 w-8 text-primary" />
                        My Room
                    </h1>
                    <p className="text-muted-foreground">Details about your room and roommates</p>
                </div>

                {/* Room Info Card */}
                <div className="grid gap-6 md:grid-cols-2">
                    <Card className="md:col-span-2 bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-100">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Building2 className="h-5 w-5 text-blue-600" />
                                Room Details
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
                            <div className="p-4 bg-white rounded-lg shadow-sm border">
                                <p className="text-sm font-medium text-muted-foreground">Hostel</p>
                                <p className="text-xl font-bold text-blue-700">{room?.hostels?.name}</p>
                            </div>
                            <div className="p-4 bg-white rounded-lg shadow-sm border">
                                <p className="text-sm font-medium text-muted-foreground">Room Number</p>
                                <p className="text-xl font-bold text-blue-700">{room?.room_number}</p>
                            </div>
                            <div className="p-4 bg-white rounded-lg shadow-sm border">
                                <p className="text-sm font-medium text-muted-foreground">Floor</p>
                                <p className="text-xl font-bold text-blue-700">{room?.floor === 0 ? "Ground" : room?.floor}</p>
                            </div>
                            <div className="p-4 bg-white rounded-lg shadow-sm border">
                                <p className="text-sm font-medium text-muted-foreground">Type</p>
                                <p className="text-xl font-bold text-blue-700">{room?.type || "Standard"}</p>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Roommates Section */}
                <div>
                    <h2 className="text-2xl font-semibold mb-4 flex items-center gap-2">
                        <Users className="h-6 w-6 text-primary" />
                        Roommates ({roommates.length})
                    </h2>

                    {roommates.length === 0 ? (
                        <Card className="p-8 text-center bg-gray-50 border-dashed">
                            <p className="text-muted-foreground">You don't have any roommates yet.</p>
                        </Card>
                    ) : (
                        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                            {roommates.map((student) => (
                                <Card key={student.id} className="overflow-hidden hover:shadow-md transition-shadow">
                                    <div className="h-2 bg-primary/80" />
                                    <CardHeader className="pb-2">
                                        <div className="flex items-start justify-between">
                                            <div className="flex items-center gap-3">
                                                <Avatar className="h-10 w-10 border-2 border-primary/10">
                                                    <AvatarFallback className="bg-primary/5 text-primary">
                                                        {student.full_name.substring(0, 2).toUpperCase()}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div>
                                                    <CardTitle className="text-lg">{student.full_name}</CardTitle>
                                                    <CardDescription className="uppercase text-xs font-semibold tracking-wider">
                                                        {student.department}
                                                    </CardDescription>
                                                </div>
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="space-y-3 pt-4">
                                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                            <Mail className="h-4 w-4" />
                                            <span className="truncate">{student.email}</span>
                                        </div>
                                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                            <Phone className="h-4 w-4" />
                                            <span>{student.phone}</span>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </Layout>
    );
};

export default MyRoom;
