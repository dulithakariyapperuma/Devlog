import { useEffect } from "react";

/** Names the browser tab. Call it once on each screen. */
export function usePageTitle(title: string) {
    useEffect(() => {
        document.title = title ? `${title} · DevLog` : "DevLog";
    }, [title]);
}
