import { useState } from "react";
import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { Bell } from "lucide-react";
import { useWorkspace } from "@/app/WorkspaceContext";
import PersonAvatar from "@/components/PersonAvatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAuth } from "@/features/auth/AuthContext";
import { NOTIFICATIONS } from "./describe";

/** What others did that concerns this person. */
export default function NotificationBell() {
    const { everyone } = useAuth();
    const { notifications, markRead } = useWorkspace();
    const [open, setOpen] = useState(false);
    const unread = notifications.filter((n) => !n.read);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <button
                    aria-label={unread.length > 0 ? `Notifications, ${unread.length} new` : "Notifications"}
                    className="relative h-9 w-9 shrink-0 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
                >
                    <Bell className="h-[18px] w-[18px]" />
                    {unread.length > 0 && (
                        <span className="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-4 text-white">{unread.length > 9 ? "9+" : unread.length}</span>
                    )}
                </button>
            </PopoverTrigger>
            <PopoverContent aria-label="Notifications" align="start" className="w-[min(22rem,calc(100vw-2rem))] p-0" collisionPadding={16}>
                <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border">
                    <h2 className="font-semibold text-foreground">Notifications</h2>
                    {unread.length > 0 && (
                        <button onClick={() => markRead(unread.map((n) => n.id))} className="text-xs font-medium text-primary hover:underline underline-offset-2">Mark all as read</button>
                    )}
                </div>
                {notifications.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-muted-foreground">Nothing yet. You'll see it here when someone gives you a task, a bug or a login.</p>
                ) : (
                    <ul className="max-h-[60vh] overflow-y-auto divide-y divide-border/60">
                        {notifications.map((n) => {
                            const who = everyone.find((m) => m.id === n.actorId);
                            const { did, to } = NOTIFICATIONS[n.kind];
                            return (
                                <li key={n.id}>
                                    <Link
                                        to={to(n)}
                                        onClick={() => { markRead([n.id]); setOpen(false); }}
                                        className={`flex items-start gap-3 px-4 py-3 text-sm hover:bg-primary/5 focus-visible:outline-none focus-visible:bg-primary/10 ${n.read ? "" : "bg-primary/5"}`}
                                    >
                                        {who ? <PersonAvatar person={who} /> : <span className="h-7 w-7 shrink-0 rounded-full bg-muted" />}
                                        <span className="flex-1 min-w-0">
                                            <span className="block break-words text-foreground">
                                                {who?.name.split(" ")[0] ?? "Someone"} {did} {n.title && <span className="font-semibold">{n.title}</span>}
                                            </span>
                                            <span className="block text-xs text-muted-foreground mt-0.5">{formatDistanceToNow(n.at, { addSuffix: true })}</span>
                                        </span>
                                        {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary"><span className="sr-only">New</span></span>}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </PopoverContent>
        </Popover>
    );
}
