import { Component, type ErrorInfo, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import { Button } from "@/components/ui/button";

interface Props {
    children: ReactNode;
    /** The address: going to another page tries again. */
    page?: string;
}

/** Shows a way out when a screen crashes, instead of a white page. */
export default class ErrorBoundary extends Component<Props, { failed: boolean }> {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error("[DevLog] A screen crashed:", error, info.componentStack);
    }

    componentDidUpdate(before: Props) {
        if (this.state.failed && before.page !== this.props.page) this.setState({ failed: false });
    }

    render() {
        if (!this.state.failed) return this.props.children;
        return (
            <div role="alert">
                <EmptyState isPage icon={TriangleAlert} title="Something went wrong on this page" text="What you saved is safe. Load the page again. If it keeps happening, tell your office admin what you were doing.">
                    <div className="flex gap-3">
                        <Button onClick={() => window.location.reload()}>Load again</Button>
                        <Button variant="outline" onClick={() => window.location.assign("/my-work")}>Go to My work</Button>
                    </div>
                </EmptyState>
            </div>
        );
    }
}
