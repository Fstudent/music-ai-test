# Lyria Studio — AI Music Generator

Google Gemini API（[Lyria 3 Pro Preview](https://ai.google.dev/gemini-api/docs/music-generation)）を使った、テキストから楽曲を生成するシンプルな Web アプリです。執筆や読書、映像のための BGM 制作を想定しています。

- **Framework**: Next.js 16 (App Router) + React 19
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4 + shadcn/ui スタイル
- **AI**: `@google/genai` SDK / `lyria-3-clip-preview`（既定）または `lyria-3-pro-preview`
- **Output**: 44.1 kHz ステレオ `audio/mpeg` (MP3)

## 機能

- プロンプトから楽曲を生成
- **モデル切り替え**: 30 秒の Clip（高速・安価）と 最大 3 分の Pro（高品質）を選択可能
- ジャンル別プリセット（Mystery / Lo-fi / Epic Cinematic / Ambient / Fantasy Tavern / Jazz Noir）
- 再生・一時停止・停止・シークができるシンプルな音楽プレイヤー
- 生成された音声ファイル（MP3）のダウンロード
- Lyria が返す構造メモ／歌詞のプレビュー
- 課金切れ・認証失敗などのエラーをユーザー向けに分かりやすく整形
- ダークモード基調のミニマルな UI

## セットアップ

```bash
npm install
```

`.env.local` を作成し、[Google AI Studio](https://aistudio.google.com/app/apikey) で取得した API キーを設定します。

```env
NEXT_PUBLIC_GEMINI_API_KEY=YOUR_API_KEY
```

> ⚠️ `NEXT_PUBLIC_` プレフィックスはクライアントにも露出する設定名ですが、本アプリでは API ルート (`app/api/generate-music/route.ts`) からサーバーサイドで読み出して利用します。本番運用では `GEMINI_API_KEY` に変更し、クライアントへの露出を避けることを推奨します。

## 開発サーバー起動

```bash
npm run dev
```

`http://localhost:3000` を開きます。

## 使い方

1. 上部のプリセットボタンから曲のスタイルを選ぶ、またはテキストエリアに自由に曲のイメージを入力します。
2. **「音楽を生成」** をクリック。Lyria 3 Pro による生成はおおむね数十秒〜数分かかります。
3. 生成が完了したら、右側のプレイヤーで試聴し、`ダウンロード` ボタンから `.mp3` を保存できます。

## API リファレンス（本アプリ実装）

`POST /api/generate-music`

```ts
// Request
{
  "prompt": "雨の降る夜のミステリー小説に合う、静かなピアノ曲。",
  "model": "lyria-3-clip-preview" // または "lyria-3-pro-preview"。省略時は Clip。
}

// Response (success)
{
  "audio": "<base64 audio>",
  "mimeType": "audio/mpeg", // Lyria 3 のデフォルト出力は MP3
  "lyrics": "<song structure / lyrics text or null>",
  "model": "lyria-3-clip-preview"
}

// Response (error - 例: 課金切れ)
{
  "error": "Gemini API のクレジットが不足しています…",
  "hint": "Clip ($0.05/曲 目安) は Pro ($0.08/曲 目安) より安価です。…",
  "link": "https://ai.studio/projects"
}
```

主なエラーステータス:

- `429 RESOURCE_EXHAUSTED` — プリペイド残高が 0。AI Studio で課金チャージ。
- `403/401` — API キー無効またはアクセス権なし。
- `404` — モデル ID が無効。
- `400` — リクエスト不正（プロンプトのセーフティ違反等を含む）。

内部的には次の SDK コールを行っています。

```ts
const ai = new GoogleGenAI({ apiKey });
await ai.models.generateContent({
  model: "lyria-3-pro-preview",
  contents: prompt,
  config: {
    responseModalities: ["AUDIO", "TEXT"],
  },
});
```

> 公式ドキュメント上は `responseMimeType: "audio/wav"` で WAV 出力を指定する例が紹介されていますが、本記事執筆時点の Gemini API では `responseMimeType` は `text/plain` / `application/json` などテキスト系 MIME しか受け付けず、`audio/wav` を渡すと `400 INVALID_ARGUMENT` で失敗します。そのため本実装ではデフォルト出力（MP3）を採用しています。

## ライセンス

MIT
