import { AudioLines } from "lucide-react";

import { MusicGenerator } from "@/components/music-generator";

export default function Home() {
  return (
    <main className="relative isolate min-h-screen overflow-hidden">
      {/* 背景: 暗めのグラデーション + ノイズグリッド */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(1200px 600px at 50% -10%, oklch(0.28 0.06 285 / 0.5), transparent 60%), radial-gradient(800px 400px at 90% 110%, oklch(0.30 0.08 320 / 0.35), transparent 60%), var(--background)",
        }}
      />
      <div aria-hidden className="bg-grid pointer-events-none absolute inset-0 -z-10 opacity-40" />

      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-6 py-12 sm:py-16">
        <header className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex size-9 items-center justify-center rounded-lg border border-border/60 bg-card/60 backdrop-blur">
              <AudioLines className="size-4 text-primary" />
            </span>
            <span className="text-sm font-medium tracking-wide">
              Lyria Studio
            </span>
            <span className="ml-2 rounded-full border border-border/60 bg-background/40 px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Lyria 3 · Preview
            </span>
          </div>

          <div className="max-w-2xl space-y-3">
            <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
              テキストから、執筆のための楽曲を。
            </h1>
            <p className="text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
              シーンの空気を言葉で描けば、Google Gemini の Lyria 3 が
              44.1 kHz ステレオの高音質 MP3 として楽曲を生成します。
              短い試聴に最適な <span className="text-foreground">Clip</span> と、
              本格制作向けの <span className="text-foreground">Pro</span>
              を切り替えて、あなたの執筆に寄り添う一曲をどうぞ。
            </p>
          </div>
        </header>

        <MusicGenerator />

        <footer className="mt-auto pt-8 text-center text-[11px] text-muted-foreground">
          Powered by Google Gemini API · Models:{" "}
          <code className="rounded bg-muted/60 px-1.5 py-0.5 text-[10px]">
            lyria-3-clip-preview
          </code>{" "}
          /{" "}
          <code className="rounded bg-muted/60 px-1.5 py-0.5 text-[10px]">
            lyria-3-pro-preview
          </code>
        </footer>
      </div>
    </main>
  );
}
