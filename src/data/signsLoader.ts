export interface SignRecord {
  number: number;
  textTraditional: string;
  textSimplified: string;
  period: string;
  modernTranslation: string;
}

let cachedSigns: SignRecord[] | null = null;
let pendingLoad: Promise<SignRecord[]> | null = null;

/**
 * 动态载入 189 条经文与白话译文。
 * 仅在进入第三轮、判读或规则图鉴的条目查询区时请求，避免占用首屏主包；
 * 载入结果在会话内缓存，重复进入不重复下载。
 */
export function loadSigns(): Promise<SignRecord[]> {
  if (cachedSigns) return Promise.resolve(cachedSigns);
  if (!pendingLoad) {
    pendingLoad = Promise.all([
      import("./189WheelSigns.json"),
      import("./wheelSignTranslations"),
    ])
      .then(([signsModule, translationsModule]) => {
        const raw = signsModule.default as Array<
          Omit<SignRecord, "modernTranslation">
        >;
        const translations = translationsModule.wheelSignTranslations;
        const items: SignRecord[] = raw.map((sign) => ({
          ...sign,
          modernTranslation:
            translations[sign.number] ?? "本条现代译文尚待校对。",
        }));
        cachedSigns = items;
        return items;
      })
      .catch((error: unknown) => {
        pendingLoad = null;
        throw error;
      });
  }
  return pendingLoad;
}
