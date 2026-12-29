import { Link } from "react-router-dom";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import EmptyState from "@/components/EmptyState";
import { usePageTitle } from "@/hooks/use-page-title";

interface Props {
    title?: string;
    text?: string;
}

/** Also shown for a project or task this person can't open. */
export default function NotFoundPage({
    title = "This page doesn't exist",
    text = "Check the address, or go back to your work.",
}: Props) {
    usePageTitle("Not found");
    return (
        <EmptyState isPage icon={SearchX} title={title} text={text}>
            <Button asChild><Link to="/my-work">Go to My work</Link></Button>
        </EmptyState>
    );
}
