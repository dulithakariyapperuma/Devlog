import { linkKind } from "./linkKind";

export default function LinkIcon({ url, className = "" }: { url: string; className?: string }) {
    const { icon: Icon } = linkKind(url);
    return <Icon className={`h-4 w-4 shrink-0 text-primary ${className}`} />;
}
