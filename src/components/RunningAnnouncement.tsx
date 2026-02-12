import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Megaphone } from "lucide-react";
import { Badge } from "./ui/badge";

interface Announcement {
    id: string;
    title: string;
    content: string;
    priority: string;
}

export const RunningAnnouncement = () => {
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);

    useEffect(() => {
        let isMounted = true;
        // Use a ref to hold the cleanup function so we can call it even if the effect unmounts
        // before the subscription is fully established
        const cleanupRef = { current: () => { } };

        const getAnnouncements = async () => {
            // ... existing fetch logic is fine to keep inside or outside, 
            // but let's keep the structure clean.
            const { data } = await supabase
                .from("announcements")
                .select("id, title, content, priority")
                .order("created_at", { ascending: false })
                .limit(5);

            if (data && isMounted) {
                setAnnouncements(data as any);
            }
        };

        getAnnouncements();

        // DEBOUNCE SUBSCRIPTION:
        // Wait 200ms before connecting. If the component unmounts within this time 
        // (common in React Strict Mode), the timeout is cleared and no connection 
        // is ever attempted. This prevents the "WebSocket is closed" error.
        const subscriptionTimeout = setTimeout(() => {
            if (!isMounted) return;

            const channel = supabase
                .channel('public:announcements')
                .on('postgres_changes',
                    { event: '*', schema: 'public', table: 'announcements' },
                    () => {
                        getAnnouncements();
                    }
                )
                .subscribe((status) => {
                    // console.log("Subscription status:", status);
                });

            // Set the cleanup function to remove the channel
            cleanupRef.current = () => {
                supabase.removeChannel(channel).catch(() => {
                    // Ignore errors during cleanup
                });
            };
        }, 200);

        return () => {
            isMounted = false;
            clearTimeout(subscriptionTimeout); // Cancel connection if unmounted early
            cleanupRef.current(); // Clean up if already connected
        };
    }, []);

    if (announcements.length === 0) return null;

    return (
        <div className="bg-primary/10 border-b border-primary/20 overflow-hidden relative h-10 flex items-center">
            <div className="bg-primary text-primary-foreground px-4 h-full flex items-center z-10 font-bold text-sm shrink-0 shadow-md tracking-wide">
                <Megaphone className="w-4 h-4 mr-2 animate-pulse" />
                NOTICE
            </div>
            <div className="whitespace-nowrap animate-marquee flex items-center gap-12 px-4">
                {/* Double the content for smooth infinite scroll */}
                {[...announcements, ...announcements].map((announcement, index) => (
                    <div key={`${announcement.id}-${index}`} className="flex items-center gap-3">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-primary">{announcement.title}:</span>
                            <span className="text-sm font-medium text-foreground">{announcement.content}</span>
                        </div>
                        {announcement.priority === 'urgent' && (
                            <Badge variant="destructive" className="h-5 text-[10px] px-1.5 animate-pulse">URGENT</Badge>
                        )}
                        {announcement.priority === 'high' && (
                            <Badge variant="default" className="h-5 text-[10px] px-1.5">HIGH</Badge>
                        )}
                    </div>
                ))}
            </div>

            <style>{`
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-marquee {
          animation: marquee 30s linear infinite;
        }
        .animate-marquee:hover {
          animation-play-state: paused;
        }
      `}</style>
        </div>
    );
};
