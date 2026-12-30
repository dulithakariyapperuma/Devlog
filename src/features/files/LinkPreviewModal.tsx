import { ExternalLink } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { ProjectLink } from "@/data/mockData";
import LinkIcon from "./LinkIcon";
import LinkPreview from "./LinkPreview";
import { linkKind } from "./linkKind";

interface Props {
    link: ProjectLink | null;
    onOpenChange: (open: boolean) => void;
}

/** The file at its biggest, without leaving DevLog. */
export default function LinkPreviewModal({ link, onOpenChange }: Props) {
    return (
        <Dialog open={link !== null} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-5xl w-[95vw] h-[88vh] flex flex-col gap-4 p-5">
                {link && (
                    <>
                        <DialogHeader className="space-y-0">
                            <div className="flex items-center gap-3 pr-8">
                                <LinkIcon url={link.url} className="h-5 w-5" />
                                <div className="min-w-0 flex-1">
                                    <DialogTitle className="truncate text-left text-base">{link.title}</DialogTitle>
                                    <p className="truncate text-left text-xs text-muted-foreground">{linkKind(link.url).label}</p>
                                </div>
                                <Button asChild variant="outline" size="sm" className="shrink-0 gap-2">
                                    <a href={link.url} target="_blank" rel="noopener noreferrer">
                                        <ExternalLink className="h-4 w-4" />
                                        <span className="hidden sm:inline">Open</span>
                                    </a>
                                </Button>
                            </div>
                        </DialogHeader>
                        <LinkPreview url={link.url} title={link.title} fill className="min-h-0 flex-1" />
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
