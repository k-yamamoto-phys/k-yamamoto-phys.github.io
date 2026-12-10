import fs from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { cairoVersion, createCanvas, Image, registerFont, version as canvasVersion } from "canvas";

export const OGPwidth = 1200;
export const OGPheight = 630;

export type OGPLanguage = "ja" | "en";

const utilityDirectory = path.join(process.cwd(), "app/lib/ogp_utility");
const publicDirectory = path.join(process.cwd(), "public");
const outputDirectory = path.join(publicDirectory, "ogp/generated");
const cacheDirectory = path.join(process.cwd(), ".next/cache/site-assets/ogp");
const boldFont = path.join(utilityDirectory, "NotoSansJP-Bold.ttf");
const regularFont = path.join(utilityDirectory, "NotoSansJP-Regular.ttf");
const backgroundPath = path.join(publicDirectory, "images/OMU_photo.png");
const renderInputs = [path.join(utilityDirectory, "createOGP.ts"), boldFont, regularFont, backgroundPath];
let renderFingerprint: { stamp: string; hash: string } | undefined;
let fontsRegistered = false;

function getRenderFingerprint() {
    // 同じプロセスでは、入力に更新がない限りフォントや背景を読み直さない。
    const stamp = renderInputs.map(file => {
        const stats = fs.statSync(file);
        return `${stats.size}:${stats.mtimeMs}:${stats.ctimeMs}`;
    }).join("|");
    if (renderFingerprint?.stamp === stamp) return renderFingerprint.hash;

    const hash = createHash("sha256").update(JSON.stringify([canvasVersion, cairoVersion]));
    for (const file of renderInputs) {
        hash.update(createHash("sha256").update(fs.readFileSync(file)).digest());
    }
    renderFingerprint = { stamp, hash: hash.digest("hex") };
    return renderFingerprint.hash;
}

function writeImage(file: string, image: Buffer) {
    const temporary = `${file}.${randomUUID()}.tmp`;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    try {
        fs.writeFileSync(temporary, image);
        fs.renameSync(temporary, file);
    } finally {
        fs.rmSync(temporary, { force: true });
    }
}

const japanesePageNames: Record<string, string> = {
    home: "ホーム",
    research: "研究",
    project: "プロジェクト",
    access: "アクセス",
    activities: "最近の活動",
    members: "メンバー",
    publications: "出版物",
    presentations: "発表",
    "not-found": "ページが見つかりません（404）",
};

function fileNameFor(pagePath: string, lang: OGPLanguage) {
    const slug = pagePath
        .replace(/^\/+|\/+$/g, "")
        .replace(/^ja(?:\/|$)/, "")
        .replace(/[^a-zA-Z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "home";

    return `${lang}-${slug}.png`;
}

export function resolvePageTitle(title: string, pagePath: string, lang: OGPLanguage) {
    const suppliedTitle = title.trim();
    if (suppliedTitle) return suppliedTitle;

    const slug = pagePath.replace(/^\/+|\/+$/g, "").split("/").pop() || "home";
    if (lang === "ja") return japanesePageNames[slug] ?? slug;

    return slug
        .split(/[-_]+/)
        .filter(Boolean)
        .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
        .join(" ") || "Home";
}

function drawCoverImage(
    context: ReturnType<ReturnType<typeof createCanvas>["getContext"]>,
    image: Image,
) {
    const scale = Math.max(OGPwidth / image.width, OGPheight / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    context.drawImage(image, (OGPwidth - width) / 2, (OGPheight - height) / 2, width, height);
}

function wrapText(
    context: ReturnType<ReturnType<typeof createCanvas>["getContext"]>,
    text: string,
    maxWidth: number,
    lang: OGPLanguage,
) {
    const units = lang === "ja" ? Array.from(text) : text.split(/\s+/);
    const separator = lang === "ja" ? "" : " ";
    const lines: string[] = [];
    let line = "";

    for (const unit of units) {
        const candidate = line ? `${line}${separator}${unit}` : unit;
        if (line && context.measureText(candidate).width > maxWidth) {
            lines.push(line);
            line = unit;
        } else {
            line = candidate;
        }
    }
    if (line) lines.push(line);

    return lines;
}

function titleLayout(
    context: ReturnType<ReturnType<typeof createCanvas>["getContext"]>,
    title: string,
    lang: OGPLanguage,
) {
    const maxWidth = 950;
    const minimumFontSize = lang === "ja" ? 46 : 44;

    for (let fontSize = lang === "ja" ? 72 : 68; fontSize >= minimumFontSize; fontSize -= 2) {
        context.font = `bold ${fontSize}px "Noto Sans JP"`;
        const lines = wrapText(context, title, maxWidth, lang);
        if (lines.length <= 3) return { fontSize, lines };
    }

    context.font = `bold ${minimumFontSize}px "Noto Sans JP"`;
    const lines = wrapText(context, title, maxWidth, lang);
    if (lines.length > 3) {
        const visibleLines = lines.slice(0, 3);
        let lastLine = visibleLines[2];
        while (lastLine && context.measureText(`${lastLine}…`).width > maxWidth) {
            lastLine = lastLine.slice(0, -1).trimEnd();
        }
        visibleLines[2] = `${lastLine}…`;
        return { fontSize: minimumFontSize, lines: visibleLines };
    }

    return { fontSize: minimumFontSize, lines };
}

/**
 * Generate a page-specific OGP image in public/ogp/generated and return its
 * public path. The operation is synchronous because Next.js metadata can also
 * be declared synchronously (for example, the not-found page).
 */
export function createOGP(title: string, pagePath: string, lang: OGPLanguage) {
    const normalizedTitle = resolvePageTitle(title, pagePath, lang);
    const fileName = fileNameFor(pagePath, lang);
    const key = createHash("sha256")
        .update(JSON.stringify([getRenderFingerprint(), lang, normalizedTitle]))
        .digest("hex");
    const cachePath = path.join(cacheDirectory, `${key}.png`);
    let image: Buffer;
    try {
        image = fs.readFileSync(cachePath);
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        image = renderOGP(normalizedTitle, lang);
        writeImage(cachePath, image);
    }
    writeImage(path.join(outputDirectory, fileName), image);
    return `/ogp/generated/${fileName}`;
}

function renderOGP(title: string, lang: OGPLanguage) {
    if (!fontsRegistered) {
        registerFont(boldFont, { family: "Noto Sans JP", weight: "bold" });
        registerFont(regularFont, { family: "Noto Sans JP", weight: "normal" });
        fontsRegistered = true;
    }
    const canvas = createCanvas(OGPwidth, OGPheight);
    const context = canvas.getContext("2d");

    const background = new Image();
    background.src = fs.readFileSync(backgroundPath);
    drawCoverImage(context, background);

    const shade = context.createLinearGradient(0, 0, OGPwidth, 0);
    shade.addColorStop(0, "rgba(5, 22, 42, 0.98)");
    shade.addColorStop(0.68, "rgba(5, 22, 42, 0.90)");
    shade.addColorStop(1, "rgba(5, 22, 42, 0.48)");
    context.fillStyle = shade;
    context.fillRect(0, 0, OGPwidth, OGPheight);

    context.fillStyle = "#38bdf8";
    context.fillRect(84, 82, 92, 8);

    context.textAlign = "left";
    context.textBaseline = "top";
    context.fillStyle = "rgba(255, 255, 255, 0.84)";
    context.font = 'normal 27px "Noto Sans JP"';
    context.fillText(lang === "ja" ? "大阪公立大学 山本グループ" : "Yamamoto Group · Osaka Metropolitan University", 84, 112);

    const { fontSize, lines } = titleLayout(context, title, lang);
    const lineHeight = Math.round(fontSize * 1.35);
    const titleHeight = lines.length * lineHeight;
    const titleTop = Math.max(206, 332 - titleHeight / 2);
    context.fillStyle = "#ffffff";
    context.font = `bold ${fontSize}px "Noto Sans JP"`;
    lines.forEach((line, index) => context.fillText(line, 84, titleTop + index * lineHeight));

    context.fillStyle = "rgba(255, 255, 255, 0.66)";
    context.font = 'normal 22px "Noto Sans JP"';
    context.fillText(
        lang === "ja" ? "非平衡量子多体物性理論研究室" : "Nonequilibrium Quantum Many-Body Physics",
        84,
        548,
    );

    return canvas.toBuffer("image/png");
}
