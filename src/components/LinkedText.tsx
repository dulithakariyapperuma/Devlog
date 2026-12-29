import { Fragment } from "react";

// A web address, without the full stop or bracket that often follows it.
const ADDRESS = /(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]}'])/gi;

/** Text as someone typed it, with web addresses you can click. */
export default function LinkedText({ text, className = "" }: { text: string; className?: string }) {
    return (
        <p className={`text-sm text-foreground whitespace-pre-wrap break-words ${className}`}>
            {text.split(ADDRESS).map((part, i) => (i % 2 === 1
                ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2 break-all">{part}</a>
                : <Fragment key={i}>{part}</Fragment>))}
        </p>
    );
}
