import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MessageCircle, X, Send, Bot, User, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTED_QUESTIONS = [
  "What is the wifi password?",
  "Mess timings?",
  "How to pay fees?",
  "Visitor policy?",
  "Gate pass rules?"
];

// Local fallback responses for robust demo/presentation
const findLocalResponse = (query: string): string | null => {
  const q = query.toLowerCase();

  if (q.includes("wifi") || q.includes("internet") || q.includes("network")) {
    return "Wi-Fi is available 24/7. Network: 'Hostel_Secure'. Password is usually your Student ID.";
  }
  if (q.includes("food") || q.includes("mess") || q.includes("breakfast") || q.includes("lunch") || q.includes("dinner")) {
    return "Mess Timings:\n• Breakfast: 7:30 AM - 9:00 AM\n• Lunch: 12:30 PM - 2:00 PM\n• Dinner: 7:30 PM - 9:00 PM\nMenu changes weekly.";
  }
  if (q.includes("fee") || q.includes("payment") || q.includes("due")) {
    return "You can pay fees online via the Student Dashboard > Fees section. Dues must be cleared by the 5th of every month to avoid penalties.";
  }
  if (q.includes("gate") || q.includes("pass") || q.includes("leave") || q.includes("out")) {
    return "To leave the campus, apply for a Gate Pass in the 'Leaves' section. Approval from the Warden is mandatory for overnight stays.";
  }
  if (q.includes("visitor") || q.includes("guest") || q.includes("parent")) {
    return "Visitors are allowed in the common area from 4:00 PM to 7:00 PM. They are strictly not allowed inside student rooms.";
  }
  if (q.includes("complaint") || q.includes("issue") || q.includes("repair")) {
    return "Please log any maintenance issues in the 'Complaint Box' on your dashboard. Our maintenance team will attend to it within 24 hours.";
  }
  if (q.includes("hello") || q.includes("hi") || q.includes("hey")) {
    return "Hello! I am your Hostel Assistant. How can I help you today?";
  }
  if (q.includes("thank")) {
    return "You're welcome! Let me know if you need anything else.";
  }

  return null; // No local match found
};

export const HostelChatbot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Hello! I'm your AI Hostel Assistant. Ask me anything about facilities, rules, or fees." }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [shouldShowChatbot, setShouldShowChatbot] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    checkUserRole();
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const checkUserRole = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      setShouldShowChatbot(true);
      return;
    }
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", session.user.id);

    const isAdminOrWarden = roles?.some((r) => r.role === "admin" || r.role === "warden");
    setShouldShowChatbot(!isAdminOrWarden);
  };

  const handleSend = async (text: string = input) => {
    if (!text.trim() || isLoading) return;

    const userMessage: Message = { role: "user", content: text };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      // 1. Try Local Response First (Instant)
      const localReply = findLocalResponse(text);
      if (localReply) {
        setTimeout(() => {
          setMessages((prev) => [...prev, { role: "assistant", content: localReply }]);
          setIsLoading(false);
        }, 600); // Small fake delay for "thinking" feel
        return;
      }

      // 2. Fallback to Server if no local match
      const { data, error } = await supabase.functions.invoke("hostel-chat", {
        body: { messages: [...messages, userMessage] },
      });

      if (error || data?.error) {
        throw new Error(data?.error || "Backend error");
      }

      const assistantMessage: Message = {
        role: "assistant",
        content: data.choices[0].message.content,
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      console.warn("Chat backend error, using generic fallback:", error);
      // Final Fallback if backend fails
      setTimeout(() => {
        setMessages((prev) => [...prev, {
          role: "assistant",
          content: "I'm having a bit of trouble connecting to my brain right now. Please try asking about 'Mess', 'Wifi', 'Fees', or 'Gate Pass' - I know those topics well!"
        }]);
      }, 500);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!shouldShowChatbot) return null;

  return (
    <>
      {/* Floating Action Button */}
      {!isOpen && (
        <Button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-[0_0_40px_-10px_rgba(79,70,229,0.5)] bg-gradient-to-tr from-indigo-600 to-purple-600 hover:scale-110 transition-transform duration-300 z-50 border border-white/20"
          size="icon"
        >
          <Bot className="h-7 w-7 text-white" />
        </Button>
      )}

      {/* Chat Interface */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 w-[380px] h-[600px] z-50 animate-in slide-in-from-bottom-10 fade-in duration-300">
          <Card className="h-full border-none shadow-[0_0_50px_-12px_rgba(0,0,0,0.5)] bg-black/80 backdrop-blur-xl flex flex-col overflow-hidden text-white rounded-3xl ring-1 ring-white/10">
            {/* Header */}
            <CardHeader className="bg-gradient-to-r from-indigo-600/20 to-purple-600/20 px-4 py-3 border-b border-white/10 flex flex-row items-center justify-between sticky top-0 z-10 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gradient-to-tr from-indigo-500 to-purple-500 rounded-lg shadow-lg shadow-indigo-500/20">
                  <Bot className="w-5 h-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-base font-bold text-white flex items-center gap-2">
                    Hostel AI
                    <Sparkles className="w-3 h-3 text-yellow-400" />
                  </CardTitle>
                  <p className="text-xs text-indigo-200/60 font-medium">Always here to help</p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsOpen(false)}
                className="hover:bg-white/10 rounded-full h-8 w-8 text-white/50 hover:text-white"
              >
                <X className="h-5 w-5" />
              </Button>
            </CardHeader>

            {/* Messages Area */}
            <CardContent className="flex-1 p-0 overflow-hidden relative">
              <div ref={scrollRef} className="h-full overflow-y-auto p-4 space-y-4 scroll-smooth">
                {messages.map((message, index) => (
                  <div
                    key={index}
                    className={`flex ${message.role === "user" ? "justify-end" : "justify-start"} animate-in fade-in slide-in-from-bottom-2 duration-300`}
                  >
                    <div className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm ${message.role === "user"
                        ? "bg-gradient-to-br from-indigo-600 to-purple-600 text-white rounded-tr-sm"
                        : "bg-white/10 text-slate-100 rounded-tl-sm border border-white/5"
                      }`}>
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
                    </div>
                  </div>
                ))}

                {isLoading && (
                  <div className="flex justify-start animate-in fade-in duration-300">
                    <div className="bg-white/10 rounded-2xl rounded-tl-sm px-4 py-3 border border-white/5">
                      <div className="flex space-x-1.5">
                        <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
                        <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
                        <div className="w-2 h-2 bg-pink-400 rounded-full animate-bounce" />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Suggested Questions (only if few messages) */}
              {messages.length < 3 && (
                <div className="mb-4 px-4 overflow-x-auto whitespace-nowrap scrollbar-hide">
                  <div className="flex gap-2 pb-2">
                    {SUGGESTED_QUESTIONS.map((q) => (
                      <button
                        key={q}
                        onClick={() => handleSend(q)}
                        className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-full text-xs text-indigo-200 transition-colors"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>

            {/* Input Area */}
            <div className="p-4 bg-black/40 border-t border-white/10 p-3">
              <div className="relative flex items-center gap-2">
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Ask about wifi, mess, fees..."
                  disabled={isLoading}
                  className="bg-white/5 border-white/10 text-white placeholder:text-white/20 focus-visible:ring-indigo-500/50 rounded-full pl-4 pr-12 h-11"
                />
                <Button
                  onClick={() => handleSend()}
                  disabled={isLoading || !input.trim()}
                  size="icon"
                  className="absolute right-1 rounded-full h-9 w-9 bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </>
  );
};
