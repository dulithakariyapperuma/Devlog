import { useCallback, useEffect, useRef } from "react";

/** How long the page can be hidden before it should load everything again. */
const AWAY_MS = 60_000;

/**
 * Live updates stop while a laptop sleeps or the internet is gone. This calls
 * back when someone returns, so the screen can load what it missed. The function
 * it returns does the same at any other moment, and never changes.
 */
export function useCatchUp(load: () => void): () => void {
    const latest = useRef(load);
    latest.current = load;

    useEffect(() => {
        let hiddenAt = Infinity;
        const onVisibility = () => {
            if (document.hidden) hiddenAt = Date.now();
            else if (Date.now() - hiddenAt > AWAY_MS) latest.current();
        };
        const onOnline = () => latest.current();
        document.addEventListener("visibilitychange", onVisibility);
        window.addEventListener("online", onOnline);
        return () => {
            document.removeEventListener("visibilitychange", onVisibility);
            window.removeEventListener("online", onOnline);
        };
    }, []);

    return useCallback(() => latest.current(), []);
}
