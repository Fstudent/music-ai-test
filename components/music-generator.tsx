"use client";

import * as React from "react";
import {
  AlertCircle,
  ExternalLink,
  Loader2,
  Music4,
  Sparkles,
  Wand2,
} from "lucide-react";

import { AudioPlayer } from "@/components/audio-player";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  DEFAULT_LYRIA_MODEL,
  LYRIA_MODELS,
  findModel,
} from "@/lib/models";
import { PRESETS, type Preset } from "@/lib/presets";
import { cn } from "@/lib/utils";

type GenerateResponse = {
  audio: string;
  mimeType: string;
  lyrics: string | null;
  model: string;
};

type GenerateError = {
  error: string;
  hint?: string;
  link?: string;
  diagnostics?: Record<string, unknown>;
};

type DisplayError = {
  message: string;
  hint?: string;
  link?: string;
  diagnostics?: Record<string, unknown>;
};

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const length = binary.length;
  const bytes = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function extensionFromMime(mimeType: string | null): string {
  if (!mimeType) return "mp3";
  if (mimeType.includes("wav")) return "wav";
  if (mimeType.includes("mpeg") || mimeType.includes("mp3")) return "mp3";
  if (mimeType.includes("ogg")) return "ogg";
  if (mimeType.includes("flac")) return "flac";
  return "mp3";
}

export function MusicGenerator() {
  const [prompt, setPrompt] = React.useState("");
  const [activePresetId, setActivePresetId] = React.useState<string | null>(
    null,
  );
  const [modelId, setModelId] = React.useState<string>(DEFAULT_LYRIA_MODEL);
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [audioUrl, setAudioUrl] = React.useState<string | null>(null);
  const [audioMimeType, setAudioMimeType] = React.useState<string | null>(null);
  const [lyrics, setLyrics] = React.useState<string | null>(null);
  const [error, setError] = React.useState<DisplayError | null>(null);

  React.useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const handlePresetSelect = (preset: Preset) => {
    setActivePresetId(preset.id);
    setPrompt(preset.prompt);
  };

  const activeModel = findModel(modelId);

  const handleGenerate = async () => {
    const trimmed = prompt.trim();
    if (!trimmed) {
      setError({ message: "曲のイメージを入力してください。" });
      return;
    }

    setError(null);
    setIsGenerating(true);

    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setAudioMimeType(null);
    setLyrics(null);

    try {
      const res = await fetch("/api/generate-music", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: trimmed, model: modelId }),
      });

      const data = (await res.json()) as GenerateResponse | GenerateError;

      if (!res.ok || "error" in data) {
        if ("error" in data) {
          setError({
            message: data.error,
            hint: data.hint,
            link: data.link,
            diagnostics: data.diagnostics,
          });
        } else {
          setError({
            message: "音楽生成中にエラーが発生しました。",
          });
        }
        return;
      }

      const mime = data.mimeType || "audio/mpeg";
      const blob = base64ToBlob(data.audio, mime);
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);
      setAudioMimeType(mime);
      setLyrics(data.lyrics);
    } catch (caught) {
      const message =
        caught instanceof Error
          ? caught.message
          : "予期しないエラーが発生しました。";
      setError({ message });
    } finally {
      setIsGenerating(false);
    }
  };

  const filename = React.useMemo(() => {
    const slug = (
      activePresetId ?? prompt.slice(0, 24).replace(/\s+/g, "-")
    )
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "")
      .slice(0, 32);
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T-]/g, "");
    const ext = extensionFromMime(audioMimeType);
    return `lyria-${slug || "track"}-${stamp}.${ext}`;
  }, [activePresetId, prompt, audioMimeType]);

  return (
    <div className="grid gap-6 md:grid-cols-[1.1fr_0.9fr]">
      {/* 左カラム: プロンプト入力 */}
      <Card className="overflow-hidden border-border/60 bg-card/60 backdrop-blur">
        <CardHeader className="gap-2">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
            <Wand2 className="size-3.5" />
            Compose
          </div>
          <CardTitle className="text-2xl font-semibold">
            曲のイメージを言葉で描く
          </CardTitle>
          <CardDescription>
            ジャンル・楽器・テンポ・場面などを具体的に書くほど、Lyria 3
            は意図に沿った楽曲を生成します。
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              モデル
            </p>
            <div className="grid grid-cols-2 gap-2">
              {LYRIA_MODELS.map((model) => {
                const active = model.id === modelId;
                return (
                  <button
                    key={model.id}
                    type="button"
                    onClick={() => setModelId(model.id)}
                    disabled={isGenerating}
                    className={cn(
                      "group relative flex h-full flex-col items-start gap-1 overflow-hidden rounded-lg border px-3 py-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-60",
                      active
                        ? "border-primary/60 bg-primary/10 text-foreground shadow-[0_0_0_1px_var(--primary)]"
                        : "border-border/60 bg-background/40 hover:border-border hover:bg-accent/40",
                    )}
                  >
                    <span className="flex w-full items-center justify-between text-sm font-medium">
                      {model.label}
                      <span
                        className={cn(
                          "rounded-full border px-1.5 py-0.5 text-[10px] font-normal uppercase tracking-wider",
                          active
                            ? "border-primary/40 text-primary"
                            : "border-border/60 text-muted-foreground",
                        )}
                      >
                        {model.duration}
                      </span>
                    </span>
                    <span className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                      {model.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                プリセット
              </p>
              {activePresetId && (
                <button
                  type="button"
                  onClick={() => {
                    setActivePresetId(null);
                    setPrompt("");
                  }}
                  className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  クリア
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PRESETS.map((preset) => {
                const active = preset.id === activePresetId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handlePresetSelect(preset)}
                    className={cn(
                      "group relative flex h-full flex-col items-start gap-1 overflow-hidden rounded-lg border px-3 py-3 text-left transition-all",
                      active
                        ? "border-primary/60 bg-primary/10 text-foreground shadow-[0_0_0_1px_var(--primary)]"
                        : "border-border/60 bg-background/40 hover:border-border hover:bg-accent/40",
                    )}
                  >
                    <span className="text-sm font-medium">{preset.label}</span>
                    <span className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                      {preset.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="prompt"
              className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              プロンプト
            </label>
            <Textarea
              id="prompt"
              value={prompt}
              onChange={(event) => {
                setPrompt(event.target.value);
                setActivePresetId(null);
              }}
              placeholder="例: 雨の日のミステリー小説に合う、静かなピアノ曲。70 BPM、D minor、チェロとビニールノイズ。"
              rows={8}
              disabled={isGenerating}
              className="min-h-[180px] text-sm leading-relaxed"
            />
            <p className="text-[11px] text-muted-foreground">
              ジャンル・BPM・キー・楽器・雰囲気を組み合わせると精度が上がります。
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="leading-relaxed">{error.message}</p>
                {error.hint && (
                  <p className="text-destructive/80 leading-relaxed">
                    {error.hint}
                  </p>
                )}
                {error.link && (
                  <a
                    href={error.link}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-destructive underline-offset-2 hover:underline"
                  >
                    請求設定を開く
                    <ExternalLink className="size-3" />
                  </a>
                )}
                {error.diagnostics && (
                  <details className="mt-1 text-[11px] text-destructive/70">
                    <summary className="cursor-pointer select-none underline-offset-2 hover:underline">
                      詳細情報を表示
                    </summary>
                    <pre className="mt-1.5 max-h-40 overflow-auto rounded bg-destructive/10 p-2 font-mono text-[10px] leading-relaxed text-destructive/80">
                      {JSON.stringify(error.diagnostics, null, 2)}
                    </pre>
                  </details>
                )}
              </div>
            </div>
          )}

          <Button
            type="button"
            size="xl"
            onClick={handleGenerate}
            disabled={isGenerating || !prompt.trim()}
            className="w-full glow"
          >
            {isGenerating ? (
              <>
                <Loader2 className="!size-5 animate-spin" />
                {activeModel.label} が作曲中…
              </>
            ) : (
              <>
                <Sparkles className="!size-5" />
                音楽を生成
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* 右カラム: 出力プレビュー */}
      <Card className="relative flex flex-col overflow-hidden border-border/60 bg-card/60 backdrop-blur">
        <CardHeader className="gap-2">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
            <Music4 className="size-3.5" />
            Output
          </div>
          <CardTitle className="text-2xl font-semibold">
            生成された楽曲
          </CardTitle>
          <CardDescription>
            プレビュー再生・停止と、生成された音声ファイル（mp3）のダウンロードができます。
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col gap-6">
          <div
            className={cn(
              "relative flex min-h-[180px] flex-1 items-center justify-center overflow-hidden rounded-xl border border-border/60",
              "bg-gradient-to-br from-background/80 via-background/40 to-background/80",
            )}
          >
            <div className="bg-grid pointer-events-none absolute inset-0 opacity-50" />
            {isGenerating ? (
              <div className="relative flex flex-col items-center gap-3 text-muted-foreground">
                <div className="relative flex size-16 items-center justify-center">
                  <span className="absolute inset-0 animate-ping rounded-full bg-primary/20" />
                  <span className="absolute inset-2 animate-pulse rounded-full bg-primary/30" />
                  <Music4 className="relative size-7 text-primary" />
                </div>
                <p className="text-sm">音を紡いでいます…</p>
                <p className="text-[11px]">数十秒〜数分かかることがあります</p>
              </div>
            ) : audioUrl ? (
              <div className="relative flex flex-col items-center gap-3">
                <SoundWave />
                <p className="text-xs text-muted-foreground">
                  プレビュー準備完了
                </p>
              </div>
            ) : (
              <div className="relative flex flex-col items-center gap-2 text-muted-foreground">
                <Music4 className="size-8 opacity-40" />
                <p className="text-sm">まだ楽曲が生成されていません</p>
              </div>
            )}
          </div>

          <AudioPlayer src={audioUrl} filename={filename} />

          {lyrics && (
            <div className="rounded-lg border border-border/60 bg-background/40 p-4">
              <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Lyria の解釈 / 構造メモ
              </p>
              <pre className="max-h-48 overflow-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-foreground/80">
                {lyrics}
              </pre>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// 純粋な見た目用の波形バー。レンダー外で1度だけ生成して安定させる。
const WAVE_BARS = Array.from({ length: 28 }, (_, i) => {
  const seed = (i * 9301 + 49297) % 233280;
  const r1 = seed / 233280;
  const r2 = ((seed * 7) % 233280) / 233280;
  return {
    height: 30 + r1 * 70,
    delay: r2 * 1.2,
  };
});

function SoundWave() {
  return (
    <div className="flex h-20 items-end gap-[3px]">
      {WAVE_BARS.map((bar, index) => (
        <span
          key={index}
          className="w-1 rounded-full bg-primary/70"
          style={{
            height: `${bar.height}%`,
            animation: `pulse 1.6s ease-in-out ${bar.delay}s infinite`,
          }}
        />
      ))}
    </div>
  );
}
