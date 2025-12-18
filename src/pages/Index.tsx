import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { User } from "@supabase/supabase-js";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import heroImage from "@/assets/hostel-hero.jpg";
import facilitiesImage from "@/assets/hostel-facilities.jpg";
import {
  Wifi,
  UtensilsCrossed,
  Shirt,
  Dumbbell,
  BookOpen,
  Shield,
  Users,
  Home,
  Bell,
  FileText,
  ArrowRight
} from "lucide-react";

const Index = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [stats, setStats] = useState({
    totalRooms: 0,
    occupancy: 0,
    activeNotices: 0,
    leaveRequests: 0,
  });

  useEffect(() => {
    checkAuth();
    fetchStats();

    // Set up real-time updates for metrics
    const roomsChannel = supabase
      .channel('rooms-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'rooms'
        },
        () => fetchStats()
      )
      .subscribe();

    const announcementsChannel = supabase
      .channel('announcements-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'announcements'
        },
        () => fetchStats()
      )
      .subscribe();

    const leavesChannel = supabase
      .channel('leaves-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'leaves'
        },
        () => fetchStats()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(roomsChannel);
      supabase.removeChannel(announcementsChannel);
      supabase.removeChannel(leavesChannel);
    };
  }, []);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    setUser(session?.user ?? null);

    // If user is logged in, redirect to dashboard
    if (session) {
      navigate("/dashboard");
    }
  };

  const fetchStats = async () => {
    const { count: roomCount } = await supabase
      .from("rooms")
      .select("*", { count: "exact", head: true });

    const { data: rooms } = await supabase
      .from("rooms")
      .select("occupied_count, capacity");

    let totalCapacity = 0;
    let totalOccupied = 0;

    rooms?.forEach((room) => {
      totalCapacity += room.capacity;
      totalOccupied += room.occupied_count;
    });

    const occupancyRate = totalCapacity > 0 ? Math.round((totalOccupied / totalCapacity) * 100) : 0;

    const { count: noticeCount } = await supabase
      .from("announcements")
      .select("*", { count: "exact", head: true })
      .or("expires_at.is.null,expires_at.gt.now()");

    const { count: leaveCount } = await supabase
      .from("leaves")
      .select("*", { count: "exact", head: true })
      .eq("status", "pending");

    setStats({
      totalRooms: roomCount || 0,
      occupancy: occupancyRate,
      activeNotices: noticeCount || 0,
      leaveRequests: leaveCount || 0,
    });
  };

  const facilities = [
    { icon: Wifi, name: "High-Speed Wi-Fi", description: "24/7 internet connectivity" },
    { icon: UtensilsCrossed, name: "Mess Facility", description: "Nutritious meals daily" },
    { icon: Shirt, name: "Laundry Service", description: "Regular cleaning service" },
    { icon: Dumbbell, name: "Gym & Sports", description: "Fitness facilities" },
    { icon: BookOpen, name: "Study Rooms", description: "Quiet study spaces" },
    { icon: Shield, name: "24/7 Security", description: "Safe environment" },
  ];

  return (
    <Layout>
      {/* Hero Section */}
      <section className="relative h-[600px] flex items-center justify-center overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${heroImage})` }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-primary/80 to-secondary/80" />
        </div>

        <div className="relative z-10 container mx-auto px-4 text-center text-white">
          <h1 className="text-5xl md:text-6xl font-bold mb-6 animate-fade-in">
            Welcome to Our Hostel
          </h1>
          <p className="text-xl md:text-2xl mb-8 max-w-2xl mx-auto">
            Your home away from home with modern facilities and a vibrant community
          </p>
          <div className="flex gap-4 justify-center flex-wrap">
            <Button
              size="lg"
              onClick={() => navigate("/auth")}
              className="bg-white text-primary hover:bg-white/90 shadow-lg"
            >
              Sign In
              <ArrowRight className="ml-2 w-5 h-5" />
            </Button>
          </div>
        </div>
      </section>

      {/* Live Metrics Section */}
      <section className="py-16 bg-gradient-card">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-12">Live Metrics</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card className="shadow-card hover:shadow-glow transition-all">
              <CardContent className="pt-6 text-center">
                <div className="w-16 h-16 bg-gradient-primary rounded-full flex items-center justify-center mx-auto mb-4">
                  <Home className="w-8 h-8 text-white" />
                </div>
                <div className="text-3xl font-bold text-primary mb-2">{stats.totalRooms}</div>
                <p className="text-muted-foreground">Total Rooms</p>
              </CardContent>
            </Card>

            <Card className="shadow-card hover:shadow-glow transition-all">
              <CardContent className="pt-6 text-center">
                <div className="w-16 h-16 bg-gradient-secondary rounded-full flex items-center justify-center mx-auto mb-4">
                  <Users className="w-8 h-8 text-white" />
                </div>
                <div className="text-3xl font-bold text-secondary mb-2">{stats.occupancy}%</div>
                <p className="text-muted-foreground">Occupancy Rate</p>
              </CardContent>
            </Card>

            <Card className="shadow-card hover:shadow-glow transition-all">
              <CardContent className="pt-6 text-center">
                <div className="w-16 h-16 bg-gradient-accent rounded-full flex items-center justify-center mx-auto mb-4">
                  <Bell className="w-8 h-8 text-white" />
                </div>
                <div className="text-3xl font-bold text-accent mb-2">{stats.activeNotices}</div>
                <p className="text-muted-foreground">Active Notices</p>
              </CardContent>
            </Card>

            <Card className="shadow-card hover:shadow-glow transition-all">
              <CardContent className="pt-6 text-center">
                <div className="w-16 h-16 bg-gradient-to-br from-warning to-warning/70 rounded-full flex items-center justify-center mx-auto mb-4">
                  <FileText className="w-8 h-8 text-white" />
                </div>
                <div className="text-3xl font-bold text-warning mb-2">{stats.leaveRequests}</div>
                <p className="text-muted-foreground">Pending Leaves</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Facilities Section */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4">Hostel Facilities</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              We provide world-class amenities to ensure your comfort and convenience
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8 mb-12">
            <div className="rounded-2xl overflow-hidden shadow-lg">
              <img
                src={facilitiesImage}
                alt="Hostel Facilities"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {facilities.map((facility, index) => (
                <Card key={index} className="shadow-card hover:shadow-glow transition-all">
                  <CardContent className="pt-6">
                    <div className="w-12 h-12 bg-gradient-primary rounded-lg flex items-center justify-center mb-4">
                      <facility.icon className="w-6 h-6 text-white" />
                    </div>
                    <h3 className="font-semibold mb-2">{facility.name}</h3>
                    <p className="text-sm text-muted-foreground">{facility.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section className="py-16 bg-gradient-hero text-white">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-8">Get In Touch</h2>
          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <div>
              <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                  <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
                </svg>
              </div>
              <h3 className="font-semibold mb-2">Email</h3>
              <p className="text-white/90">hostel@college.edu</p>
            </div>

            <div>
              <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z" />
                </svg>
              </div>
              <h3 className="font-semibold mb-2">Phone</h3>
              <p className="text-white/90">+91 1234567890</p>
            </div>

            <div>
              <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                </svg>
              </div>
              <h3 className="font-semibold mb-2">Location</h3>
              <p className="text-white/90">College Campus, City</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <Card className="bg-gradient-card shadow-xl">
            <CardContent className="py-12 text-center">
              <h2 className="text-3xl font-bold mb-4">Already a Member?</h2>
              <p className="text-muted-foreground mb-8 max-w-xl mx-auto">
                Sign in to access your hostel dashboard and manage your stay
              </p>
              <Button size="lg" onClick={() => navigate("/auth")}>
                Sign In
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>
    </Layout>
  );
};

export default Index;
