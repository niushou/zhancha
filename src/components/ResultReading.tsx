import { useState } from "react";
import { BOUNDARY_RECORD_NOTE } from "./BoundaryNote";
import {
  correspondenceFor,
  signTheme,
  type QuestionCategory,
} from "../data/questionCategories";

export interface ResultSign {
  number: number;
  textTraditional: string;
  textSimplified: string;
  period: string;
  modernTranslation: string;
}

interface Props {
  sign: ResultSign;
  category: QuestionCategory;
  trials: Array<{
    faces: Array<{ wheel: number; visible: number | null }>;
    subtotal: number;
  }>;
  isExample: boolean;
  onOpenLibrary: () => void;
}

export function ResultReading({
  sign,
  category,
  trials,
  isExample,
  onOpenLibrary,
}: Props) {
  const [copied, setCopied] = useState(false);
  const correspondence = correspondenceFor(category, sign.number);
  const total = trials.reduce((sum, trial) => sum + trial.subtotal, 0);

  const record = [
    "# 占察札记",
    "",
    `- 日期：${new Date().toLocaleString("zh-CN")}`,
    `- 所观类别：${category.label}（未记录具体问题）`,
    `- 三掷：${trials.map((trial) => trial.faces.map((face) => face.visible ?? "空").join("、") + ` = ${trial.subtotal}`).join("；")}`,
    `- 合数：${total}`,
    `- 经文条目：第 ${sign.number} 相 · ${sign.period} · ${signTheme(sign.number)}`,
    `- 原文：${sign.textSimplified}`,
    `- 白话：${sign.modernTranslation}`,
    `- 相应性提示：${correspondence === "match" ? "与所选类别相合，仍须本人核对所问" : correspondence === "mismatch" ? "与所选类别不相合，按经文先作不相应处理，不强行解释" : "未预设所问，只作经文学习"}`,
    "",
    BOUNDARY_RECORD_NOTE,
  ].join("\n");

  async function copyRecord() {
    try {
      await navigator.clipboard.writeText(record);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  function downloadRecord() {
    const url = URL.createObjectURL(
      new Blob([record], { type: "text/markdown;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `占察札记-${sign.number}相.md`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="result-reading">
      <div className={`correspondence-card ${correspondence}`} role="status">
        <span>
          {correspondence === "match"
            ? "相应性检查 · 类别相合"
            : correspondence === "mismatch"
              ? "相应性检查 · 类别不合"
              : "相应性检查 · 未定所问"}
        </span>
        <strong>
          {correspondence === "match" &&
            `你问的是「${category.label}」，第 ${sign.number} 相属于「${signTheme(sign.number)}」，主题相合。`}
          {correspondence === "mismatch" &&
            `你问的是「${category.label}」，却得「${signTheme(sign.number)}」条目。按经文，这应先判为不相应。`}
          {correspondence === "open" &&
            "起轮前没有定下所观之事，因此不能判断相应与否。"}
        </strong>
        <p>
          {correspondence === "match" &&
            "类别相合只是第一步，还要核对条目是否正对所问的那一件事；相合不等于保证应验。"}
          {correspondence === "mismatch" &&
            "梦参讲记举例：问生意却得病愈之相，即是不相应。此时不要硬套解释；先回礼敬、称名与忏悔，至心后再占，不要连续刷轮求好数。"}
          {correspondence === "open" &&
            "下次先写清一件所问并选定类别，再起轮。先看结果倒推问题，会把占察变成挑答案。"}
        </p>
      </div>

      <div className="reading-grid">
        <article>
          <span>一 · 先读原文</span>
          <h3>
            第 {sign.number} 相 · {sign.period}
          </h3>
          <blockquote>“{sign.textSimplified}。”</blockquote>
          <p className="reading-traditional">
            传统字形：{sign.textTraditional}
          </p>
        </article>
        <article>
          <span>二 · 再看白话</span>
          <h3>{signTheme(sign.number)}</h3>
          <p>{sign.modernTranslation}</p>
          <p className="reading-note">
            白话属现代整理，只释字面，不代替经文，也不断定现实结果。
          </p>
        </article>
        <article>
          <span>三 · 如何理解</span>
          <h3>对着所问读，不泛读</h3>
          <p>{category.reading}</p>
        </article>
        <article>
          <span>四 · 下一步</span>
          <h3>
            {correspondence === "mismatch"
              ? "不相应时，先停"
              : "把提醒落到行动"}
          </h3>
          <p>
            {correspondence === "mismatch"
              ? "回到前行（礼敬、供养、说明所观、称名至千、乞请）后再决定是否重占；多次不相应时先修忏悔与称名，不以次数换结果。"
              : category.action}
          </p>
        </article>
      </div>

      <div className="result-actions">
        <button type="button" className="btn btn-outline" onClick={copyRecord}>
          {copied ? "已复制札记 ✓" : "复制本次札记"}
        </button>
        <button
          type="button"
          className="btn btn-outline"
          onClick={downloadRecord}
        >
          下载札记 .md
        </button>
        <button type="button" className="text-link" onClick={onOpenLibrary}>
          去经文库核对原文与讲记 →
        </button>
        <span className="sr-only" role="status" aria-live="polite">
          {copied ? "占察札记已复制到剪贴板" : ""}
        </span>
        {isExample && <span>这是预设示例，札记不代表你的占察结果。</span>}
      </div>
    </div>
  );
}
