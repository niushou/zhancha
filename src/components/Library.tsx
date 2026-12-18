import { useEffect, useMemo, useState, type KeyboardEvent } from "react";

interface LibraryBook {
  id: string;
  title: string;
  author: string;
  kind: string;
  source: string;
  href: string;
  intro: string;
  use: string;
}

export const libraryBooks: LibraryBook[] = [
  {
    id: "sutra",
    title: "占察善恶业报经",
    author: "隋 · 菩提灯译",
    kind: "经文原典",
    source: "CBETA T0839",
    href: "/texts/zhancha-sutra.md",
    intro:
      "上卷说三种轮相、占察前行、忏悔法与一百八十九相；下卷说一实境界与唯心识观、真如实观。",
    use: "查轮相、形制与仪轨出处，以此为首要依据。",
  },
  {
    id: "xingfa",
    title: "占察善恶业报经行法",
    author: "明 · 智旭集",
    kind: "忏法行仪",
    source: "CBETA X74n1485",
    href: "/texts/zhancha-xingfa.md",
    intro:
      "把占察忏整理为十科行法，末附占轮相法；适合分清单次占察与长期忏悔修持。",
    use: "修占察忏、查礼拜供养次第时读此书，并请正规指导。",
  },
  {
    id: "jiangji",
    title: "占察善恶业报经讲记",
    author: "梦参老和尚讲述 · 吴碧涛居士整理",
    kind: "近现代讲记",
    source: "般若文海电子书",
    href: "/texts/zhancha-jiangji.md",
    intro:
      "讲述占察轮传承、相应与不相应、忏悔转业，并逐段讲解上下两卷。篇幅最长，宜按章慢读。",
    use: "理解“为什么占”“不相应怎么办”时读此书；讲记属讲解，不替代经文。",
  },
];

interface Chapter {
  title: string;
  blocks: string[];
}

function parseBook(markdown: string): Chapter[] {
  const body = markdown.replace(/^---[\s\S]*?---\s*/, "");
  const chapters: Chapter[] = [];
  let current: Chapter = { title: "卷首", blocks: [] };
  for (const raw of body.split(/\n{2,}/)) {
    const block = raw.trim();
    if (!block) continue;
    const heading = block.match(/^(#{1,3})\s+(.+)$/m);
    if (heading && heading[1].length <= 2 && block.startsWith("#")) {
      if (current.blocks.length) chapters.push(current);
      current = { title: heading[2].trim(), blocks: [] };
      continue;
    }
    current.blocks.push(block.replace(/^#{3}\s+/gm, ""));
  }
  if (current.blocks.length) chapters.push(current);
  return chapters.filter((chapter) => chapter.blocks.length > 0);
}

const PAGE_BLOCKS = 36;
const LIBRARY_FONT_SCALE_KEY = "zhancha-library-font-scale";
const LIBRARY_BASE_FONT_PX = 17;

function readSavedFontScale(): number {
  try {
    const saved = Number(window.localStorage.getItem(LIBRARY_FONT_SCALE_KEY));
    return Number.isFinite(saved) && saved >= 0.9 && saved <= 1.3 ? saved : 1;
  } catch {
    return 1;
  }
}

export function Library() {
  const [bookId, setBookId] = useState(libraryBooks[0].id);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [shown, setShown] = useState(PAGE_BLOCKS);
  const [query, setQuery] = useState("");
  const [fontScale, setFontScale] = useState(readSavedFontScale);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const book =
    libraryBooks.find((item) => item.id === bookId) ?? libraryBooks[0];

  useEffect(() => {
    try {
      window.localStorage.setItem(LIBRARY_FONT_SCALE_KEY, String(fontScale));
    } catch {
      // 隐私模式或存储不可用时忽略，仅当前会话生效
    }
  }, [fontScale]);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setChapterIndex(0);
    setShown(PAGE_BLOCKS);
    setQuery("");
    fetch(book.href)
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.text();
      })
      .then((text) => {
        if (cancelled) return;
        setChapters(parseBook(text));
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [book.href]);

  const chapter = chapters[chapterIndex];
  const hits = useMemo(() => {
    const keyword = query.trim();
    if (!keyword) return [];
    const found: Array<{ chapter: number; title: string; text: string }> = [];
    chapters.forEach((item, index) => {
      item.blocks.forEach((block) => {
        if (block.includes(keyword) && found.length < 30) {
          const at = block.indexOf(keyword);
          found.push({
            chapter: index,
            title: item.title,
            text: `${at > 42 ? "…" : ""}${block.slice(Math.max(0, at - 42), at + keyword.length + 72)}…`,
          });
        }
      });
    });
    return found;
  }, [chapters, query]);

  // 完整 tablist 键盘模式：←→ 循环切换、Home/End 到首尾，焦点随之移动。
  function handleTabKey(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let nextIndex = index;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % libraryBooks.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + libraryBooks.length) % libraryBooks.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = libraryBooks.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    const nextBook = libraryBooks[nextIndex];
    setBookId(nextBook.id);
    document.getElementById(`library-tab-${nextBook.id}`)?.focus();
  }

  return (
    <div className="library">
      <div className="library-books" role="tablist" aria-label="选择典籍">
        {libraryBooks.map((item, index) => (
          <button
            key={item.id}
            id={`library-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={item.id === bookId}
            aria-controls="library-panel"
            tabIndex={item.id === bookId ? 0 : -1}
            className={
              item.id === bookId ? "library-book active" : "library-book"
            }
            style={{
              animationDelay: `calc(var(--motion-stagger) * ${Math.min(index, 5)})`,
            }}
            onKeyDown={(event) => handleTabKey(event, index)}
            onClick={() => setBookId(item.id)}
          >
            <span>{item.kind}</span>
            <strong>《{item.title}》</strong>
            <small>{item.author}</small>
            <span className="library-book-intro">{item.intro}</span>
            <em>{item.use}</em>
          </button>
        ))}
      </div>

      <div
        className="library-reader"
        id="library-panel"
        role="tabpanel"
        aria-labelledby={`library-tab-${book.id}`}
      >
        <p className="sr-only" role="status" aria-live="polite">
          {status === "ready" && chapter
            ? `《${book.title}》已载入，当前章节：${chapter.title}，共 ${chapters.length} 章`
            : ""}
        </p>
        <div className="library-toolbar">
          <div>
            <span className="eyebrow">
              {book.kind} · {book.source}
            </span>
            <h3>《{book.title}》</h3>
            <p>{book.author}。文本供阅读核对，版本与授权以原出处为准。</p>
          </div>
          <div className="library-tools">
            <label>
              <span className="sr-only">在本书中搜索</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜本书：相应 / 忏悔 / 一实境界"
              />
            </label>
            <button
              type="button"
              onClick={() =>
                setFontScale((value) =>
                  Math.max(0.9, +(value - 0.05).toFixed(2)),
                )
              }
              aria-label="减小字号"
            >
              A−
            </button>
            <button
              type="button"
              className="library-font-scale"
              onClick={() => setFontScale(1)}
              aria-label={`当前字号 ${Math.round(
                fontScale * 100,
              )}%，点击恢复默认字号`}
              title="恢复默认字号"
            >
              {Math.round(fontScale * 100)}%
            </button>
            <button
              type="button"
              onClick={() =>
                setFontScale((value) =>
                  Math.min(1.3, +(value + 0.05).toFixed(2)),
                )
              }
              aria-label="增大字号"
            >
              A＋
            </button>
            <a href={book.href} download>
              下载原文 ↓
            </a>
          </div>
        </div>

        {status === "loading" && (
          <p className="library-status" role="status">
            正在展卷…
          </p>
        )}
        {status === "error" && (
          <p className="library-status" role="alert">
            本书载入失败。可<a href={book.href}>直接打开原文文件</a>，或稍后重试。
          </p>
        )}

        {status === "ready" && query.trim() && (
          <div className="library-hits">
            <strong role="status" aria-live="polite">
              {hits.length
                ? `找到 ${hits.length} 处（最多显示 30 处）`
                : "本书未找到这个词"}
            </strong>
            {hits.map((hit, index) => (
              <button
                key={`${hit.chapter}-${index}`}
                type="button"
                style={{
                  animationDelay: `calc(var(--motion-stagger) * ${Math.min(index, 5)})`,
                }}
                onClick={() => {
                  setChapterIndex(hit.chapter);
                  setShown(PAGE_BLOCKS * 4);
                  setQuery("");
                }}
              >
                <span>{hit.title}</span>
                <span className="library-hit-text">{hit.text}</span>
              </button>
            ))}
          </div>
        )}

        {status === "ready" && chapter && !query.trim() && (
          <div className="library-body">
            <nav className="library-toc" aria-label="本书目录">
              {chapters.map((item, index) => (
                <button
                  key={`${item.title}-${index}`}
                  type="button"
                  className={index === chapterIndex ? "active" : ""}
                  aria-current={index === chapterIndex ? "true" : undefined}
                  onClick={() => {
                    setChapterIndex(index);
                    setShown(PAGE_BLOCKS);
                  }}
                >
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  {item.title}
                </button>
              ))}
            </nav>
            <article
              className="library-text"
              key={`${book.id}-${chapterIndex}`}
              style={{
                fontSize: `${(LIBRARY_BASE_FONT_PX * fontScale).toFixed(1)}px`,
              }}
            >
              <h4>{chapter.title}</h4>
              {chapter.blocks.slice(0, shown).map((block, index) => {
                if (block.startsWith("- ")) {
                  return (
                    <ul key={index}>
                      {block.split("\n").map((line, lineIndex) => (
                        <li key={lineIndex}>{line.replace(/^-\s*/, "")}</li>
                      ))}
                    </ul>
                  );
                }
                return <p key={index}>{block.replace(/\*\*/g, "")}</p>;
              })}
              {shown < chapter.blocks.length && (
                <button
                  className="btn btn-outline library-more"
                  type="button"
                  onClick={() => setShown((value) => value + PAGE_BLOCKS)}
                >
                  继续读本章（还剩 {chapter.blocks.length - shown} 段）
                </button>
              )}
              <div className="library-pager">
                <button
                  type="button"
                  disabled={chapterIndex === 0}
                  onClick={() => {
                    setChapterIndex((value) => value - 1);
                    setShown(PAGE_BLOCKS);
                  }}
                >
                  ← 上一章
                </button>
                <span>
                  {chapterIndex + 1} / {chapters.length}
                </span>
                <button
                  type="button"
                  disabled={chapterIndex >= chapters.length - 1}
                  onClick={() => {
                    setChapterIndex((value) => value + 1);
                    setShown(PAGE_BLOCKS);
                  }}
                >
                  下一章 →
                </button>
              </div>
            </article>
          </div>
        )}
      </div>
    </div>
  );
}
