"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { useLanguage } from "@/lib/i18n";

export function CopyLatex({ latex }: { latex: string }) {
  const { language } = useLanguage();
  const zh = language === "zh";
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(latex);
      setState("copied");
    } catch {
      setState("failed");
    }
    window.setTimeout(() => setState("idle"), 1600);
  }
  return <button type="button" className="formula-copy" onClick={copy} title={latex} aria-label={zh ? "复制 LaTeX 源码" : "Copy LaTeX source"}>
    {state === "copied" ? <Check size={13}/> : <Copy size={13}/>}
    <span aria-live="polite">{state === "copied" ? (zh ? "已复制" : "Copied") : state === "failed" ? (zh ? "复制失败" : "Copy failed") : "LaTeX"}</span>
  </button>;
}
