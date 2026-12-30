import { canPreview, previewOf } from "@/features/files/preview";
import { linkKind } from "@/features/files/linkKind";

const src = (url: string) => previewOf(url)?.src;

describe("showing a Google file in the page", () => {
    it("shows a document", () => {
        expect(src("https://docs.google.com/document/d/1AbC_dEf-123/edit?usp=sharing"))
            .toBe("https://docs.google.com/document/d/1AbC_dEf-123/preview");
    });

    it("shows a spreadsheet", () => {
        expect(src("https://docs.google.com/spreadsheets/d/1AbC_dEf-123/edit#gid=0"))
            .toBe("https://docs.google.com/spreadsheets/d/1AbC_dEf-123/preview");
    });

    it("shows a presentation", () => {
        expect(src("https://docs.google.com/presentation/d/1AbC_dEf-123/edit"))
            .toContain("https://docs.google.com/presentation/d/1AbC_dEf-123/embed");
    });

    it("uses the published address for a published document", () => {
        expect(src("https://docs.google.com/document/d/e/2PACX-1vABCdef/pub"))
            .toBe("https://docs.google.com/document/d/e/2PACX-1vABCdef/pub?embedded=true");
    });

    it("shows a Drive file and a Drive folder differently", () => {
        expect(src("https://drive.google.com/file/d/1AbC_dEf-123/view"))
            .toBe("https://drive.google.com/file/d/1AbC_dEf-123/preview");
        expect(src("https://drive.google.com/drive/folders/1AbC_dEf-123"))
            .toBe("https://drive.google.com/embeddedfolderview?id=1AbC_dEf-123#grid");
    });

    it("says the viewer needs access in Google too", () => {
        expect(previewOf("https://docs.google.com/document/d/1AbC_dEf-123/edit")?.needsAccess).toBe(true);
    });
});

describe("showing boards and videos", () => {
    it("shows a Figma file and a FigJam board", () => {
        expect(src("https://www.figma.com/design/abc123/App")).toContain("figma.com/embed");
        expect(src("https://www.figma.com/board/abc123/Plan")).toContain("figma.com/embed");
    });

    it("shows a Miro board", () => {
        expect(src("https://miro.com/app/board/uXjVABC=/"))
            .toBe("https://miro.com/app/live-embed/uXjVABC=/");
    });

    it("shows a YouTube video from either address", () => {
        expect(src("https://www.youtube.com/watch?v=dQw4w9WgXcQ"))
            .toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
        expect(src("https://youtu.be/dQw4w9WgXcQ"))
            .toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    });

    it("knows a board from a design file", () => {
        expect(linkKind("https://www.figma.com/board/abc123/Plan").label).toBe("FigJam board");
        expect(linkKind("https://miro.com/app/board/uXjVABC=/").label).toBe("Miro board");
    });
});

describe("links that cannot be shown", () => {
    it("leaves an ordinary page alone", () => {
        expect(canPreview("https://github.com/example/gateway")).toBe(false);
        expect(canPreview("https://example.com/notes")).toBe(false);
    });

    it("refuses anything that is not https, so nothing is blocked as mixed content", () => {
        expect(canPreview("http://docs.google.com/document/d/1AbC_dEf-123/edit")).toBe(false);
    });

    it("refuses a Google address with no file in it", () => {
        expect(canPreview("https://docs.google.com/document/")).toBe(false);
        expect(canPreview("https://docs.google.com/")).toBe(false);
    });

    it("refuses something that is not a link at all", () => {
        expect(canPreview("not a link")).toBe(false);
    });
});
