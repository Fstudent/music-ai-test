export type LyriaModel = {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  duration: string;
};

export const LYRIA_MODELS: LyriaModel[] = [
  {
    id: "lyria-3-clip-preview",
    label: "Lyria 3 Clip",
    shortLabel: "Clip",
    description:
      "短い試聴・ループ向け。約30秒・高速・安価。プロンプトの試行錯誤に最適。",
    duration: "約30秒",
  },
  {
    id: "lyria-3-pro-preview",
    label: "Lyria 3 Pro",
    shortLabel: "Pro",
    description:
      "本格制作向け。最大約3分・楽曲構成あり。生成に数十秒〜数分かかります（有料）。",
    duration: "最大約3分",
  },
];

export const DEFAULT_LYRIA_MODEL = LYRIA_MODELS[0].id;

export function findModel(id: string | undefined | null): LyriaModel {
  return LYRIA_MODELS.find((m) => m.id === id) ?? LYRIA_MODELS[0];
}
