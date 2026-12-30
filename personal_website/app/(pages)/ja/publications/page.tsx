import type { ResolvingMetadata, Metadata } from "next";
import { MetadataGenerator } from "@/app/lib/metadata";
import paper_data from "@/personal/paper_regular.yml"
import conference_data from "@/personal/paper_conference.yml"
import { convertMarkdownToHtml } from "@/app/lib/markdown"
import React from "react";
import { FiExternalLink } from "react-icons/fi";
type Paper = {
    title: string;
    authors: string;
    arXiv?: string;
    year?: number;
    note?: string;
    articleType?: "review";
    journal?: {
        name: string;
        url: string;
    } | null;
}
export async function generateMetadata(): Promise<Metadata> {
    return MetadataGenerator(`出版物`, `山本和樹の学術出版物一覧`, '/ja/publications');
}

export default async function Page() {
    const regular_paper = paper_data as Paper[];
    const preprints = regular_paper.filter(p => p.journal === null);
    const review_articles = regular_paper.filter(p => p.journal !== null && p.articleType === "review");
    const original_papers = regular_paper.filter(p => p.journal !== null && p.articleType !== "review");
    const total_published_count = original_papers.length + review_articles.length;
    const original_papers_by_year = Object.entries(
        original_papers.reduce((acc, paper) => {
            const year = paper.year || 'Unknown';
            if (!acc[year]) acc[year] = [];
            acc[year].push(paper);
            return acc;
        }, {} as Record<string | number, Paper[]>)
    ).sort(([yearA], [yearB]) => Number(yearB) - Number(yearA))
        .map(([year, data]) => ({ year, data }));
    const conference_paper = conference_data as Paper[];
    return (
        <div className="m-2 p-2 prose">
            <h1>出版物</h1>
            <ul className="publication-profile-links not-prose" aria-label="外部の論文プロフィール">
                <li>
                    <a href="https://scholar.google.com/citations?user=qF3OqP0AAAAJ&hl=ja&oi=sra" target="_blank" rel="noopener noreferrer">
                        <span>Google Scholar</span>
                        <FiExternalLink aria-hidden="true" />
                    </a>
                </li>
                <li>
                    <a href="https://www.webofscience.com/wos/author/record/ACR-5130-2022" target="_blank" rel="noopener noreferrer">
                        <span>Web of Science</span>
                        <FiExternalLink aria-hidden="true" />
                    </a>
                </li>
            </ul>
            <h2>プレプリント</h2>
            <ul className="list-none">
                {
                    preprints.map((paper, index, array) => (
                        <PaperItem key={index} paper={paper} number={array.length - index + total_published_count} />
                    ))
                }
            </ul>
            {review_articles.length > 0 && (
                <>
                    <h2>総説論文</h2>
                    <ul className="list-none">
                        {review_articles.map((paper, index) => (
                            <PaperItem key={index} paper={paper} number={total_published_count - index} />
                        ))}
                    </ul>
                </>
            )}
            <h2>査読付き原著論文</h2>
            {
                original_papers_by_year.map(({ year, data }, index) => (
                    <React.Fragment key={index}>
                    <h3>{year}</h3>
                    <ul className="list-none">
                        {
                            data.map((paper, index, array) => (
                                <PaperItem key={index} paper={paper} number={original_papers.length - original_papers.indexOf(paper)} />
                            ))
                        }
                    </ul>
                    </React.Fragment>))
            }
            <h2>国際会議会議録</h2>
            <ul className="list-none">
                {
                    conference_paper.map((paper, index, array) => (
                        <PaperItem key={index} paper={paper} number={array.length - index} />
                    ))
                }
            </ul>
            <h2>その他</h2>
            <ul className="list-none">
                <li><a href="https://repository.kulib.kyoto-u.ac.jp/dspace/handle/2433/283521" rel="noopener noreferrer" target="_blank">博士論文</a></li>
                <li>修士論文</li>
            </ul>
        </div>
    );
}
async function PaperItem({ paper, number }: { paper: Paper, number: number }) {
    const markdownContent = await convertMarkdownToHtml(paper.title);
    const noteContent = paper.note ? await convertMarkdownToHtml(paper.note) : null;
    return (
        <li className="publication-item">
            <span className="publication-number">{number}.</span>
            <div className="publication-body">
                <div className="publication-title" dangerouslySetInnerHTML={{ __html: markdownContent || "" }} />
                <p className="publication-authors"><UnderlinedText text={paper.authors} target={`Kazuki Yamamoto`} /></p>
                <p className="publication-links">
                {paper.journal === null ?
                    (<a href={`https://arxiv.org/abs/${paper.arXiv}`} target="_blank" rel="noopener noreferrer">arXiv:{paper.arXiv}</a>) :
                    (<><a href={paper.journal?.url} target="_blank" rel="noopener noreferrer">{paper.journal?.name}</a>{
                        paper.arXiv && <>{` (`}<a href={`https://arxiv.org/abs/${paper.arXiv}`} target="_blank" rel="noopener noreferrer">arXiv:{paper.arXiv}</a>{`)`}</>
                    }
                    </>)
                }
                </p>
                {noteContent && <div className="publication-note" dangerouslySetInnerHTML={{ __html: noteContent }} />}
            </div>
        </li>
    );
}

function UnderlinedText({ text, target }: { text: string, target: string }) {
    const parts = text.split(target); // ターゲット文字で分割

    return (
        <>
            {parts.map((part, i) => (
                <React.Fragment key={i}>
                    {part}
                    {i < parts.length - 1 && <u>{target}</u>}
                </React.Fragment>
            ))}
        </>
    );
}
