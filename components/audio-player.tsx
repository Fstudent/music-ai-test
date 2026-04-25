"use client";

import * as React from "react";
import { Download, Pause, Play, Square } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type AudioPlayerProps = {
  src: string | null;
  filename?: string;
};

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0");
  return `${mins}:${secs}`;
}

export function AudioPlayer({
  src,
  filename = "lyria-track.wav",
}: AudioPlayerProps) {
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [duration, setDuration] = React.useState(0);
  const [currentTime, setCurrentTime] = React.useState(0);

  const handleLoadStart = React.useCallback(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  const handleTogglePlay = React.useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, []);

  const handleStop = React.useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    setIsPlaying(false);
    setCurrentTime(0);
  }, []);

  const handleSeek = React.useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const audio = audioRef.current;
      if (!audio) return;
      const value = Number(event.target.value);
      audio.currentTime = value;
      setCurrentTime(value);
    },
    [],
  );

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const disabled = !src;

  return (
    <div className="flex flex-col gap-4">
      <audio
        ref={audioRef}
        src={src ?? undefined}
        preload="metadata"
        onLoadStart={handleLoadStart}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        className="hidden"
      />

      <div className="flex items-center gap-3">
        <Button
          type="button"
          size="icon"
          variant="default"
          disabled={disabled}
          onClick={handleTogglePlay}
          aria-label={isPlaying ? "一時停止" : "再生"}
          className="h-12 w-12 rounded-full"
        >
          {isPlaying ? (
            <Pause className="!size-5" />
          ) : (
            <Play className="!size-5 translate-x-[1px]" />
          )}
        </Button>

        <Button
          type="button"
          size="icon"
          variant="outline"
          disabled={disabled}
          onClick={handleStop}
          aria-label="停止"
          className="h-12 w-12 rounded-full"
        >
          <Square className="!size-4" />
        </Button>

        <div className="ml-1 flex flex-1 flex-col gap-2">
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={currentTime}
            onChange={handleSeek}
            disabled={disabled || duration === 0}
            className={cn(
              "h-1.5 w-full appearance-none rounded-full bg-muted outline-none",
              "[&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:transition-transform hover:[&::-webkit-slider-thumb]:scale-110",
              "[&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-primary",
              disabled && "opacity-40",
            )}
            style={{
              background: `linear-gradient(to right, var(--primary) 0%, var(--primary) ${progress}%, var(--muted) ${progress}%, var(--muted) 100%)`,
            }}
          />
          <div className="flex items-center justify-between text-xs tabular-nums text-muted-foreground">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <Button
          type="button"
          variant="secondary"
          disabled={disabled}
          asChild={!disabled}
        >
          {disabled ? (
            <span>
              <Download className="!size-4" />
              ダウンロード
            </span>
          ) : (
            <a href={src ?? "#"} download={filename}>
              <Download className="!size-4" />
              ダウンロード
            </a>
          )}
        </Button>
      </div>
    </div>
  );
}
