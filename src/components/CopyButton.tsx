import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

interface Props {
    text: string;
    /** What is copied, such as "password". Said by screen readers. */
    what: string;
    /** Also shows a word next to the icon. */
    label?: string;
}

export default function CopyButton({ text, what, label }: Props) {
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!copied) return;
        const timer = setTimeout(() => setCopied(false), 2000);
        return () => clearTimeout(timer);
    }, [copied]);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
        } catch {
            toast.error("Your browser didn't allow copying. Select the text and copy it yourself.");
        }
    };

    const Icon = copied ? Check : Copy;
    return (
        <Button type="button" variant="outline" size={label ? "sm" : "icon"} className="shrink-0 gap-2" onClick={copy} aria-label={label ? undefined : `Copy ${what}`} title={`Copy ${what}`}>
            <Icon className="h-4 w-4" /> {label && (copied ? "Copied" : label)}
            {!label && <span className="sr-only" role="status">{copied && "Copied"}</span>}
        </Button>
    );
}
