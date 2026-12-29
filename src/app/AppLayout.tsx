import { Outlet } from "react-router-dom";
import { Button } from "@/components/ui/button";
import FloatingChatManager from "@/features/chat/FloatingChatManager";
import Menu from "./Menu";
import { useWorkspace } from "./WorkspaceContext";

/** The frame around every screen: the menu, the page itself and open chat windows. */
export default function AppLayout() {
    const { loading, loadError } = useWorkspace();

    return (
        <div className="flex min-h-screen w-full">
            <Menu />
            <main className="flex-1 min-w-0 px-4 md:px-8 pt-[4.5rem] md:pt-8 pb-28 md:pb-20">
                {loading ? (
                    <div className="flex flex-col items-center gap-4 py-32 text-muted-foreground" role="status">
                        <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                        <p className="text-sm">Loading your projects…</p>
                    </div>
                ) : loadError ? (
                    <div className="flex flex-col items-center gap-4 py-32 text-center">
                        <p className="font-semibold text-foreground">DevLog couldn't load your projects.</p>
                        <p className="text-sm text-muted-foreground">{loadError}</p>
                        <Button onClick={() => window.location.reload()}>Try again</Button>
                    </div>
                ) : (
                    <Outlet />
                )}
            </main>
            <FloatingChatManager />
        </div>
    );
}
