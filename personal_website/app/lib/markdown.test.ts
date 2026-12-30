import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { convertMarkdownToHtml, convertMarkdownToHtmlWithSectionize } from "./markdown";

describe("convertMarkdownToHtml", () => {
    it("uses generated WebP for a local Markdown image and preserves external images", async () => {
        const root = mkdtempSync(path.join(tmpdir(), "markdown-image-"));
        try {
            mkdirSync(path.join(root, "public/images"), { recursive: true });
            mkdirSync(path.join(root, "public/_optimized/images"), { recursive: true });
            writeFileSync(path.join(root, "public/images/example.png"), "original");
            writeFileSync(path.join(root, "public/_optimized/images/example.png.webp"), "webp");
            const cwd = vi.spyOn(process, "cwd").mockReturnValue(root);
            const expected = "/_optimized/images/example.png.webp";
            const html = await convertMarkdownToHtml("![Example](/images/example.png?size=1)\n\n![Remote](https://example.com/a.png)\n\n![Missing](/images/missing.png)");
            expect(html).toContain(`src="${expected}?size=1"`);
            expect(html).toContain('src="https://example.com/a.png"');
            expect(html).toContain('images/missing.png"');
            cwd.mockRestore();
        } finally {
            vi.restoreAllMocks();
            vi.unstubAllEnvs();
            rmSync(root, { recursive: true, force: true });
        }
    });

    it("decorates h3 headings with the expected classes", async () => {
        const html = await convertMarkdownToHtml("### Heading");
        expect(html).toContain('class="my-2 p-1 border-l-4 border-primary pl-2"');
    });

    it("adds target and rel attributes for external links", async () => {
        const html = await convertMarkdownToHtml("[link](https://example.com)");
        expect(html).toContain('target="_blank"');
        expect(html).toContain('rel="nofollow noopener noreferrer"');
    });

    it("renders a local PDF directive and leaves an unsupported PDF URL as visible text", async () => {
        const html = await convertMarkdownToHtml([
            "[Seminar](https://example.com/seminar)",
            "",
            '::pdf-preview{src="/pdfs/presentations/seminar.pdf"}',
            "",
            '::pdf-preview{src="//example.com/remote.pdf"}',
        ].join("\n"));

        expect(html).toContain('href="https://example.com/seminar"');
        expect(html).toContain('class="pdf-preview not-prose" href="/pdfs/presentations/seminar.pdf"');
        expect(html).toContain('src="/pdfs/presentations/seminar.webp"');
        expect(html).toContain('<p>::pdf-preview{src="//example.com/remote.pdf"}</p>');
        expect(html).not.toContain('href="//example.com/remote.pdf"');
    });

    it("leaves a PDF directive written inside a fenced example as code", async () => {
        const html = await convertMarkdownToHtml('```markdown\n::pdf-preview{src="/pdfs/handout.pdf"}\n```');

        expect(html).toContain('<pre><code class="language-markdown">::pdf-preview');
        expect(html).not.toContain('class="pdf-preview not-prose"');
    });

    it("wraps images with a caption container and renders the alt text", async () => {
        const html = await convertMarkdownToHtml("![Caption](image.png)");
        expect(html).toContain(
            'class="w-full sm:max-w-3/4 mx-auto not-prose my-4 p-2 sm:p-4 bg-white shadow-sm rounded-md"'
        );
        expect(html).toContain('class="w-full h-auto mb-0"');
        expect(html).toMatch(/<p>Caption<\/p>/);
    });

    it("renders math in image captions using KaTeX", async () => {
        const html = await convertMarkdownToHtml("![$E=mc^2$](image.png)");
        expect(html).toContain("katex");
    });

    it("does not render an undefined caption for empty alt text", async () => {
        const html = await convertMarkdownToHtml("![](image.png)");
        expect(html).not.toContain("undefined");
    });
});

describe("convertMarkdownToHtmlWithSectionize", () => {
    it("wraps sections separated by horizontal rules and alternates background classes", async () => {
        const markdown = [
            "# First",
            "",
            "Alpha",
            "",
            "---",
            "",
            "# Second",
            "",
            "Beta"
        ].join("\n");

        const html = await convertMarkdownToHtmlWithSectionize(markdown);
        const sectionCount = (html.match(/<section/g) || []).length;
        expect(sectionCount).toBe(2);
        expect(html).toContain("bg-gray-50");
        expect(html).toContain("bg-blue-50");
    });

    it("starts section coloring from the first color on each call", async () => {
        const htmlFirst = await convertMarkdownToHtmlWithSectionize("# First");
        const htmlSecond = await convertMarkdownToHtmlWithSectionize("# Second");
        expect(htmlFirst).toContain("bg-gray-50");
        expect(htmlSecond).toContain("bg-gray-50");
    });
});
