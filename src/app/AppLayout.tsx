import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/AuthContext";
import FloatingChatManager from "@/features/chat/FloatingChatManager";
import { clearInvite, pendingInvite } from "@/lib/invite";
import ErrorBoundary from "./ErrorBoundary";
import Menu from "./Menu";
import { useWorkspace } from "./WorkspaceContext";

/** The frame around every screen: the menu, the page itself and open chat windows. */
export default function AppLayout() {
    const { office } = useAuth();
    const { loading, loadError } = useWorkspace();
    const { pathname } = useLocation();

    // A new page starts at its top.
    useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

    // Someone who is in an office already opened an invite link.
    useEffect(() => {
        if (!pendingInvite()) return;
        clearInvite();
        toast.info(`You're already in ${office?.name}. To join another office with an invite link, first leave this one on your account page.`, { duration: 12_000 });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div className="flex min-h-screen w-full">
            <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">Skip the menu</a>
            <Menu />
            <main id="main" className="flex-1 min-w-0 px-4 md:px-8 pt-[4.75rem] md:pt-8 pb-28 md:pb-20">
                {loading ? (
                    <div className="flex flex-col items-center gap-4 py-32 text-muted-foreground" role="status">
                        <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                        <p className="text-sm">Loading your projects…</p>
                    </div>
                ) : loadError ? (
                    <div className="flex flex-col items-center gap-4 py-32 text-center" role="alert">
                        <p className="font-semibold text-foreground">DevLog couldn't load your projects.</p>
                        <p className="text-sm text-muted-foreground">{loadError}</p>
                        <Button onClick={() => window.location.reload()}>Try again</Button>
                    </div>
                ) : (
                    <ErrorBoundary page={pathname}><Outlet /></ErrorBoundary>
                )}
            </main>
            <FloatingChatManager />
        </div>
    );
}
