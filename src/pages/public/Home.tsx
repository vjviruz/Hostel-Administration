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
  ArrowRight,
  Mail,
  Phone,
  MapPin
} from "lucide-react";
import { RunningAnnouncement } from "@/components/RunningAnnouncement";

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
    try {
      const { data, error } = await supabase.functions.invoke('get-public-stats');

      if (error) {
        console.error('Error fetching public stats:', error);
        return;
      }

      setStats({
        totalRooms: data.totalRooms || 0,
        occupancy: data.occupancy || 0,
        activeNotices: data.activeNotices || 0,
        leaveRequests: data.leaveRequests || 0,
      });
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  };

  const facilities = [
    { icon: Wifi, name: "High-Speed Wi-Fi", description: "24/7 internet connectivity" },
    { icon: UtensilsCrossed, name: "Mess Facility", description: "Nutritious meals daily" },
    { icon: Shirt, name: "Laundry Service", description: "Regular cleaning service" },
    { icon: Dumbbell, name: "Gym & Sports", description: "Fitness facilities" },
    { icon: BookOpen, name: "Study Rooms", description: "Quiet study spaces" },
    { icon: Shield, name: "24/7 Security", description: "Safe environment" },
  ];

  // ... inside the component ...
  return (
    <Layout>
      <RunningAnnouncement />
      {/* Hero Section */}
      <section className="relative min-h-[85vh] flex items-center justify-center overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${heroImage})` }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-primary/80 to-secondary/80" />
        </div>

        <div className="relative z-10 container mx-auto px-4 text-center text-white">
          <h1 className="text-3xl md:text-5xl lg:text-6xl font-bold mb-4 md:mb-6">
            Welcome to Our Hostel
          </h1>
          <p className="text-base md:text-xl mb-6 md:mb-8 max-w-2xl mx-auto px-2">
            Your home away from home with modern facilities and a vibrant community
          </p>
          <div className="flex gap-4 justify-center flex-wrap">
            <Button
              size="lg"
              onClick={() => navigate("/auth")}
              className="bg-white text-primary hover:bg-white/90 shadow-lg w-full sm:w-auto text-base"
            >
              Sign In
              <ArrowRight className="ml-2 w-5 h-5" />
            </Button>
          </div>
        </div>
      </section>

      {/* Live Metrics Section */}
      <section className="py-8 md:py-16 bg-gradient-card">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl md:text-3xl font-bold text-center mb-8 md:mb-12">Live Metrics</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
            <Card className="shadow-card hover:shadow-glow transition-all">
              <CardContent className="p-4 pt-6 md:p-6 text-center">
                <div className="w-12 h-12 md:w-16 md:h-16 bg-gradient-primary rounded-full flex items-center justify-center mx-auto mb-3 md:mb-4">
                  <Home className="w-6 h-6 md:w-8 md:h-8 text-white" />
                </div>
                <div className="text-2xl md:text-3xl font-bold text-primary mb-1 md:mb-2">{stats.totalRooms}</div>
                <p className="text-sm md:text-base text-muted-foreground">Total Rooms</p>
              </CardContent>
            </Card>

            <Card className="shadow-card hover:shadow-glow transition-all">
              <CardContent className="p-4 pt-6 md:p-6 text-center">
                <div className="w-12 h-12 md:w-16 md:h-16 bg-gradient-secondary rounded-full flex items-center justify-center mx-auto mb-3 md:mb-4">
                  <Users className="w-6 h-6 md:w-8 md:h-8 text-white" />
                </div>
                <div className="text-2xl md:text-3xl font-bold text-secondary mb-1 md:mb-2">{stats.occupancy}%</div>
                <p className="text-sm md:text-base text-muted-foreground">Occupancy Rate</p>
              </CardContent>
            </Card>

            <Card className="shadow-card hover:shadow-glow transition-all">
              <CardContent className="p-4 pt-6 md:p-6 text-center">
                <div className="w-12 h-12 md:w-16 md:h-16 bg-gradient-accent rounded-full flex items-center justify-center mx-auto mb-3 md:mb-4">
                  <Bell className="w-6 h-6 md:w-8 md:h-8 text-white" />
                </div>
                <div className="text-2xl md:text-3xl font-bold text-accent mb-1 md:mb-2">{stats.activeNotices}</div>
                <p className="text-sm md:text-base text-muted-foreground">Active Notices</p>
              </CardContent>
            </Card>


            <Card className="shadow-card hover:shadow-glow transition-all">
              <CardContent className="p-4 pt-6 md:p-6 text-center">
                <div className="w-12 h-12 md:w-16 md:h-16 bg-gradient-to-br from-warning to-warning/70 rounded-full flex items-center justify-center mx-auto mb-3 md:mb-4">
                  <FileText className="w-6 h-6 md:w-8 md:h-8 text-white" />
                </div>
                <div className="text-2xl md:text-3xl font-bold text-warning mb-1 md:mb-2">{stats.leaveRequests}</div>
                <p className="text-sm md:text-base text-muted-foreground">Pending Leaves</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Facilities Section */}
      <section className="py-8 md:py-16">
        <div className="container mx-auto px-4">
          <div className="text-center mb-8 md:mb-12">
            <h2 className="text-2xl md:text-3xl font-bold mb-3 md:mb-4">Hostel Facilities</h2>
            <p className="text-sm md:text-base text-muted-foreground max-w-2xl mx-auto px-2">
              We provide world-class amenities to ensure your comfort and convenience
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6 md:gap-8 mb-8 md:mb-12">
            <div className="rounded-2xl overflow-hidden shadow-lg h-full">
              <img
                src={facilitiesImage}
                alt="Hostel Facilities"
                className="w-full h-full object-cover aspect-video md:aspect-auto"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
              {facilities.map((facility, index) => (
                <Card key={index} className="shadow-card hover:shadow-glow transition-all">
                  <CardContent className="p-4 md:p-6">
                    <div className="w-10 h-10 md:w-12 md:h-12 bg-gradient-primary rounded-lg flex items-center justify-center mb-3 md:mb-4">
                      <facility.icon className="w-5 h-5 md:w-6 md:h-6 text-white" />
                    </div>
                    <h3 className="font-semibold mb-1 md:mb-2 text-sm md:text-base">{facility.name}</h3>
                    <p className="text-xs md:text-sm text-muted-foreground">{facility.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section className="py-8 md:py-16 bg-gradient-hero text-white">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-2xl md:text-3xl font-bold mb-6 md:mb-8">Get In Touch</h2>
          <div className="grid md:grid-cols-3 gap-6 md:gap-8 max-w-4xl mx-auto">
            <div>
              <div className="w-12 h-12 md:w-16 md:h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3 md:mb-4">
                <Mail className="w-6 h-6 md:w-8 md:h-8" />
              </div>
              <h3 className="font-semibold mb-1 md:mb-2 text-sm md:text-base">Email</h3>
              <p className="text-white/90 text-sm md:text-base">hostel@college.edu</p>
            </div>

            <div>
              <div className="w-12 h-12 md:w-16 md:h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3 md:mb-4">
                <Phone className="w-6 h-6 md:w-8 md:h-8" />
              </div>
              <h3 className="font-semibold mb-1 md:mb-2 text-sm md:text-base">Phone</h3>
              <p className="text-white/90 text-sm md:text-base">+91 1234567890</p>
            </div>

            <div>
              <div className="w-12 h-12 md:w-16 md:h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3 md:mb-4">
                <MapPin className="w-6 h-6 md:w-8 md:h-8" />
              </div>
              <h3 className="font-semibold mb-1 md:mb-2 text-sm md:text-base">Location</h3>
              <p className="text-white/90 text-sm md:text-base">College Campus, City</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-8 md:py-16">
        <div className="container mx-auto px-4">
          <Card className="bg-gradient-card shadow-xl">
            <CardContent className="py-8 md:py-12 text-center">
              <h2 className="text-2xl md:text-3xl font-bold mb-3 md:mb-4">Already a Member?</h2>
              <p className="text-sm md:text-base text-muted-foreground mb-6 md:mb-8 max-w-xl mx-auto px-2">
                Sign in to access your hostel dashboard and manage your stay
              </p>
              <Button size="lg" onClick={() => navigate("/auth")} className="w-full sm:w-auto">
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
