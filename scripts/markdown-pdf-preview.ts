type HtmlNode = {
    type: string;
    tagName?: string;
    properties?: Record<string, unknown>;
    children?: HtmlNode[];
    value?: string;
};

const localPdfPath = /^\/(?:[\w-]+\/)*[\w.-]+\.pdf$/i;

function previewPath(node: HtmlNode) {
    const code = node.children?.[0];
    if (node.tagName !== "pre" || code?.tagName !== "code") return;

    const classes = code.properties?.className;
    if (!Array.isArray(classes) || !classes.includes("language-pdf-preview")) return;

    const path = code.children?.[0]?.value?.trim();
    if (path && localPdfPath.test(path)) return path;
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

/** 独立した pdf-preview コードブロックを、PDFリンク付きのカードに変換する。 */
export function rehypePdfPreview() {
    return (tree: HtmlNode) => {
        if (tree.type !== "root" || !tree.children) return;
        tree.children = tree.children.map((node) => {
            const path = previewPath(node);
            return path ? pdfCard(path) : node;
        });
    };
}
