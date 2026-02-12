import { useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, ChevronUp, ShieldCheck, AlertTriangle, FileCode, Clock, User } from "lucide-react";
import { format } from "date-fns";

export interface AuditLogEntry {
    id: string;
    block_index: number;
    timestamp: string;
    performed_by: string | null;
    performer_name?: string | null; // Added for display
    performer_role: string | null; // Role name: Admin, Warden, Student, System
    action_type: string;
    table_name: string;
    record_id: string;
    data_payload: any;
    prev_hash: string | null;
    block_hash: string;
}

interface AuditBlockProps {
    block: AuditLogEntry;
    isVerified: boolean | null; // null = not checked, true = valid, false = tampered
    onVerify?: () => void;
}

export const AuditBlock = ({ block, isVerified }: AuditBlockProps) => {
    const [expanded, setExpanded] = useState(false);

    // Helper to determine badge color based on action
    const getActionColor = (action: string) => {
        switch (action) {
            case "INSERT": return "bg-green-500 hover:bg-green-600";
            case "UPDATE": return "bg-blue-500 hover:bg-blue-600";
            case "DELETE": return "bg-red-500 hover:bg-red-600";
            default: return "bg-gray-500";
        }
    };

    // Helper to shorten hash for display
    const shortHash = (hash: string | null) => {
        if (!hash) return "GENESIS";
        return `${hash.substring(0, 8)}...${hash.substring(hash.length - 8)}`;
    };

    return (
        <Card className={`mb-4 border-l-4 transition-all ${isVerified === false
            ? "border-l-red-500 shadow-[0_0_15px_rgba(239,68,68,0.3)] bg-red-950/10"
            : "border-l-primary hover:border-l-accent"
            }`}>
            <CardHeader className="p-4 flex flex-row items-center justify-between space-y-0 cursor-pointer" onClick={() => setExpanded(!expanded)}>
                <div className="flex items-center gap-4">
                    <div className="flex flex-col items-center justify-center w-16 h-16 bg-muted rounded-lg border border-border">
                        <span className="text-xs text-muted-foreground uppercase">Height</span>
                        <span className="text-lg font-bold font-mono">#{block.block_index}</span>
                    </div>

                    <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                            <Badge className={`${getActionColor(block.action_type)} text-white`}>
                                {block.action_type}
                            </Badge>
                            <span className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                                {block.table_name}
                            </span>
                        </div>

                        <div className="flex items-center gap-4 text-xs text-muted-foreground font-mono mt-1">
                            <span className="flex items-center gap-1" title={block.block_hash}>
                                <ShieldCheck className="w-3 h-3" />
                                Hash: {shortHash(block.block_hash)}
                            </span>
                            <span className="flex items-center gap-1" title={block.prev_hash || ""}>
                                <Clock className="w-3 h-3" />
                                {format(new Date(block.timestamp), "MMM dd, HH:mm:ss")}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-4">
                    {/* Verification Indicator */}
                    {isVerified === true && (
                        <div className="flex items-center gap-1 text-green-500 bg-green-500/10 px-2 py-1 rounded text-xs border border-green-500/20">
                            <ShieldCheck className="w-4 h-4" /> Valid
                        </div>
                    )}
                    {isVerified === false && (
                        <div className="flex items-center gap-1 text-red-500 bg-red-500/10 px-2 py-1 rounded text-xs border border-red-500/20 animate-pulse">
                            <AlertTriangle className="w-4 h-4" /> Tampered
                        </div>
                    )}

                    {expanded ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
                </div>
            </CardHeader>

            {expanded && (
                <CardContent className="p-4 pt-0 border-t bg-muted/30">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 text-sm font-mono">
                        {/* Metadata */}
                        <div className="space-y-2">
                            <div className="flex justify-between border-b pb-1">
                                <span className="text-muted-foreground">Record ID:</span>
                                <span>{block.record_id}</span>
                            </div>
                            <div className="flex justify-between border-b pb-1">
                                <span className="text-muted-foreground">Performed By:</span>
                                <span className="flex items-center gap-1">
                                    <User className="w-3 h-3" />
                                    {block.performer_name ? (
                                        <span className="font-medium">
                                            {block.performer_name}
                                            {block.performer_role && <span className="text-xs text-muted-foreground"> ({block.performer_role})</span>}
                                        </span>
                                    ) : (
                                        block.performer_role || "System"
                                    )}
                                </span>
                            </div>
                            <div className="flex justify-between border-b pb-1">
                                <span className="text-muted-foreground">Previous Hash:</span>
                                <span className="text-xs truncate max-w-[200px]" title={block.prev_hash || "Genesis"}>
                                    {block.prev_hash || "GENESIS_BLOCK"}
                                </span>
                            </div>
                        </div>

                        {/* Data Payload */}
                        <div className="bg-black/80 text-green-400 p-3 rounded-md overflow-x-auto border border-green-900/50 relative group">
                            <div className="absolute top-1 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <FileCode className="w-4 h-4 text-muted-foreground" />
                            </div>
                            <pre>{JSON.stringify(block.data_payload, null, 2)}</pre>
                        </div>
                    </div>
                </CardContent>
            )}
        </Card>
    );
};
