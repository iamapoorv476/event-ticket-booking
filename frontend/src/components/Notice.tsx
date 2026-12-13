import type { ReactNode } from "react";

const tones = {
  error: "border-vermilion-deep bg-vermilion/10 text-ink",
  success: "border-teal bg-teal/10 text-ink",
  info: "border-ink/40 bg-ink/5 text-ink",
} as const;

/** Errors are announced immediately (alert); other notices politely (status). */
export function Notice({ tone, children }: { tone: keyof typeof tones; children: ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-2xl border-l-4 px-4 py-3 text-sm ${tones[tone]}`}>
      {children}
    </div>
  );
}