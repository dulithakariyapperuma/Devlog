import { useState } from "react";
import { messageOf } from "@/lib/errors";

/** Runs what a form does, and keeps track of "busy" and what went wrong. */
export function useFormAction() {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    /** Answers whether it worked. */
    const run = async (action: () => Promise<unknown>): Promise<boolean> => {
        setBusy(true);
        setError("");
        try {
            await action();
            return true;
        } catch (e) {
            setError(messageOf(e));
            return false;
        } finally {
            setBusy(false);
        }
    };

    return { busy, error, setError, run };
}
