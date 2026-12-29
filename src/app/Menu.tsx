import { Link, useLocation } from "react-router-dom";
import { FolderKanban, ListChecks, LogOut, Search, Settings, Terminal, Users } from "lucide-react";
import { toast } from "sonner";
import PersonAvatar from "@/components/PersonAvatar";
import { useAuth } from "@/features/auth/AuthContext";
import NotificationBell from "@/features/notifications/NotificationBell";
import { messageOf } from "@/lib/errors";
import { useWorkspace } from "./WorkspaceContext";

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The menu: on the left on a computer, at the top and bottom on a phone. */
export default function Menu() {
  const { currentUser, office, allMembers, online, logout } = useAuth();
  const { tasks } = useWorkspace();
  const { pathname } = useLocation();
  if (!currentUser) return null;

  const onlineCount = allMembers.filter((m) => online.includes(m.id)).length;
  const myOpenTasks = tasks.filter((t) => t.assigneeId === currentUser.id && t.status !== "done").length;

  // A task belongs to a project, so its page lights up Projects.
  const section = pathname.startsWith("/tasks/") ? "/projects" : `/${pathname.split("/")[1]}`;
  const items = [
    { to: "/my-work", label: "My work", icon: ListChecks, count: myOpenTasks },
    { to: "/projects", label: "Projects", icon: FolderKanban },
    { to: "/search", label: "Search", icon: Search },
    { to: "/people", label: "People", icon: Users },
    ...(currentUser.isAdmin ? [{ to: "/settings", label: "Settings", icon: Settings }] : []),
  ].map((item) => ({ count: 0, ...item, isActive: item.to === section }));

  const logo = (
    <div className="h-8 w-8 shrink-0 rounded-lg bg-primary flex items-center justify-center">
      <Terminal className="h-4 w-4 text-primary-foreground" />
    </div>
  );

  return (
    <>
      {/* ── Computer: on the left ── */}
      <aside className="glass-sidebar w-60 shrink-0 hidden md:flex flex-col p-5 h-screen sticky top-0 z-30">
        <div className="flex items-center gap-2 mb-8">
          {logo}
          <div className="min-w-0 flex-1">
            <p className="text-xl font-bold text-foreground leading-tight">DevLog</p>
            <p className="text-xs text-muted-foreground truncate" title={office?.name}>{office?.name}</p>
          </div>
          <NotificationBell />
        </div>

        <nav aria-label="Main" className="flex flex-col gap-1 flex-1 overflow-y-auto -mx-1 px-1">
          {items.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              aria-current={item.isActive ? "page" : undefined}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${focusRing} ${item.isActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                }`}
            >
              <item.icon className="h-4 w-4" />
              <span>{item.label}</span>
              {item.count > 0 && (
                <span title={`${item.count} open ${item.count === 1 ? "task" : "tasks"} for you`} className="ml-auto rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                  {item.count}
                </span>
              )}
            </Link>
          ))}
        </nav>

        <div className="pt-4 border-t border-border">
          <p className="flex items-center gap-2 text-xs text-muted-foreground mb-3 px-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> {onlineCount} online
          </p>
          <div className="flex items-center gap-1">
            <Link
              to="/account"
              aria-current={section === "/account" ? "page" : undefined}
              title="Your account"
              className={`flex flex-1 min-w-0 items-center gap-2.5 rounded-lg p-2 -ml-1 transition-colors ${focusRing} ${section === "/account" ? "bg-sidebar-accent" : "hover:bg-muted/50"}`}
            >
              <PersonAvatar person={currentUser} className="h-8 w-8 text-[10px]" />
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-foreground leading-tight truncate">{currentUser.name}</span>
                <span className="block text-[11px] text-muted-foreground truncate">{currentUser.role}</span>
              </span>
            </Link>
            <button
              onClick={() => logout().catch((e) => toast.error(messageOf(e)))}
              aria-label="Sign out"
              title="Sign out"
              className={`p-2 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors ${focusRing}`}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* ── Phone: at the top ── */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-40 glass-sidebar border-b border-border/50 px-4 py-2.5 flex items-center gap-2">
        {logo}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-foreground leading-tight">DevLog</p>
          <p className="text-[11px] text-muted-foreground truncate">{office?.name}</p>
        </div>
        <NotificationBell />
        <Link to="/account" aria-label="Your account" className={`rounded-full ${focusRing}`}>
          <PersonAvatar person={currentUser} className="h-8 w-8 text-[10px]" />
        </Link>
      </header>

      {/* ── Phone: at the bottom ── */}
      <nav aria-label="Main" className="md:hidden fixed bottom-0 left-0 right-0 z-40 glass-sidebar border-t border-border/50 flex items-center justify-around px-2 py-2 safe-bottom">
        {items.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            aria-current={item.isActive ? "page" : undefined}
            className={`relative flex flex-col items-center gap-1 px-1 py-1.5 rounded-xl transition-colors min-w-0 flex-1 ${focusRing} ${item.isActive ? "text-primary" : "text-muted-foreground"}`}
          >
            <item.icon className="h-5 w-5" />
            <span className="text-[11px] font-semibold truncate">{item.label}</span>
            {item.count > 0 && (
              <span className="absolute top-0 left-1/2 ml-2 rounded-full bg-primary px-1.5 text-[10px] font-bold leading-4 text-primary-foreground">
                {item.count}
              </span>
            )}
          </Link>
        ))}
      </nav>
    </>
  );
}
