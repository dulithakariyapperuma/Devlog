import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ErrorBoundary from "@/app/ErrorBoundary";
import FormModal from "@/components/FormModal";
import LinkedText from "@/components/LinkedText";

afterEach(cleanup);

describe("text with links", () => {
    const linksIn = (text: string) => {
        render(<LinkedText text={text} />);
        return screen.queryAllByRole("link").map((a) => a.getAttribute("href"));
    };

    it("links web addresses, without the full stop after them", () => {
        expect(linksIn("See https://a.example/x?b=1. Or (http://b.example/y), then stop.")).toEqual(["https://a.example/x?b=1", "http://b.example/y"]);
    });

    it("never links code", () => {
        expect(linksIn("javascript:alert(1) data:text/html,x <a href='https://a.example'>")).toEqual(["https://a.example"]);
        expect(document.querySelector("a[href^='javascript']")).toBeNull();
    });
});

describe("a form in a window", () => {
    const show = (onSubmit: () => unknown, onClose = vi.fn()) => {
        render(<FormModal title="Title" text="Text" action="Save" onSubmit={onSubmit} onClose={onClose}><input aria-label="Name" /></FormModal>);
        fireEvent.click(screen.getByRole("button", { name: "Save" }));
        return onClose;
    };

    it("closes after saving", async () => {
        const onClose = show(() => Promise.resolve());
        await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    });

    it("stays open and says why when saving fails", async () => {
        const onClose = show(() => Promise.reject(new TypeError("Failed to fetch")));
        expect(await screen.findByText(/no connection/)).toBeTruthy();
        expect(onClose).not.toHaveBeenCalled();
    });
});

it("shows a way out when a page crashes, and the next page works again", () => {
    vi.spyOn(console, "error").mockImplementation(() => { /* React reports the crash too */ });
    const Broken = () => { throw new Error("broken"); };
    const { rerender } = render(<ErrorBoundary page="/a"><Broken /></ErrorBoundary>);
    expect(screen.getByRole("alert").textContent).toContain("Something went wrong on this page");
    rerender(<ErrorBoundary page="/b"><p>Fine</p></ErrorBoundary>);
    expect(screen.getByText("Fine")).toBeTruthy();
});
