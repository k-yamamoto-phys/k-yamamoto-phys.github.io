import { MetadataGenerator } from "@/app/lib/metadata";
import type { Metadata } from "next";
import { convertMarkdownToHtml } from "@/app/lib/markdown";
import md_content from "@/group/research_ja.md";
import { PressReleases } from "@/app/ui/server/press_release";
import { IoIosArrowDown } from "react-icons/io";

export async function generateMetadata(): Promise<Metadata> {
    return MetadataGenerator(`研究`, `非平衡量子多体物理に関する山本グループの研究テーマとプレスリリース`, '/ja/research', "ja");
}

export default async function Pages() {
    const htmlContent = (await convertMarkdownToHtml(md_content as string)).replace(
        "<h2>研究の詳細</h2>",
        '<h2 id="research-details" class="scroll-mt-28">研究の詳細</h2>',
    );
    return (
        <div className="mt-3">
            <div className="prose mx-2 px-2"><h1>研究</h1></div>
            <nav className="not-prose mx-4 mb-8 flex flex-wrap gap-3" aria-label="研究ページ内メニュー"><a href="#research-details" className="btn btn-outline btn-primary">
                    研究の詳細
                    <IoIosArrowDown aria-hidden="true" />
                </a>
                <a href="#press-releases" className="btn btn-outline btn-primary">
                    プレスリリース
                    <IoIosArrowDown aria-hidden="true" />
                </a>
                
            </nav>
            <section id="research" className="scroll-mt-28">
                <div className="prose m-2 p-2" dangerouslySetInnerHTML={{ __html: htmlContent || "" }} />
            </section>
            <section id="press-releases" className="prose m-2 scroll-mt-28 p-2">
                <h2>プレスリリース</h2>
                <PressReleases lang="ja" />
            </section>
        </div>
    )
}
