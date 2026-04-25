import { NextResponse } from "next/server";
import {
  GoogleGenAI,
  type GenerateContentResponse,
  type SafetyRating,
} from "@google/genai";

import { DEFAULT_LYRIA_MODEL, LYRIA_MODELS } from "@/lib/models";

export const runtime = "nodejs";
// Lyria 3 Pro は最大 ~3 分の音声を返す可能性があるため、Vercel Edge のデフォルト
// 10 秒制限を避けるため Node.js ランタイム + maxDuration を延長。
export const maxDuration = 300;

const ALLOWED_MODELS = new Set(LYRIA_MODELS.map((m) => m.id));

type GenerateRequestBody = {
  prompt?: string;
  model?: string;
};

type ErrorPayload = {
  error: string;
  hint?: string;
  link?: string;
  diagnostics?: Record<string, unknown>;
};

/**
 * Lyria 3 (Clip / Pro Preview) による音楽生成エンドポイント。
 *
 * - Model: `lyria-3-clip-preview` (default) または `lyria-3-pro-preview`
 * - responseModalities: ["AUDIO", "TEXT"]
 *
 * 公式ドキュメントには `responseMimeType: "audio/wav"` で WAV 出力を選べる
 * 旨の記述がありますが、現行の Gemini API では `responseMimeType` が
 * テキスト系 MIME しか受け付けず、`audio/wav` を渡すと 400 になります。
 * そのため本実装では `responseMimeType` を指定せず、Lyria 3 のデフォルト
 * 出力（MP3）を使用しています。
 */
export async function POST(request: Request) {
  let body: GenerateRequestBody;
  try {
    body = (await request.json()) as GenerateRequestBody;
  } catch {
    return errorResponse(
      { error: "リクエストボディの JSON が不正です。" },
      400,
    );
  }

  const prompt = body.prompt?.trim();
  if (!prompt) {
    return errorResponse(
      { error: "プロンプトが空です。曲のイメージを入力してください。" },
      400,
    );
  }

  const requestedModel = body.model?.trim();
  const model =
    requestedModel && ALLOWED_MODELS.has(requestedModel)
      ? requestedModel
      : DEFAULT_LYRIA_MODEL;

  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) {
    return errorResponse(
      {
        error:
          "NEXT_PUBLIC_GEMINI_API_KEY が設定されていません。.env.local を確認してください。",
      },
      500,
    );
  }

  try {
    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseModalities: ["AUDIO", "TEXT"],
      },
    });

    const extracted = extractAudioAndText(response);

    if (!extracted.audioBase64) {
      // 失敗時はサーバーログにレスポンス全体を残してデバッグ可能にする。
      console.warn(
        "[generate-music] no audio returned. response shape:",
        JSON.stringify(
          {
            modelVersion: response.modelVersion,
            promptFeedback: response.promptFeedback,
            candidateCount: response.candidates?.length,
            candidates: response.candidates?.map((c) => ({
              finishReason: c.finishReason,
              finishMessage: c.finishMessage,
              safetyRatings: c.safetyRatings,
              partKinds: c.content?.parts?.map((p) => kindOfPart(p)),
            })),
            usageMetadata: response.usageMetadata,
          },
          null,
          2,
        ),
      );

      return buildNoAudioError(response, model);
    }

    return NextResponse.json({
      audio: extracted.audioBase64,
      mimeType: extracted.mimeType,
      lyrics: extracted.text || null,
      model,
    });
  } catch (error) {
    console.error("[generate-music] error:", error);
    return mapSdkError(error);
  }
}

// ---- helpers ---------------------------------------------------------------

type Extracted = {
  audioBase64: string | null;
  mimeType: string;
  text: string;
};

function extractAudioAndText(response: GenerateContentResponse): Extracted {
  let audioBase64: string | null = null;
  let mimeType = "audio/mpeg";
  const textChunks: string[] = [];

  // すべての candidate を走査（通常 1 件だが念のため）
  for (const candidate of response.candidates ?? []) {
    for (const part of candidate.content?.parts ?? []) {
      if (!audioBase64 && part.inlineData?.data) {
        audioBase64 = part.inlineData.data;
        if (part.inlineData.mimeType) {
          mimeType = part.inlineData.mimeType;
        }
      } else if (part.text) {
        textChunks.push(part.text);
      }
    }
  }

  return {
    audioBase64,
    mimeType,
    text: textChunks.join("\n").trim(),
  };
}

function kindOfPart(part: unknown): string {
  const p = part as {
    inlineData?: { mimeType?: string };
    text?: string;
    fileData?: unknown;
  };
  if (p.inlineData) return `inlineData(${p.inlineData.mimeType ?? "?"})`;
  if (p.text) return "text";
  if (p.fileData) return "fileData";
  return "unknown";
}

function buildNoAudioError(response: GenerateContentResponse, model: string) {
  const blockReason = response.promptFeedback?.blockReason as
    | string
    | undefined;
  const blockMessage = response.promptFeedback?.blockReasonMessage;
  const finishReason = response.candidates?.[0]?.finishReason as
    | string
    | undefined;
  const finishMessage = response.candidates?.[0]?.finishMessage;
  const safetyRatings = response.candidates?.[0]?.safetyRatings;

  const diagnostics: Record<string, unknown> = {
    model,
    blockReason,
    blockMessage,
    finishReason,
    finishMessage,
    blockedSafetyCategories: blockedCategories(safetyRatings),
  };

  // 1) プロンプト自体がブロックされた場合
  if (blockReason && blockReason !== "BLOCKED_REASON_UNSPECIFIED") {
    return errorResponse(
      {
        error: `プロンプトが Gemini のセーフティポリシーでブロックされました（${blockReason}）。`,
        hint:
          blockMessage ??
          "暴力・著名人・著作権を連想させる語を避け、シーンや楽器・雰囲気の描写中心に書き換えてみてください。",
        diagnostics,
      },
      400,
    );
  }

  // 2) 生成途中で停止した場合（SAFETY / RECITATION など）
  if (finishReason && finishReason !== "STOP" && finishReason !== "FINISH_REASON_UNSPECIFIED") {
    return errorResponse(
      {
        error: `モデルが音声を返さずに停止しました（finishReason: ${finishReason}）。`,
        hint:
          finishMessage ??
          (finishReason === "SAFETY"
            ? "プロンプトを安全な表現に書き換えてみてください。"
            : finishReason === "RECITATION"
              ? "実在の楽曲・アーティスト名・著作権のある歌詞を含めず、ジャンルや雰囲気で描写してみてください。"
              : finishReason === "MAX_TOKENS"
                ? "プロンプトを短くしてもう一度お試しください。"
                : "別のプロンプトでお試しください。"),
        diagnostics,
      },
      502,
    );
  }

  // 3) finishReason が STOP なのに音声が無い場合（テキストのみ返ってきた）
  return errorResponse(
    {
      error:
        "音声データが返されませんでした。モデルが楽曲構造の説明テキストのみを返した可能性があります。",
      hint: "もう一度実行するか、プロンプトの先頭に『次のシーンに合うインストゥルメンタル楽曲を作ってください:』など、楽曲生成の意図を明示してみてください。",
      diagnostics,
    },
    502,
  );
}

function blockedCategories(ratings?: SafetyRating[]): string[] | undefined {
  if (!ratings) return undefined;
  return ratings
    .filter((r) => r.blocked)
    .map((r) => `${r.category ?? "?"}=${r.probability ?? "?"}`);
}

function errorResponse(payload: ErrorPayload, status: number) {
  return NextResponse.json(payload, { status });
}

function mapSdkError(error: unknown) {
  const rawMessage =
    error instanceof Error ? error.message : "不明なエラーが発生しました。";

  // Gemini SDK は HTTP エラーを Error.message に JSON 文字列で詰める実装。
  // ステータスコードと API 側エラーメッセージを抜き出してユーザー向けに整形する。
  const parsed = tryExtractApiError(rawMessage);

  if (parsed?.code === 429) {
    return errorResponse(
      {
        error:
          "Gemini API のクレジットが不足しています（プリペイド残高 0）。Lyria 3 は有料モデルのため、AI Studio で課金設定を確認してください。",
        hint:
          "Clip ($0.05/曲 目安) は Pro ($0.08/曲 目安) より安価です。残高を補充してから再試行してください。",
        link: "https://ai.studio/projects",
      },
      429,
    );
  }

  if (parsed?.code === 403 || parsed?.code === 401) {
    return errorResponse(
      {
        error:
          "API キーが無効か、Lyria 3 へのアクセス権がありません。AI Studio で API キーと請求設定を確認してください。",
        link: "https://aistudio.google.com/app/apikey",
      },
      parsed.code,
    );
  }

  if (parsed?.code === 404) {
    return errorResponse(
      {
        error:
          "指定したモデルが見つかりませんでした。`lyria-3-clip-preview` または `lyria-3-pro-preview` をご利用ください。",
      },
      404,
    );
  }

  if (parsed?.code === 400) {
    return errorResponse(
      {
        error: `リクエストが拒否されました: ${parsed.message ?? rawMessage}`,
      },
      400,
    );
  }

  return errorResponse(
    { error: `音楽生成に失敗しました: ${parsed?.message ?? rawMessage}` },
    parsed?.code && parsed.code >= 400 && parsed.code < 600 ? parsed.code : 500,
  );
}

function tryExtractApiError(
  message: string,
): { code?: number; message?: string } | null {
  // Gemini SDK のエラー形式: `<HTTP STATUS> <STATUS TEXT> {"error":{"code":..,"message":..}}`
  const jsonStart = message.indexOf("{");
  if (jsonStart === -1) return null;

  try {
    const json = JSON.parse(message.slice(jsonStart));
    const err = (json as { error?: { code?: number; message?: string } }).error;
    if (!err) return null;
    return { code: err.code, message: err.message };
  } catch {
    return null;
  }
}
