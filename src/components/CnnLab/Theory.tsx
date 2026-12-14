import { LocalizedContent } from "@/lib/localized-content";
import type { ReactNode } from "react";
import { cnnLessons } from "@/content/cnn-theory";

/** `formulas` are server-rendered <Formula> nodes, one per lesson, so KaTeX never ships to the client. */
export function Theory({ open, formulas }: { open: (workspace: number) => void; formulas: ReactNode[] }) {
  return <LocalizedContent><div className="cnn-grid cnn-theory">
    {cnnLessons.map(({ title, symbols, explanation, example, workspace }, i) => <details className="cnn-card" key={title}>
      <summary>{title}</summary>
      {formulas[i]}
      {/* Lesson bodies are written in Chinese only; mark them so English-mode readers pronounce them correctly. */}
      <p lang="zh">{symbols}</p><p lang="zh">{explanation}</p><p lang="zh">{example}</p>
      <button onClick={() => open(workspace)}>{workspace ? "Open training bench" : "Open convolution explorer"}</button>
    </details>)}
  </div></LocalizedContent>;
}
