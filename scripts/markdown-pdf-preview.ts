type HtmlNode = {
    type: string;
    tagName?: string;
    properties?: Record<string, unknown>;
    children?: HtmlNode[];
    value?: string;
};

type MarkdownNode = {
    type: string;
    children?: MarkdownNode[];
    name?: string;
    attributes?: Record<string, string | null | undefined>;
    data?: Record<string, unknown>;
    position?: { start: { offset?: number }; end: { offset?: number } };
};

const localPdfPath = /^\/(?:[\w-]+\/)*[\w.-]+\.pdf$/i;

/** PDFのディレクティブを含む文書だけでMarkdownの拡張を有効にする。 */
export function hasPdfPreview(markdown: string) {
    return /^ {0,3}::pdf-preview(?=[\[{\s]|$)/m.test(markdown);
}

/** remark-directiveが解析したPDFの指定をカードの目印にする。 */
export function remarkPdfPreview() {
    return (tree: MarkdownNode, file: { toString(): string }) => {
        for (const node of tree.children ?? []) {
            if (node.type !== "leafDirective" || node.name !== "pdf-preview") continue;
            const path = node.attributes?.src;
            if (path && localPdfPath.test(path)) {
                node.data = { hName: "pdf-preview", hProperties: { src: path } };
            } else {
                const value = file.toString().slice(node.position?.start.offset, node.position?.end.offset);
                node.data = { hName: "p", hChildren: [{ type: "text", value }] };
            }
        }
    };
}

function pdfCard(path: string): HtmlNode {
    const filename = path.slice(path.lastIndexOf("/") + 1);
    return {
        type: "element",
        tagName: "a",
        properties: { className: ["pdf-preview", "not-prose"], href: path, target: "_blank", rel: ["noopener", "noreferrer"] },
        children: [
            {
                type: "element",
                tagName: "span",
                properties: { className: ["pdf-preview-header"] },
                children: [
                    {
                        type: "element",
                        tagName: "span",
                        properties: { className: ["pdf-preview-type"], ariaHidden: "true" },
                        children: [{ type: "text", value: "PDF" }],
                    },
                    { type: "text", value: filename },
                ],
            },
            {
                type: "element",
                tagName: "img",
                properties: { src: path.replace(/\.pdf$/i, ".webp"), alt: "", loading: "lazy", decoding: "async" },
                children: [],
            },
        ],
    };
}

/** 画像のキャプション処理の後にPDFカードを組み立てる。 */
export function rehypePdfPreview() {
    return (tree: HtmlNode) => {
        if (tree.type !== "root" || !tree.children) return;
        tree.children = tree.children.map((node) => {
            const path = node.properties?.src;
            return node.tagName === "pdf-preview" && typeof path === "string" ? pdfCard(path) : node;
        });
    };
}
