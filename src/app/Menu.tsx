import { Link, useLocation } from "react-router-dom";
import { FolderKanban, ListChecks, LogOut, Search, Settings, Terminal, Users } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { useWorkspace } from "./WorkspaceContext";
import { avatarColor } from "@/lib/avatar";

/** The menu: on the left on a computer, at the bottom on a phone. */
export default function Menu() {
  const { currentUser, office, allMembers, logout } = useAuth();
  const { tasks } = useWorkspace();
  const { pathname } = useLocation();

  const myColor = avatarColor(currentUser?.id ?? "");
  const onlineCount = allMembers.filter((m) => m.status === "online").length;
  const myOpenTasks = tasks.filter((t) => t.assigneeId === currentUser?.id && t.status !== "done").length;

  // A task belongs to a project, so its page lights up Projects.
  const section = pathname.startsWith("/tasks/") ? "/projects" : `/${pathname.split("/")[1]}`;
  const items = [
    { to: "/my-work", label: "My work", icon: ListChecks, count: myOpenTasks },
    { to: "/projects", label: "Projects", icon: FolderKanban },
    { to: "/search", label: "Search", icon: Search },
    { to: "/people", label: "People", icon: Users },
    ...(currentUser?.isAdmin ? [{ to: "/settings", label: "Settings", icon: Settings }] : []),
  ].map((item) => ({ count: 0, ...item, isActive: item.to === section }));

  return (
    <>
      {/* ── Desktop Sidebar (hidden on mobile) ── */}
      <aside className="glass-sidebar w-60 shrink-0 hidden md:flex flex-col p-6 h-screen sticky top-0">
        {/* Logo */}
        <div className="flex items-center gap-2 mb-10">
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
            <Terminal className="h-4 w-4 text-primary-foreground" />
          </div>
          <div className="min-w-0">
            <p className="text-xl font-bold text-foreground leading-tight">DevLog</p>
            <p className="text-xs text-muted-foreground truncate" title={office?.name}>{office?.name}</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex flex-col gap-1 flex-1">
          {items.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              aria-current={item.isActive ? "page" : undefined}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 ${item.isActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                }`}
            >
              <item.icon className="h-4 w-4" />
              <span>{item.label}</span>
              {item.count > 0 && (
                <span
                  title={`${item.count} open ${item.count === 1 ? "task" : "tasks"} for you`}
                  className="ml-auto rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground"
                >
                  {item.count}
                </span>
              )}
            </Link>
          ))}
        </nav>

        {/* Live team status */}
        <div className="pt-4 border-t border-border">
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-pulse-dot absolute inline-flex h-full w-full rounded-full bg-resolved opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-resolved" />
            </span>
            <span>{onlineCount} online</span>
          </div>

          {/* User profile */}
          {currentUser && (
            <div className="flex items-center gap-2.5 group">
              <div
                className={`h-8 w-8 rounded-full bg-gradient-to-br ${myColor} flex items-center justify-center text-[10px] font-bold text-white shrink-0`}
              >
                {currentUser.avatar}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-foreground leading-tight truncate">{currentUser.name}</p>
                <p className="text-[10px] text-muted-foreground/70 truncate">{currentUser.role}</p>
              </div>
              <button
                onClick={logout}
                title="Sign out"
                className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1.5 rounded-lg hover:bg-destructive/10 transition-all"
              >
                <LogOut className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* ── Mobile Top Bar (visible only on mobile) ── */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-40 glass-sidebar border-b border-border/50 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-lg bg-primary flex items-center justify-center">
            <Terminal className="h-3.5 w-3.5 text-primary-foreground" />
          </div>
          <span className="text-base font-bold text-foreground">DevLog</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full rounded-full bg-resolved opacity-75 animate-pulse" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-resolved" />
            </span>
            {onlineCount}
          </span>
          {currentUser && (
            <div className="flex items-center gap-2">
              <div
                className={`h-7 w-7 rounded-full bg-gradient-to-br ${myColor} flex items-center justify-center text-[9px] font-bold text-white`}
              >
                {currentUser.avatar}
              </div>
              <button
                onClick={logout}
                title="Sign out"
                className="p-1.5 rounded-lg hover:bg-destructive/10 transition-all"
              >
                <LogOut className="h-3.5 w-3.5 text-muted-foreground" />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* ── Mobile Bottom Nav Bar ── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 glass-sidebar border-t border-border/50 flex items-center justify-around px-2 py-2 safe-bottom">
        {items.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            aria-current={item.isActive ? "page" : undefined}
            className={`relative flex flex-col items-center gap-1 px-1 py-1.5 rounded-xl transition-all duration-200 min-w-0 flex-1 ${item.isActive ? "text-primary" : "text-muted-foreground"}`}
          >
            <item.icon className="h-5 w-5" />
            <span className="text-[10px] font-semibold truncate">{item.label}</span>
            {item.count > 0 && (
              <span className="absolute top-0 left-1/2 ml-2 rounded-full bg-primary px-1.5 text-[9px] font-bold leading-4 text-primary-foreground">
                {item.count}
              </span>
            )}
            {item.isActive && <span className="h-0.5 w-4 rounded-full bg-primary" />}
          </Link>
        ))}
      </nav>
    </>
  );
}
