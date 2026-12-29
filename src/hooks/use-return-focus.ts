import { useRef } from "react";

/**
 * Goes back to where someone was when a window closes, so a person who uses the
 * keyboard doesn't have to start at the top of the page. Radix only does this
 * for windows with their own trigger button.
 */
export function useReturnFocus() {
    const opener = useRef<HTMLElement | null>(null);
    return {
        onOpenAutoFocus: () => {
            const active = document.activeElement as HTMLElement | null;
            // A menu is gone when the window closes, so go back to the menu's button.
            const menuButton = active?.closest("[role=menu]")?.getAttribute("aria-labelledby");
            opener.current = menuButton ? document.getElementById(menuButton) : active;
        },
        onCloseAutoFocus: (event: Event) => {
            if (!opener.current?.isConnected) return;
            event.preventDefault();
            opener.current.focus();
        },
    };
}
