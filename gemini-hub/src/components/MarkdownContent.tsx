import { memo, useMemo, type CSSProperties } from "react";
import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark, oneLight } from "react-syntax-highlighter/dist/esm/styles/prism";

function getDark(): boolean {
  return document.documentElement.classList.contains("dark");
}

export const MarkdownContent = memo(function MarkdownContent({
  text,
}: {
  text: string;
}) {
  const dark = getDark();
  const prismStyle = (dark ? oneDark : oneLight) as Record<string, CSSProperties>;

  const components: Components = useMemo(
    () => ({
      code({ className, children }) {
        const match = /language-(\w+)/.exec(className ?? "");
        const lang = match?.[1];
        const codeText = String(children).replace(/\n$/, "");
        if (className?.includes("language-") && lang) {
          return (
            <SyntaxHighlighter
              style={prismStyle}
              language={lang}
              PreTag="div"
              className="rounded-lg text-sm !my-3 !p-4 border border-slate-200/80 dark:border-slate-700/80"
            >
              {codeText}
            </SyntaxHighlighter>
          );
        }
        return (
          <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-sm font-mono">
            {children}
          </code>
        );
      },
    }),
    [prismStyle],
  );

  return (
    <div className="prose prose-slate dark:prose-invert max-w-none prose-pre:bg-transparent prose-pre:p-0 prose-headings:scroll-mt-20 prose-a:text-indigo-600 dark:prose-a:text-indigo-400">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {text}
      </ReactMarkdown>
    </div>
  );
});
