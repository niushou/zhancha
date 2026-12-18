import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { SectionTitle, Seal } from "./components/IllustratedControls";
import { AsyncWheelTray as ThreeWheelTray } from "./components/AsyncWheelTray";
import type { WheelFaceSpec, WheelSpec } from "./components/ThreeWheelTray";
import { ROLL_DURATION_MS } from "./components/wheelMotion";
import { loadSigns, type SignRecord } from "./data/signsLoader";
import { ritualSteps } from "./data/gameContent";
import { Library } from "./components/Library";
import { QuestionPicker } from "./components/QuestionPicker";
import { ResultReading } from "./components/ResultReading";
import { BoundaryNote } from "./components/BoundaryNote";
import { categoryById } from "./data/questionCategories";
import { sources } from "./data/sources";
import {
  chineseNumeral,
  drawStrength,
  drawTenKarma,
  drawThirdThrow,
  faceSetsChinese,
  strengthFaces,
  tenKarma,
  wheelGroups,
  type FirstFaceIndex,
  type Scope,
  type StrengthSide,
} from "./data/wheelData";

const HERO = "/images/hero-wheels.webp";
const HERO_VIDEO = "/video/hero-loop.mp4";

/** 细线八辐莲花印：统一替换各平台字形不一的装饰字符（阶段 3 图标统一） */
function LotusGlyph({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
      >
        <path d="M12 2.6v18.8M2.6 12h18.8M5.3 5.3l13.4 13.4M18.7 5.3 5.3 18.7" />
        <circle cx="12" cy="12" r="3.1" />
      </g>
    </svg>
  );
}

type Page = "home" | "game" | "study";
type Mode = "complete" | "first" | "second" | "third" | "example";
type Stage = "ritual" | "catalog" | "first" | "second" | "third" | "result";
type Sign = SignRecord;
type FirstResult = {
  id: number;
  side: "善" | "恶" | "空白";
  face: FirstFaceIndex;
};
type Trial = {
  faces: Array<{ wheel: number; visible: number | null }>;
  subtotal: number;
};
const studySectionIds = [
  "shape",
  "rules",
  "repentance",
  "terms",
  "text",
  "library",
  "sources",
];
const stageLabels: Array<{ id: Stage; title: string }> = [
  { id: "ritual", title: "前行" },
  { id: "catalog", title: "识轮" },
  { id: "first", title: "初轮" },
  { id: "second", title: "二轮" },
  { id: "third", title: "三轮" },
  { id: "result", title: "判读" },
];
const modeValues: Mode[] = ["complete", "first", "second", "third", "example"];
const stageValues: Stage[] = [
  "ritual",
  "catalog",
  "first",
  "second",
  "third",
  "result",
];
type RouteState = {
  page: Page;
  mode: Mode;
  stage: Stage;
  studyTarget?: string;
  lookupNumber?: number | null;
};

/** 轻量哈希路由：刷新可回到同一页/阶段/板块，经文条目可用 #/text/128 深链。 */
function parseHash(rawHash: string): RouteState {
  const hash = rawHash.replace(/^#/, "");
  const fallback: RouteState = {
    page: "home",
    mode: "complete",
    stage: "ritual",
  };
  if (!hash || hash === "/") return fallback;
  if (hash.startsWith("/text/")) {
    const value = Number(hash.slice("/text/".length));
    if (Number.isInteger(value) && value >= 1 && value <= 189) {
      return {
        ...fallback,
        page: "study",
        studyTarget: "text",
        lookupNumber: value,
      };
    }
    return { ...fallback, page: "study", studyTarget: "text" };
  }
  if (hash.startsWith("/game/")) {
    const parts = hash.split("/");
    return {
      ...fallback,
      page: "game",
      mode: modeValues.includes(parts[2] as Mode)
        ? (parts[2] as Mode)
        : "complete",
      stage: stageValues.includes(parts[3] as Stage)
        ? (parts[3] as Stage)
        : "ritual",
    };
  }
  if (hash === "/study" || hash === "/study/") {
    return { ...fallback, page: "study" };
  }
  if (hash.startsWith("/study/")) {
    const section = hash.slice("/study/".length);
    return {
      ...fallback,
      page: "study",
      studyTarget: studySectionIds.includes(section) ? section : undefined,
    };
  }
  // 兼容旧式板块锚点（#rules、#library 等）
  if (studySectionIds.includes(hash)) {
    return { ...fallback, page: "study", studyTarget: hash };
  }
  return fallback;
}

function buildHash(route: RouteState): string {
  if (route.page === "home") return "";
  if (route.page === "study") {
    if (
      route.studyTarget === "text" &&
      route.lookupNumber != null &&
      route.lookupNumber >= 1 &&
      route.lookupNumber <= 189
    ) {
      return `#/text/${route.lookupNumber}`;
    }
    return route.studyTarget ? `#/study/${route.studyTarget}` : "#/study";
  }
  return `#/game/${route.mode}/${route.stage}`;
}
const faceSets = Array.from({ length: 6 }, (_, i) => [
  i * 3 + 1,
  i * 3 + 2,
  i * 3 + 3,
]);
const chineseFaceSets = faceSetsChinese();

function blankFace(): WheelFaceSpec {
  return { label: "", mark: "blank", tone: "neutral" };
}

function firstWheelSpec(
  item: (typeof tenKarma)[number],
  result?: FirstResult,
): WheelSpec {
  return {
    id: `first-${item.id}`,
    kind: "first",
    faces: [
      { label: item.good, mark: "text", tone: "good" },
      { label: item.bad, mark: "text", tone: "bad" },
      blankFace(),
      blankFace(),
    ],
    resultFace: result?.face,
  };
}

const strengthFaceIndex: Record<StrengthSide, 0 | 1 | 2 | 3> = {
  善久强: 0,
  善近弱: 1,
  恶久强: 2,
  恶近弱: 3,
};

function secondWheelSpec(
  id: string,
  scope: Scope,
  result?: StrengthSide,
): WheelSpec {
  return {
    id,
    kind: "second",
    faces: [
      { label: scope, mark: "long", tone: "good" },
      { label: scope, mark: "short", tone: "good" },
      { label: scope, mark: "deep", tone: "bad" },
      { label: scope, mark: "shallow", tone: "bad" },
    ],
    resultFace: result === undefined ? undefined : strengthFaceIndex[result],
  };
}

function thirdWheelSpec(index: number, visible?: number | null): WheelSpec {
  const start = index * 3 + 1;
  const faces: WheelFaceSpec[] = [
    { label: chineseNumeral(start), mark: "digit", tone: "neutral" },
    { label: chineseNumeral(start + 1), mark: "digit", tone: "neutral" },
    { label: chineseNumeral(start + 2), mark: "digit", tone: "neutral" },
    blankFace(),
  ];
  const resultFace =
    visible === undefined
      ? undefined
      : visible === null
        ? 3
        : ((visible - start) as 0 | 1 | 2);
  return {
    id: `third-${index + 1}`,
    kind: "third",
    faces: faces as WheelSpec["faces"],
    resultFace,
  };
}

const exampleFirstResults: FirstResult[] = [
  { id: 1, side: "善", face: 0 },
  { id: 2, side: "空白", face: 2 },
  { id: 3, side: "恶", face: 1 },
  { id: 4, side: "善", face: 0 },
  { id: 5, side: "空白", face: 3 },
  { id: 6, side: "恶", face: 1 },
  { id: 7, side: "善", face: 0 },
  { id: 8, side: "恶", face: 1 },
  { id: 9, side: "空白", face: 2 },
  { id: 10, side: "善", face: 0 },
];
const exampleStrength: Record<number, StrengthSide> = {
  1: "善久强",
  3: "恶近弱",
  4: "善近弱",
  6: "恶久强",
  7: "善久强",
  8: "恶近弱",
  10: "善近弱",
};
const exampleTrials: Trial[] = [
  {
    faces: [1, 4, 7, 10, 13, 16].map((visible, i) => ({
      wheel: i + 1,
      visible,
    })),
    subtotal: 51,
  },
  {
    faces: Array.from({ length: 6 }, (_, i) => ({
      wheel: i + 1,
      visible: null,
    })),
    subtotal: 0,
  },
  {
    faces: [3, 6, 9, 12, 15, 18].map((visible, i) => ({
      wheel: i + 1,
      visible,
    })),
    subtotal: 63,
  },
];

function groupText(period: string) {
  if (period === "现世") return "经文将 1–160 列为现世果报。";
  if (period === "过去世") return "经文将 161–171 列为过去世因缘。";
  return "经文将 172–189 列为未来世果报。";
}
// 经文用词典故的小注，仅在条目中出现该词时逐条标注；它说明词义，不改写经文原句。
const classicalTermNotes: Array<{ term: string; gloss: string }> = [
  { term: "不退", gloss: "不退转（阿毗跋致），所得果位不再退失" },
  { term: "现当证", gloss: "现在或当来得以证得" },
  { term: "未住信", gloss: "信心尚未安住、未得决定" },
  { term: "舍身已", gloss: "舍此身之后，即命终之后" },
  { term: "所观人", gloss: "所观察的那个人" },
  { term: "随所闻", gloss: "随所听闻的教法或消息" },
  { term: "大不调", gloss: "四大不调，泛指身体的失调病苦" },
  { term: "自当差", gloss: "会自行痊愈（“差”通“瘥”，病愈）" },
  { term: "非对治", gloss: "所服之药或所行之法与病症不对症" },
  { term: "不得力", gloss: "所服之药或所行之法未见效" },
  { term: "寻见佛", gloss: "不久即得见佛（“寻”有不久之义）" },
  { term: "住上乘", gloss: "安住于上乘（大乘）" },
  { term: "住中乘", gloss: "安住于中乘（缘觉乘）" },
  { term: "住下乘", gloss: "安住于下乘（声闻乘）" },
  { term: "得出家", gloss: "得以出家" },
];
function classicalNotesFor(sign: Sign) {
  return classicalTermNotes.filter((note) =>
    sign.textSimplified.includes(note.term),
  );
}

export default function App() {
  const initialRouteRef = useRef<RouteState | null>(null);
  if (!initialRouteRef.current) {
    initialRouteRef.current = parseHash(
      typeof window !== "undefined" ? window.location.hash : "",
    );
  }
  const initialRoute = initialRouteRef.current;
  const [page, setPage] = useState<Page>(initialRoute.page);
  const [mode, setMode] = useState<Mode>(initialRoute.mode);
  const [stage, setStage] = useState<Stage>(initialRoute.stage);
  const [studyTarget, setStudyTarget] = useState<string | undefined>(
    initialRoute.studyTarget,
  );
  const [studyScrollNonce, setStudyScrollNonce] = useState(0);
  const [ritualIndex, setRitualIndex] = useState(0);
  const [firstResults, setFirstResults] = useState<FirstResult[]>([]);
  const [secondResults, setSecondResults] = useState<
    Record<number, StrengthSide>
  >({});
  const [skippedSecondIds, setSkippedSecondIds] = useState<number[]>([]);
  const [secondIndex, setSecondIndex] = useState(0);
  const [secondPractice, setSecondPractice] = useState<
    Partial<Record<Scope, StrengthSide>>
  >({});
  const [candidate, setCandidate] = useState<StrengthSide | null>(null);
  const [thirdTrials, setThirdTrials] = useState<Trial[]>([]);
  const [rolling, setRolling] = useState(false);
  const [rollingIds, setRollingIds] = useState<string[] | undefined>(undefined);
  const rollTimeout = useRef<number | undefined>(undefined);
  const [chantCount, setChantCount] = useState(0);
  const [questionCategoryId, setQuestionCategoryId] = useState("open");
  const [reduceMotion, setReduceMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [filterPeriod, setFilterPeriod] = useState("全部");
  const [searchText, setSearchText] = useState("");
  const [pageNum, setPageNum] = useState(0);
  const [lookupInput, setLookupInput] = useState(
    initialRoute.lookupNumber != null ? String(initialRoute.lookupNumber) : "",
  );
  const [lookupNumber, setLookupNumber] = useState<number | null>(
    initialRoute.lookupNumber ?? null,
  );
  const heroVideoRef = useRef<HTMLVideoElement>(null);
  const [heroVideoPlaying, setHeroVideoPlaying] = useState(false);
  // 189 条经文与译文按需载入：首屏不下载，进入第三轮、判读或规则图鉴时再取。
  const [signs, setSigns] = useState<Sign[]>([]);
  const [signsError, setSignsError] = useState(false);
  const [announcement, setAnnouncement] = useState({ text: "", id: 0 });
  const lastNavKey = useRef("");
  const announce = (text: string) => {
    if (!text) return;
    setAnnouncement((previous) => ({ text, id: previous.id + 1 }));
  };
  const signsWanted =
    page === "study" ||
    (page === "game" && (stage === "third" || stage === "result"));

  // 载入经文条目；失败时保留重试入口，不阻塞占察流程。
  useEffect(() => {
    if (!signsWanted || signs.length > 0 || signsError) return;
    let cancelled = false;
    loadSigns()
      .then((items) => {
        if (!cancelled) setSigns(items);
      })
      .catch(() => {
        if (!cancelled) setSignsError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [signsWanted, signs.length, signsError]);

  // 页面、阶段与前行步骤变化时：把焦点移到主内容区避免按钮卸载后焦点丢失，并统一播报。
  useEffect(() => {
    const navKey = `${page}|${stage}|${stage === "ritual" ? ritualIndex : ""}`;
    if (lastNavKey.current === navKey) return;
    const isInitial = lastNavKey.current === "";
    lastNavKey.current = navKey;
    if (isInitial) return;
    const main = document.getElementById("main-content");
    main?.focus({ preventScroll: true });
    if (page === "home") {
      announce("已进入首页");
    } else if (page === "study") {
      announce("已进入规则图鉴与经文库");
    } else if (page === "game") {
      if (stage === "ritual") {
        announce(
          `前行 第 ${ritualIndex + 1} / 4：${ritualSteps[ritualIndex].title}`,
        );
      } else if (stage === "catalog") {
        announce("已进入识轮：十九枚木轮图鉴");
      } else if (stage === "first") {
        announce("已进入初轮：十枚木轮占察");
      } else if (stage === "second") {
        announce("已进入二轮：三业轻重占察");
      } else if (stage === "third") {
        announce("已进入三轮：六枚木轮三掷");
      } else if (stage === "result") {
        announce(
          thirdTotal === 0
            ? "已进入判读：三掷皆空白，无对应条目"
            : `已进入判读：三掷合计 ${thirdTotal}${resultSign ? `，第 ${thirdTotal} 相，${resultSign.period}` : ""}`,
        );
      }
    }
    // 只在页面、阶段或前行步骤变化时播报；进入判读的那一刻读取当时合计即可。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, stage, ritualIndex]);

  useEffect(() => {
    if (page !== "game" && page !== "home") return;
    const frame = window.requestAnimationFrame(() => {
      if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [page, stage, ritualIndex]);

  const initialRouteAppliedRef = useRef(false);
  const ignoreRoutePushRef = useRef(false);

  // 把当前页面 / 模式 / 阶段 / 学习板块 / 条目深链同步到地址栏。
  useEffect(() => {
    if (ignoreRoutePushRef.current) {
      ignoreRoutePushRef.current = false;
      return;
    }
    const nextHash = buildHash({
      page,
      mode,
      stage,
      studyTarget,
      lookupNumber,
    });
    const currentHash = window.location.hash;
    if (nextHash === currentHash) {
      initialRouteAppliedRef.current = true;
      return;
    }
    const url = nextHash || `${window.location.pathname}${window.location.search}`;
    if (!initialRouteAppliedRef.current) {
      window.history.replaceState(null, "", url);
      initialRouteAppliedRef.current = true;
    } else {
      window.history.pushState(null, "", url);
    }
  }, [page, mode, stage, studyTarget, lookupNumber]);

  // 浏览器前进 / 后退与站内锚点变化映射回 React 状态。
  useEffect(() => {
    const applyLocation = () => {
      const route = parseHash(window.location.hash);
      const canonical = buildHash(route);
      const raw = window.location.hash;
      if (canonical && canonical !== raw) {
        window.history.replaceState(null, "", canonical);
      } else if (!canonical && raw) {
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${window.location.search}`,
        );
      }
      ignoreRoutePushRef.current = true;
      window.setTimeout(() => {
        ignoreRoutePushRef.current = false;
      }, 0);
      setPage(route.page);
      setMode(route.mode);
      setStage(route.stage);
      setStudyTarget(route.studyTarget);
      if (route.lookupNumber != null) {
        setLookupNumber(route.lookupNumber);
        setLookupInput(String(route.lookupNumber));
      } else {
        setLookupNumber(null);
      }
    };
    window.addEventListener("popstate", applyLocation);
    window.addEventListener("hashchange", applyLocation);
    return () => {
      window.removeEventListener("popstate", applyLocation);
      window.removeEventListener("hashchange", applyLocation);
    };
  }, []);

  // 学习页板块定位：进入或切换板块时滚动到对应锚点。
  useEffect(() => {
    if (page !== "study") return;
    const frame = window.requestAnimationFrame(() => {
      if (studyTarget) {
        document
          .getElementById(studyTarget)
          ?.scrollIntoView({ block: "start", behavior: "instant" });
      } else {
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [page, studyTarget, studyScrollNonce]);

  // 经文条目异步载入后，其上方内容高度会变化；若正定位于某个板块，重新对齐一次。
  useEffect(() => {
    if (page !== "study" || !studyTarget || signs.length === 0) return;
    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById(studyTarget)
        ?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [page, studyTarget, signs.length]);

  useEffect(
    () => () => {
      if (rollTimeout.current !== undefined)
        window.clearTimeout(rollTimeout.current);
    },
    [],
  );

  // 监听系统“减弱动效”设置变化，起轮与视频同步响应。
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduceMotion(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (reduceMotion) setHeroVideoPlaying(false);
  }, [reduceMotion]);

  // 首页下滑区块的滚动显露：仅在允许动效时预先隐藏并观察，减弱动效直接可见。
  useEffect(() => {
    if (page !== "home") return;
    const targets = Array.from(
      document.querySelectorAll<HTMLElement>(".home-page [data-reveal]"),
    );
    if (!targets.length) return;
    if (reduceMotion || typeof IntersectionObserver === "undefined") {
      targets.forEach((el) => el.classList.remove("reveal-armed", "reveal-in"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("reveal-in");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -4% 0px" },
    );
    targets.forEach((el) => {
      el.classList.add("reveal-armed");
      observer.observe(el);
    });
    return () => {
      observer.disconnect();
      targets.forEach((el) => el.classList.remove("reveal-armed", "reveal-in"));
    };
  }, [page, reduceMotion]);

  const activeItems = useMemo(
    () =>
      firstResults
        .filter((r) => r.side !== "空白")
        .map((r) => ({ ...r, karma: tenKarma[r.id - 1] })),
    [firstResults],
  );
  const currentTask = activeItems[secondIndex];
  const thirdTotal = thirdTrials.reduce((sum, item) => sum + item.subtotal, 0);
  const skippedSecondCount = skippedSecondIds.length;
  const resultSign = signs.find((item) => item.number === thirdTotal);
  const lookupSign =
    lookupNumber === null || lookupNumber === 0
      ? undefined
      : signs.find((item) => item.number === lookupNumber);
  const candidateMatches = Boolean(
    candidate &&
      currentTask &&
      (strengthFaces[candidate].tone === "good" ? "善" : "恶") ===
        currentTask.side,
  );
  const sortedFilteredSigns = useMemo(
    () =>
      signs.filter(
        (item) =>
          (filterPeriod === "全部" || item.period === filterPeriod) &&
          (!searchText ||
            `${item.number} ${item.textSimplified} ${item.modernTranslation}`.includes(
              searchText.trim(),
            )),
      ),
    [signs, filterPeriod, searchText],
  );
  const pageSigns = sortedFilteredSigns.slice(pageNum * 24, pageNum * 24 + 24);
  const currentStageIndex = Math.max(
    0,
    stageLabels.findIndex((x) => x.id === stage),
  );
  const firstTrayWheels = tenKarma.map((item) =>
    firstWheelSpec(
      item,
      firstResults.find((result) => result.id === item.id),
    ),
  );
  const secondPracticeWheels = (["身", "口", "意"] as Scope[]).map((scope) =>
    secondWheelSpec(`second-${scope}`, scope, secondPractice[scope]),
  );
  const activeSecondWheel = secondWheelSpec(
    "second-active",
    currentTask?.karma.scope ?? "身",
    candidate ?? (currentTask ? secondResults[currentTask.id] : undefined),
  );
  const latestThirdTrial = thirdTrials[thirdTrials.length - 1];
  const thirdTrayWheels = faceSets.map((_, index) =>
    thirdWheelSpec(
      index,
      latestThirdTrial?.faces.find((face) => face.wheel === index + 1)?.visible,
    ),
  );

  function lookupThirdSign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const number = Number(lookupInput);
    if (!Number.isInteger(number) || number < 0 || number > 189) return;
    setLookupNumber(number);
    setStudyTarget("text");
    setStudyScrollNonce((value) => value + 1);
  }

  function toggleHeroVideo() {
    const video = heroVideoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }

  function startRun(nextMode: Mode) {
    if (rollTimeout.current !== undefined)
      window.clearTimeout(rollTimeout.current);
    rollTimeout.current = undefined;
    setRolling(false);
    setRollingIds(undefined);
    setLookupNumber(null);
    setMode(nextMode);
    setPage("game");
    setRitualIndex(0);
    setChantCount(0);
    setFirstResults([]);
    setSecondResults({});
    setSkippedSecondIds([]);
    setSecondIndex(0);
    setSecondPractice({});
    setCandidate(null);
    setThirdTrials([]);
    setQuestionCategoryId("open");
    setStage(
      nextMode === "complete"
        ? "ritual"
        : nextMode === "first"
          ? "first"
          : nextMode === "second"
            ? "second"
            : nextMode === "third"
              ? "third"
              : "ritual",
    );
  }
  function home() {
    if (rollTimeout.current !== undefined)
      window.clearTimeout(rollTimeout.current);
    rollTimeout.current = undefined;
    setPage("home");
    setLookupNumber(null);
    setRolling(false);
    setRollingIds(undefined);
  }
  function openStudy(targetId?: string) {
    setLookupNumber(null);
    setStudyTarget(targetId);
    setStudyScrollNonce((value) => value + 1);
    if (page !== "study") setPage("study");
  }
  function startExample() {
    if (rollTimeout.current !== undefined)
      window.clearTimeout(rollTimeout.current);
    rollTimeout.current = undefined;
    setRolling(false);
    setRollingIds(undefined);
    setLookupNumber(null);
    setMode("example");
    setPage("game");
    setStage("ritual");
    setRitualIndex(0);
    setChantCount(0);
    setFirstResults(exampleFirstResults);
    setSecondResults({});
    setSkippedSecondIds([]);
    setSecondIndex(0);
    setSecondPractice({});
    setCandidate(null);
    setThirdTrials(exampleTrials);
    setQuestionCategoryId("travel");
  }
  function animate(
    commit: () => void,
    targetIds?: string[],
    onComplete?: () => void,
  ) {
    if (rolling) return;
    if (rollTimeout.current !== undefined)
      window.clearTimeout(rollTimeout.current);
    rollTimeout.current = undefined;
    commit();
    if (reduceMotion) {
      // 减弱动效：直接呈现落定结果，不做旋转收敛。
      setRolling(false);
      setRollingIds(undefined);
      onComplete?.();
      return;
    }
    setRollingIds(targetIds);
    setRolling(true);
    announce("木轮起轮中…");
    rollTimeout.current = window.setTimeout(() => {
      rollTimeout.current = undefined;
      setRolling(false);
      setRollingIds(undefined);
      onComplete?.();
    }, ROLL_DURATION_MS);
  }
  function rollFirst() {
    if (mode === "example") {
      startExample();
      return;
    }
    let summary = "";
    animate(
      () => {
        const results = tenKarma.map((item) => ({
          id: item.id,
          ...drawTenKarma(),
        }));
        setFirstResults(results);
        setSecondResults({});
        setSkippedSecondIds([]);
        setSecondIndex(0);
        setCandidate(null);
        setThirdTrials([]);
        const good = results.filter((item) => item.side === "善").length;
        const bad = results.filter((item) => item.side === "恶").length;
        const empty = results.filter((item) => item.side === "空白").length;
        summary = `初轮起轮完成：${good} 善、${bad} 恶、${empty} 空白。结果已记入下方初轮记录。`;
      },
      undefined,
      () => announce(summary),
    );
  }
  function rollSecond() {
    if (!currentTask) return;
    let summary = "";
    animate(
      () => {
        const next =
          mode === "example" ? exampleStrength[currentTask.id] : drawStrength();
        setCandidate(next);
        const matches =
          (strengthFaces[next].tone === "good" ? "善" : "恶") ===
          currentTask.side;
        summary = `第二轮${currentTask.karma.scope}轮起轮完成：${strengthFaces[next].label}，${matches ? "与初轮善恶相应" : "与初轮善恶不相应，可按提示略过或回到前行"}。`;
      },
      undefined,
      () => announce(summary),
    );
  }
  function recordSecond() {
    if (rolling || !candidate || !currentTask) return;
    const label = strengthFaces[candidate].label;
    setSecondResults((old) => ({ ...old, [currentTask.id]: candidate }));
    setSecondIndex((old) => old + 1);
    setCandidate(null);
    announce(`已记录第二轮结果：${label}。`);
  }
  function skipSecond() {
    if (rolling || !currentTask) return;
    setSkippedSecondIds((old) =>
      old.includes(currentTask.id) ? old : [...old, currentTask.id],
    );
    setSecondIndex((old) => old + 1);
    setCandidate(null);
    announce("已略过此项，继续下一项。");
  }
  function restartFirst() {
    if (mode === "example") {
      startExample();
      return;
    }
    setFirstResults([]);
    setSecondResults({});
    setSkippedSecondIds([]);
    setSecondIndex(0);
    setCandidate(null);
    setThirdTrials([]);
  }
  function rollSecondPractice(scope: Scope) {
    let summary = "";
    animate(
      () => {
        const next = drawStrength();
        setSecondPractice((old) => ({ ...old, [scope]: next }));
        summary = `${scope}轮起轮完成：${strengthFaces[next].label}。`;
      },
      [`second-${scope}`],
      () => announce(summary),
    );
  }
  function rollThird() {
    if (thirdTrials.length >= 3) return;
    const nextCount = thirdTrials.length + 1;
    const previousTotal = thirdTrials.reduce(
      (sum, item) => sum + item.subtotal,
      0,
    );
    let summary = "";
    animate(
      () => {
        if (mode === "example") {
          const next = exampleTrials[thirdTrials.length];
          setThirdTrials((old) => [...old, next]);
          const total = previousTotal + next.subtotal;
          summary = `第 ${nextCount} / 3 次起轮完成：小计 ${next.subtotal}，当前合计 ${total}${nextCount === 3 ? "。可查看经文条目。" : "。"}`;
        } else {
          const faces = drawThirdThrow();
          const subtotal = faces.reduce((n, x) => n + (x.visible ?? 0), 0);
          setThirdTrials((old) => [...old, { faces, subtotal }]);
          const total = previousTotal + subtotal;
          summary = `第 ${nextCount} / 3 次起轮完成：小计 ${subtotal}，当前合计 ${total}${nextCount === 3 ? "。可查看经文条目。" : "。"}`;
        }
      },
      undefined,
      () => announce(summary),
    );
  }
  function advanceFromRitual() {
    if (ritualIndex < ritualSteps.length - 1) setRitualIndex((n) => n + 1);
    else setStage("catalog");
  }
  function resetStudyFilter(period: string) {
    setFilterPeriod(period);
    setPageNum(0);
  }
  const eventBoundary = (
    event: KeyboardEvent<HTMLInputElement>,
    direction: "prev" | "next",
  ) => {
    if (event.key !== "Enter") return;
    if (
      direction === "next" &&
      pageNum < Math.ceil(sortedFilteredSigns.length / 24) - 1
    )
      setPageNum((n) => n + 1);
    if (direction === "prev") setPageNum((n) => Math.max(0, n - 1));
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        跳到主要内容
      </a>
      <div
        className="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        <span key={announcement.id}>{announcement.text}</span>
      </div>
      <header className={`topbar${page === "game" ? " topbar-game" : ""}`}>
        <button
          className="brand-button"
          onClick={home}
          type="button"
          aria-label="返回首页"
        >
          <svg
            className="brand-mark spindle-mark"
            viewBox="0 0 60 40"
            aria-hidden="true"
          >
            <path
              d="M4 20 14 11H46L56 20 46 29H14Z"
              fill="#c99359"
              stroke="#68442b"
              strokeWidth="1.6"
            />
            <path
              d="M14 11 18 20 14 29M46 11 42 20 46 29"
              fill="none"
              stroke="#68442b"
              strokeWidth="1.2"
            />
            <path d="M18 20H42" stroke="#a33325" strokeWidth="2" />
            <path d="M3 20h6M51 20h6" stroke="#e5c383" strokeWidth="1" />
          </svg>
          <span className="brand-name">
            地藏占察法 <i>·</i> 木轮相法
          </span>
        </button>
        {page === "game" ? (
          <div className="game-nav-status">
            <span className="play-indicator">
              <span className="play-dot" aria-hidden="true" />
              <span className="play-stage">
                第 {currentStageIndex + 1} / {stageLabels.length} 步 ·{" "}
                {stageLabels[currentStageIndex]?.title ?? "判读"}
              </span>
            </span>
            <button
              type="button"
              className="quiet-button game-exit"
              onClick={home}
            >
              退出占察 <span aria-hidden="true">×</span>
            </button>
          </div>
        ) : (
          <nav className="main-nav" aria-label="主导航">
            <button
              type="button"
              className={page === "home" ? "nav-active" : ""}
              onClick={home}
              aria-current={page === "home" ? "page" : undefined}
            >
              首页
            </button>
            <button
              type="button"
              className={
                page === "study" && studyTarget !== "library" ? "nav-active" : ""
              }
              onClick={() => openStudy()}
              aria-current={
                page === "study" && studyTarget !== "library"
                  ? "page"
                  : undefined
              }
            >
              规则图鉴
            </button>
            <button
              type="button"
              className={
                page === "study" && studyTarget === "library" ? "nav-active" : ""
              }
              onClick={() => openStudy("library")}
              aria-current={
                page === "study" && studyTarget === "library"
                  ? "page"
                  : undefined
              }
            >
              经文库
            </button>
          </nav>
        )}
        {page !== "game" && (
          <button
            type="button"
            className="nav-cta"
            onClick={() => startRun("complete")}
          >
            开始占察 <span>→</span>
          </button>
        )}
      </header>

      {page === "home" && (
        <main className="home-page" id="main-content" tabIndex={-1}>
          <section
            className="hero"
            style={{
              backgroundImage: `linear-gradient(90deg, rgba(18,22,20,.88) 0%, rgba(18,22,20,.62) 42%, rgba(18,22,20,.08) 100%), url("${HERO}")`,
            }}
          >
            {!reduceMotion && (
              <>
                <video
                  ref={heroVideoRef}
                  className="hero-video"
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  poster={HERO}
                  aria-hidden="true"
                  onPlay={() => setHeroVideoPlaying(true)}
                  onPause={() => setHeroVideoPlaying(false)}
                >
                  <source src={HERO_VIDEO} type="video/mp4" />
                </video>
                <button
                  type="button"
                  className="hero-video-toggle"
                  onClick={toggleHeroVideo}
                  aria-label={heroVideoPlaying ? "暂停背景影像" : "播放背景影像"}
                >
                  {heroVideoPlaying ? "暂停影像" : "播放影像"}
                </button>
              </>
            )}
            <div className="hero-shade" aria-hidden="true" />
            <div className="hero-ornament" aria-hidden="true">
              <svg viewBox="0 0 84 84" focusable="false">
                <g
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                >
                  <path d="M42 6v72M6 42h72M16.5 16.5l51 51M67.5 16.5l-51 51" />
                  <circle cx="42" cy="42" r="11" />
                  <circle cx="42" cy="42" r="3.4" />
                </g>
              </svg>
            </div>
            <div className="hero-content">
              <span className="hero-kicker">依经典 · 观轮相 · 如法占察</span>
              <h1>
                认识木轮之前，
                <br />
                <em>先看见它的来处。</em>
              </h1>
              <p>
                十九枚木轮，一套循序的占察方法。依《占察善恶业报经》次第，了解并占察三组轮相。
              </p>
              <div className="hero-actions">
                <button
                  className="btn btn-terracotta"
                  onClick={() => startRun("complete")}
                >
                  开始占察 <span>↗</span>
                </button>
                <button
                  className="text-link light-link"
                  onClick={() => openStudy()}
                >
                  先看轮相图鉴 <span>↓</span>
                </button>
              </div>
            </div>
            <div className="hero-caption">
              <span className="caption-rule" />
              净布 · 十九枚木轮 · 灯火
            </div>
            <div className="hero-index">
              地藏占察 · 木轮相法
              <br />
              第　一　卷　上
            </div>
          </section>

          <section className="intro-strip">
            <div className="intro-quote">
              <span className="quote-mark">“</span>
              <p>
                木轮相法用来照见所思所行，
                <br />
                不替你决定人生。
              </p>
            </div>
            <div className="intro-stat">
              <strong>19</strong>
              <span>枚木轮</span>
            </div>
            <div className="intro-stat">
              <strong>3</strong>
              <span>组轮相</span>
            </div>
            <div className="intro-stat">
              <strong>189</strong>
              <span>条经文轮相</span>
            </div>
          </section>

          <section className="home-paths content-width" data-reveal>
            <div className="home-section-heading">
              <div>
                <span className="eyebrow">占察方式</span>
                <h2>想从哪一部分开始占察？</h2>
              </div>
              <p>
                可从礼敬前行开始，也可直接进入所需轮相；第二轮须依初轮所现业相分别占察。
              </p>
            </div>
            <div className="path-card path-featured">
              <div className="path-number">01</div>
              <div className="path-copy">
                <span className="eyebrow">占察流程 · 约 8 分钟</span>
                <h3>从礼敬前行到轮相判读</h3>
                <p>
                  依次礼敬前行、认识木轮，再占察十善恶、三业轻重，最后以三轮三掷合数查对经文。三组各有用途，不必每次连占。
                </p>
                <button
                  className="text-link"
                  onClick={() => startRun("complete")}
                >
                  开始占察 <span>↗</span>
                </button>
              </div>
              <div className="path-art">
                <span className="orbit orbit-a" />
                <span className="orbit orbit-b" />
                <div className="path-art-seal">
                  木<br />
                  <small>轮</small>
                </div>
              </div>
            </div>
            <div className="practice-row">
              <button
                className="practice-card"
                onClick={() => startRun("first")}
              >
                <span className="practice-icon">十</span>
                <span>
                  <strong>占察第一轮</strong>
                  <small>十善 · 十恶</small>
                </span>
                <span className="arrow">↗</span>
              </button>
              <button
                className="practice-card"
                onClick={() => startRun("second")}
              >
                <span className="practice-icon teal">三</span>
                <span>
                  <strong>占察第二轮</strong>
                  <small>身 · 口 · 意</small>
                </span>
                <span className="arrow">↗</span>
              </button>
              <button
                className="practice-card"
                onClick={() => startRun("third")}
              >
                <span className="practice-icon gold">六</span>
                <span>
                  <strong>占察第三轮</strong>
                  <small>数字相 · 一百八十九相</small>
                </span>
                <span className="arrow">↗</span>
              </button>
            </div>
          </section>

          <section className="home-library content-width" data-reveal>
            <div className="home-section-heading">
              <div>
                <span className="eyebrow">经文库 · 三书互参</span>
                <h2>占之前，先把依据读清。</h2>
              </div>
              <p>
                经文定轮相，行法定忏仪，讲记解相应与不相应；三书可站内按章阅读、全文搜索。
              </p>
            </div>
            <div className="home-book-row">
              <button onClick={() => openStudy("library")}>
                <span>原典</span>
                <strong>《占察善恶业报经》</strong>
                <small>隋 · 菩提灯译 · CBETA T0839</small>
              </button>
              <button onClick={() => openStudy("library")}>
                <span>行法</span>
                <strong>《占察善恶业报经行法》</strong>
                <small>明 · 智旭集 · 十科忏仪</small>
              </button>
              <button onClick={() => openStudy("library")}>
                <span>讲记</span>
                <strong>《占察善恶业报经讲记》</strong>
                <small>梦参老和尚讲述</small>
              </button>
            </div>
          </section>

          <section className="home-note content-width" data-reveal>
            <BoundaryNote plain />
            <button className="text-link" onClick={() => openStudy()}>
              了解资料来源与边界 <span>→</span>
            </button>
          </section>
        </main>
      )}

      {page === "game" && (
        <main className="game-page" id="main-content" tabIndex={-1}>
          <div className="game-heading">
            <div>
              <span className="eyebrow">
                {mode === "complete"
                  ? "连续占察流程"
                  : mode === "example"
                    ? "占察示例"
                    : "单组起轮"}
              </span>
              <h1>
                {stageLabels.find((s) => s.id === stage)?.title || "判读"}
                <span> · 木轮相法</span>
              </h1>
            </div>
          </div>
          {mode === "complete" && (
            <div className="stepper" aria-label="占察流程进度" role="list">
              {stageLabels.map((item, index) => (
                <div
                  className={`stepper-item ${index < currentStageIndex ? "done" : ""} ${index === currentStageIndex ? "current" : ""}`}
                  key={item.id}
                  role="listitem"
                  aria-current={
                    index === currentStageIndex ? "step" : undefined
                  }
                >
                  <span className="stepper-dot" aria-hidden="true">
                    {index < currentStageIndex
                      ? "✓"
                      : String(index + 1).padStart(2, "0")}
                  </span>
                  <span>
                    {item.title}
                    <span className="sr-only">
                      （
                      {index < currentStageIndex
                        ? "已完成"
                        : index === currentStageIndex
                          ? "当前步骤"
                          : "待进行"}
                      ）
                    </span>
                  </span>
                </div>
              ))}
            </div>
          )}
          {mode !== "complete" && (
            <div className="practice-banner">
              <span>{mode === "example" ? "占察示例" : "单组占察"}</span>
              <p>
                {mode === "second"
                  ? "第二轮占察：依初轮所现业相选取身、口、意对应轮，不可三轮合掷；也可从礼敬前行开始完整流程。"
                  : mode === "third"
                    ? "第三轮占察：六枚同时起轮三次，以合数查对经文条目。"
                    : mode === "example"
                      ? "这是预设轮相的完整占察流程示例，可随时重看。"
                      : "此入口从第一轮开始；第二轮依初轮业相逐项占察，第三轮以三掷合数查对所问。如按前行逐步操作，请从礼敬前行进入。"}
              </p>
              <div className="practice-banner-actions">
                {mode === "second" && (
                  <button
                    className="btn btn-outline"
                    onClick={() => startRun("third")}
                  >
                    占察第三轮 <span>↗</span>
                  </button>
                )}
                {mode === "example" ? (
                  <button className="text-link" onClick={startExample}>
                    重看占察示例 <span>↗</span>
                  </button>
                ) : (
                  <button
                    className="text-link"
                    onClick={() => startRun("complete")}
                  >
                    从礼敬前行重新占察 <span>↗</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="game-workspace">
            <aside className="game-rail" aria-label="占察流程">
              <span className="rail-label">占察流程</span>
              {stageLabels.map((item, index) => (
                <div
                  className={`rail-step ${stage === item.id ? "selected" : ""} ${index < currentStageIndex ? "passed" : ""}`}
                  key={item.id}
                  aria-current={stage === item.id ? "step" : undefined}
                >
                  <span aria-hidden="true">
                    {index < currentStageIndex ? "✓" : `0${index + 1}`}
                  </span>
                  <div>
                    <strong>{item.title}</strong>
                    <small>
                      {index < currentStageIndex
                        ? "已完成"
                        : stage === item.id
                          ? "正在进行"
                          : "待继续"}
                    </small>
                  </div>
                </div>
              ))}
              <div className="rail-foot">
                <LotusGlyph className="tiny-lotus" />
                <p>
                  缘合故有
                  <br />
                  缘尽则灭
                </p>
              </div>
            </aside>

            <section className="game-board">
              <div
                className="stage-panel"
                key={`${mode}-${stage}${stage === "ritual" ? `-${ritualIndex}` : ""}`}
              >
                {stage === "ritual" && (
                  <>
                    <SectionTitle
                      eyebrow={`前行 · ${ritualIndex + 1} / 4`}
                      title={ritualSteps[ritualIndex].title}
                      detail="依经文卷上次第呈现礼敬、供养、称名、乞请，经文原句与后代仪轨分开标注；页面不代行礼拜，实修请依所依仪轨。"
                    />
                    <div className="ritual-card">
                      <div className="ritual-emblem">
                        <div className="ritual-emblem-inner">
                          {ritualSteps[ritualIndex].label}
                        </div>
                      </div>
                      <div className="ritual-card-copy">
                        <span className="eyebrow">
                          仪轨读本 · {String(ritualIndex + 1).padStart(2, "0")}
                        </span>
                        <h3>{ritualSteps[ritualIndex].title}</h3>
                        <p>{ritualSteps[ritualIndex].text}</p>
                        <blockquote className="ritual-recitation">
                          {ritualSteps[ritualIndex].chant}
                        </blockquote>
                        <small className="ritual-source-note">
                          {ritualSteps[ritualIndex].source}
                        </small>
                        {ritualSteps[ritualIndex].additional && (
                          <p className="ritual-additional">
                            {ritualSteps[ritualIndex].additional}
                          </p>
                        )}
                      </div>
                    </div>
                    {ritualIndex === 2 && (
                      <QuestionPicker
                        value={questionCategoryId}
                        onChange={setQuestionCategoryId}
                      />
                    )}
                    {ritualIndex === 2 && (
                      <div className="chant-counter">
                        <div>
                          <span className="eyebrow">自愿 · 页面内计数</span>
                          <strong>{chantCount} / 1000 声</strong>
                        </div>
                        <button
                          onClick={() =>
                            setChantCount((n) => Math.min(1000, n + 1))
                          }
                        >
                          我已念一声
                        </button>
                        <button
                          onClick={() =>
                            setChantCount((n) => Math.min(1000, n + 10))
                          }
                        >
                          我已念十声
                        </button>
                        <button
                          className="text-link"
                          onClick={() => setChantCount(0)}
                        >
                          清零
                        </button>
                        <p>
                          经文说“满足至千”。计数器不发音、不保存，可默诵、略过或不计数；所问之事只用占位符，无需填写真实信息。
                        </p>
                      </div>
                    )}
                    <div className="soft-notice">
                      <span>先分清单次占察与占察忏</span>
                      <p>
                        本流程串联三组轮相，但每次占察应依所问选用，不必连占三组；长期《占察忏》另有仪轨，不属于单次占察。详见
                        <button
                          type="button"
                          className="inline-topic-link"
                          onClick={() => openStudy("repentance")}
                        >
                          占察忏法说明
                        </button>
                        。
                      </p>
                    </div>
                    <div className="board-footer">
                      <span className="source-ref">
                        根据《占察善恶业报经》卷上 · 线上占察流程
                      </span>
                      <button
                        className="btn btn-dark"
                        onClick={advanceFromRitual}
                        disabled={rolling}
                      >
                        {ritualIndex === ritualSteps.length - 1
                          ? "前行完成，开始第一轮"
                          : "礼敬完成，继续"}{" "}
                        <span>→</span>
                      </button>
                    </div>
                  </>
                )}

                {stage === "catalog" && (
                  <>
                    <SectionTitle
                      eyebrow="十九枚 · 三组轮相"
                      title="先认一认手边的木轮"
                      detail="模型依经文形制与实物图校对：四面纵向，中段方平，两端斜收；各类刻记按各自规则显示。"
                    />
                    <div className="mini-group-head">
                      <span>第一组 · 十枚</span>
                      <small>一善一恶，对应身口意十业</small>
                    </div>
                    <ThreeWheelTray
                      wheels={tenKarma.map((item) => firstWheelSpec(item))}
                      label="第一组十枚四面占察木轮"
                      className="tray-ten"
                    />
                    <div className="catalog-wheels ten-wheel-grid">
                      {tenKarma.map((item) => (
                        <div className="catalog-wheel" key={item.id}>
                          <strong>
                            {chineseNumeral(item.id)} · {item.scope}
                          </strong>
                          <span className="specimen-face-pair">
                            <b className="good">{item.good}</b>
                            <b className="bad">{item.bad}</b>
                          </span>
                          <small>另两面空白</small>
                        </div>
                      ))}
                    </div>
                    <div className="mini-group-head">
                      <span>第二组 · 三枚</span>
                      <small>分别主身、口、意；四种画刻</small>
                    </div>
                    <ThreeWheelTray
                      wheels={(["身", "口", "意"] as Scope[]).map((scope) =>
                        secondWheelSpec(`catalog-${scope}`, scope),
                      )}
                      label="第二组三枚身口意四面木轮"
                      className="tray-three"
                    />
                    <div className="catalog-wheels three-wheel-grid">
                      {(["身", "口", "意"] as Scope[]).map((scope) => (
                        <div className="catalog-wheel wide" key={scope}>
                          <strong>{scope}轮</strong>
                          <small>长画 · 短画 · 粗深刻 · 细浅刻</small>
                        </div>
                      ))}
                    </div>
                    <div className="mini-group-head">
                      <span>第三组 · 六枚</span>
                      <small>一至十八数，每轮各列连续三数</small>
                    </div>
                    <ThreeWheelTray
                      wheels={faceSets.map((_, index) => thirdWheelSpec(index))}
                      label="第三组六枚中文数字四面木轮"
                      className="tray-six"
                    />
                    <div className="catalog-wheels six-wheel-grid">
                      {chineseFaceSets.map((set) => (
                        <div className="catalog-wheel" key={set[0]}>
                          <strong>{set.join(" / ")}</strong>
                          <small>三面数字 · 一面空白</small>
                        </div>
                      ))}
                    </div>
                    <div className="colour-key">
                      <span className="good">十善 · 红字</span>
                      <span className="bad">十恶 · 黑字</span>
                      <span className="line-good">善业 · 红画长／短</span>
                      <span className="line-bad">恶业 · 黑刻粗深／细浅</span>
                      <p>
                        依法定形：木轮小指许、长不足一寸，中段四面方平、两头斜收。第一组十枚善恶相对、两面空白；第二组三枚主身口意，善画饰而恶损刻；第三组六枚各三数一空白。经文未定涂色；本站取弘一、梦参所述讲记款：浅色香木、善红恶黑。图中朱墨仅作实物辨认，不是界面状态色（站内善青、恶赭）。
                      </p>
                    </div>
                    <div className="soft-notice">
                      <span>使用语境</span>
                      <p>
                        传统常见两种用法：观十善恶与三业轻重用第一、二组，疑惑事求决用第三组。本页串联三组仅为说明次第，实际占察按所问选用即可。
                      </p>
                    </div>
                    <div className="board-footer">
                      <span className="source-ref">
                        《占察善恶业报经》：其轮有十、三、六
                      </span>
                      <button
                        className="btn btn-dark"
                        onClick={() => setStage("first")}
                      >
                        已了解轮相，进行初轮占察 <span>→</span>
                      </button>
                    </div>
                  </>
                )}

                {stage === "first" && (
                  <>
                    <SectionTitle
                      eyebrow="初轮 · 十枚"
                      title="看看十善与十恶如何现相"
                      detail="十枚木轮依次对应身三、口四、意三；每枚四面，一面善、一面恶、两面空白，同时起轮并记录停面。"
                    />
                    <div className="roll-explainer">
                      <Seal>初轮</Seal>
                      <p>
                        每枚轮四面，一善、一恶、两空白；线上程序按 1/4、1/4、1/2 等概率随机起轮。颜色只作辨识，经文未规定。
                      </p>
                    </div>
                    <ThreeWheelTray
                      wheels={firstTrayWheels}
                      label="第一轮十枚木轮轮相"
                      rolling={rolling}
                      rollingIds={rollingIds}
                      className="tray-ten"
                    />
                    <div className="roll-invitation roll-cta-panel">
                      <h3>
                        {firstResults.length
                          ? "初轮线上起轮完成"
                          : "至心起轮，占察初轮"}
                      </h3>
                      <p>
                        经文记载以净物承接、仰手旁掷；线上由程序随机起轮，实体木轮请依所依仪轨操作。空白面也保留在记录中。
                      </p>
                      <button
                        className="btn btn-terracotta"
                        onClick={rollFirst}
                        disabled={rolling}
                      >
                        {rolling
                          ? "木轮转动中…"
                          : mode === "example"
                            ? "重看占察示例"
                            : firstResults.length
                              ? "重新占察初轮"
                              : "起轮占察初轮"}{" "}
                        <span>↗</span>
                      </button>
                    </div>
                    {firstResults.length > 0 && (
                      <>
                        <div className="roll-result-grid">
                          {tenKarma.map((item, index) => {
                            const result = firstResults.find(
                              (r) => r.id === item.id,
                            )!;
                            return (
                              <div
                                className={`result-tile ${result.side === "善" ? "is-good" : result.side === "恶" ? "is-bad" : "is-empty"}`}
                                key={item.id}
                                style={{
                                  animationDelay: `calc(var(--motion-stagger) * ${Math.min(index, 5)})`,
                                }}
                              >
                                <div className="tile-top">
                                  <span>{chineseNumeral(item.id)}</span>
                                  <span>{item.scope}</span>
                                </div>
                                <strong>
                                  {result.side === "善"
                                    ? item.good
                                    : result.side === "恶"
                                      ? item.bad
                                      : "未现轮相"}
                                </strong>
                                <small>
                                  {item.scope}业 · {result.side}
                                </small>
                              </div>
                            );
                          })}
                        </div>
                        <div className="interpretation-strip">
                          <div>
                            <span className="eyebrow">初轮记录</span>
                            <strong>
                              {
                                firstResults.filter((r) => r.side === "善")
                                  .length
                              }{" "}
                              善 ·{" "}
                              {
                                firstResults.filter((r) => r.side === "恶")
                                  .length
                              }{" "}
                              恶 ·{" "}
                              {
                                firstResults.filter((r) => r.side === "空白")
                                  .length
                              }{" "}
                              空白
                            </strong>
                          </div>
                          <p>
                            经文建议逐一思惟所现业相，并与所问事项相验。
                          </p>
                        </div>
                        <div className="board-footer">
                          <button
                            className="text-link"
                            onClick={restartFirst}
                            disabled={rolling}
                          >
                            {mode === "example"
                              ? "从礼敬前行重看示例"
                              : "重新占察初轮"}
                          </button>
                          <button
                            className="btn btn-dark"
                            onClick={() => {
                              setSecondIndex(0);
                              setCandidate(null);
                              setStage("second");
                            }}
                            disabled={rolling}
                          >
                            记录初轮结果，继续第二轮 <span>→</span>
                          </button>
                        </div>
                      </>
                    )}
                  </>
                )}

                {stage === "second" && (
                  <>
                    <SectionTitle
                      eyebrow="第二轮 · 三枚"
                      title={
                        mode === "second"
                          ? "分别看看身、口、意三轮"
                          : "为已现业相察其久近强弱"
                      }
                      detail="长画、短画表善业久近，粗深刻、细浅刻表恶业久近；按身、口、意分别使用对应木轮。"
                    />
                    <div className="face-legend">
                      {(
                        Object.entries(strengthFaces) as Array<
                          [StrengthSide, (typeof strengthFaces)[StrengthSide]]
                        >
                      ).map(([key, item]) => (
                        <div className={`face-chip ${item.tone}`} key={key}>
                          <span
                            className={`mark-sample ${key}`}
                            aria-hidden="true"
                          />
                          {item.label}
                        </div>
                      ))}
                    </div>
                    {mode === "second" ? (
                      <>
                        <ThreeWheelTray
                          wheels={secondPracticeWheels}
                          label="请依第一轮所现业相，分别占察相应的身、口、意轮；不可一掷通占"
                          rolling={rolling}
                          rollingIds={rollingIds}
                          className="tray-three"
                        />
                        <div className="practice-wheel-list">
                          {(["身", "口", "意"] as Scope[]).map((scope) => (
                            <div className="practice-wheel-row" key={scope}>
                              <div>
                                <span className="eyebrow">对应轮</span>
                                <h3>{scope}轮</h3>
                                <small>主{scope}业 · 四面</small>
                              </div>
                              <span className="specimen-stamp">{scope}</span>
                              <div className="practice-result">
                                {secondPractice[scope] ? (
                                  <>
                                    <strong key={secondPractice[scope]}>
                                      {
                                        strengthFaces[secondPractice[scope]!]
                                          .label
                                      }
                                    </strong>
                                    <p>
                                      {
                                        strengthFaces[secondPractice[scope]!]
                                          .gloss
                                      }
                                    </p>
                                  </>
                                ) : (
                                  <p>尚未起轮</p>
                                )}
                              </div>
                              <button
                                className="btn btn-outline"
                                onClick={() => rollSecondPractice(scope)}
                                disabled={rolling}
                              >
                                起轮占察 <span>↗</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : activeItems.length === 0 ? (
                      <div className="empty-state">
                        <div className="empty-seal">空</div>
                        <h3>初轮没有显出善恶记号</h3>
                        <p>
                          本次初轮未现善恶，第二轮无待对应业相；不据空白推断个人状态。
                        </p>
                        <button
                          className="btn btn-dark"
                          onClick={() => setStage("third")}
                        >
                          占察第三轮 <span>→</span>
                        </button>
                      </div>
                    ) : secondIndex >= activeItems.length ? (
                      <div className="empty-state">
                        <div className="empty-seal">记</div>
                        <h3>第二轮记录完成</h3>
                        <p>
                          共对应 {activeItems.length}{" "}
                          条已现业相；身、口、意应分别掷轮，不以一掷通占。
                        </p>
                        <ul className="saved-second-list">
                          {activeItems.map((item) => {
                            const saved = secondResults[item.id];
                            return saved ? (
                              <li key={item.id}>
                                <span>
                                  {item.karma.scope} ·{" "}
                                  {item.side === "善"
                                    ? item.karma.good
                                    : item.karma.bad}
                                </span>
                                <b>{strengthFaces[saved].label}</b>
                              </li>
                            ) : null;
                          })}
                        </ul>
                        <button
                          className="btn btn-dark"
                          onClick={() => setStage("third")}
                        >
                          继续第三轮占察 <span>→</span>
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="current-match">
                          <div className="match-counter">
                            <span className="eyebrow">对应记录</span>
                            <strong>
                              {chineseNumeral(secondIndex + 1)}
                              <small> / {activeItems.length}</small>
                            </strong>
                          </div>
                          <div className="match-current">
                            <span className="eyebrow">
                              初轮所现 · {currentTask.karma.scope}业 ·{" "}
                              {currentTask.side}
                            </span>
                            <h3>
                              {currentTask.side === "善"
                                ? currentTask.karma.good
                                : currentTask.karma.bad}
                            </h3>
                            <p>
                              取用「{currentTask.karma.scope}
                              轮」，依此项逐一观察。
                            </p>
                          </div>
                        </div>
                        <ThreeWheelTray
                          wheels={[activeSecondWheel]}
                          label={`第二轮 · ${currentTask.karma.scope}业轮相`}
                          rolling={rolling}
                          className="tray-single"
                        />
                        {candidate && (
                          <div
                            className={`candidate-card ${strengthFaces[candidate].tone}`}
                          >
                            <span className="candidate-mark">
                              {candidate.startsWith("善") ? "善" : "恶"}
                            </span>
                            <div>
                              <strong>{strengthFaces[candidate].label}</strong>
                              <p>{strengthFaces[candidate].gloss}</p>
                              {candidateMatches && (
                                <small>与初轮善恶相应 · 这条可记入</small>
                              )}
                              {!candidateMatches && (
                                <small className="mismatch">
                                  与初轮善恶不相应 · 不强行解释
                                </small>
                              )}
                            </div>
                            <span className="candidate-line" />
                          </div>
                        )}
                        <div className="board-footer">
                          <span className="source-ref">
                            {candidate
                              ? candidateMatches
                                ? "本次线上占得轮相"
                                : "不相应时可回礼敬前行重新占察，或略过此项"
                              : "随初轮所现业相逐项占察，不以一掷通占"}
                          </span>
                          {!candidate ? (
                            <button
                              className="btn btn-terracotta"
                              onClick={rollSecond}
                              disabled={rolling}
                            >
                              {rolling
                                ? "木轮停驻中…"
                                : `起轮占察${currentTask.karma.scope}轮`}{" "}
                              <span>↗</span>
                            </button>
                          ) : candidateMatches ? (
                            <button
                              className="btn btn-dark"
                              onClick={recordSecond}
                              disabled={rolling}
                            >
                              {rolling
                                ? "木轮停驻中…"
                                : "记录相应轮相，继续占察 →"}
                            </button>
                          ) : (
                            <div className="inline-actions">
                              <button
                                className="quiet-button"
                                onClick={() => {
                                  setCandidate(null);
                                  setStage("ritual");
                                  setRitualIndex(0);
                                }}
                                disabled={rolling}
                              >
                                返回礼敬前行，重新开始占察
                              </button>
                              <button
                                className="btn btn-outline"
                                onClick={skipSecond}
                                disabled={rolling}
                              >
                                {rolling
                                  ? "木轮停驻中…"
                                  : "略过此项（不作判读）→"}
                              </button>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                    {mode === "complete" &&
                      secondIndex >= activeItems.length &&
                      skippedSecondCount > 0 && (
                        <div
                          className="skip-summary"
                          role="status"
                          aria-live="polite"
                        >
                          <strong>
                            二轮未相应 · 已略过（{skippedSecondCount} 项）
                          </strong>
                          <p>
                            以下项目与初轮不相应，已略过、不作解释，未记为相应结果。
                          </p>
                          <ul>
                            {activeItems
                              .filter((item) =>
                                skippedSecondIds.includes(item.id),
                              )
                              .map((item) => (
                                <li key={item.id}>
                                  {item.karma.scope}业 ·{" "}
                                  {item.side === "善"
                                    ? item.karma.good
                                    : item.karma.bad}
                                </li>
                              ))}
                          </ul>
                        </div>
                      )}
                    {mode === "second" && (
                      <div className="practice-footer">
                        <span className="source-ref">
                          单组占察：依初轮结果取用对应业轮；如需查第三轮可继续。
                        </span>
                        <div className="inline-actions">
                          <button
                            className="btn btn-outline"
                            onClick={() => startRun("third")}
                          >
                            占察第三轮 <span>→</span>
                          </button>
                          <button className="text-link" onClick={home}>
                            结束本次占察 <span>→</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {stage === "third" && (
                  <>
                    <SectionTitle
                      eyebrow="第三轮 · 六枚 · 三掷"
                      title="六枚齐掷，三次合成一个数"
                      detail="每枚轮三个数字面与一个空白面各占 1/4，空白记零；六枚同掷三次后合计。各枚数字段不同，合数并非 1–189 均匀分布。"
                    />
                    <div className="roll-explainer">
                      <Seal>三轮</Seal>
                      <p>
                        六枚数字依次覆盖 1–18，单次最多 63，三掷合计 0–189。三次皆未显数则为 0；经文轮相为 1–189 条，未列 0。
                      </p>
                    </div>
                    {mode === "complete" && skippedSecondCount > 0 && (
                      <div className="soft-notice">
                        <span>二轮略过</span>
                        <p>
                          本次占察中有 {skippedSecondCount}{" "}
                          项与初轮不相应并已略过；第三轮仍以三掷合数查对经文。
                        </p>
                      </div>
                    )}
                    {thirdTrials.length === 0 ? (
                      <QuestionPicker
                        value={questionCategoryId}
                        onChange={setQuestionCategoryId}
                      />
                    ) : (
                      <div className="question-locked" role="status">
                        <span>所观类别已定</span>
                        <strong>
                          {categoryById(questionCategoryId).label}
                        </strong>
                        <small>起轮后不更改类别，避免看结果倒推问题。</small>
                      </div>
                    )}
                    <div className="distribution-note">
                      <strong>先知分布，再看合数</strong>
                      <p>
                        189 条并非等概率：每枚有一面空白，三掷合数约 94.6% 落在 90–165，极端条目极少出现；这是轮面结构所致。
                      </p>
                      <div className="distribution-bar" aria-hidden="true">
                        <span style={{ left: "47.6%", width: "39.7%" }} />
                      </div>
                      <small>
                        0　　　　　　　　　90　　　　　　　　165　　　　　189
                      </small>
                    </div>
                    <ThreeWheelTray
                      wheels={thirdTrayWheels}
                      label="第三组六枚、每枚三面中文数字和一面空白的木轮"
                      rolling={rolling}
                      className="tray-six"
                    />
                    <div className="third-dice-row">
                      {faceSets.map((set, index) => {
                        const latest = latestThirdTrial?.faces.find(
                          (x) => x.wheel === index + 1,
                        );
                        return (
                          <div className="third-die" key={set[0]}>
                            <span>第 {chineseNumeral(index + 1)} 轮</span>
                            <strong
                              key={
                                latest
                                  ? `v-${latest.visible ?? "blank"}`
                                  : "idle"
                              }
                            >
                              {latest
                                ? latest.visible === null
                                  ? "空白"
                                  : chineseNumeral(latest.visible)
                                : chineseFaceSets[index].join(" / ")}
                            </strong>
                          </div>
                        );
                      })}
                    </div>
                    <div className="trial-stack">
                      {thirdTrials.map((trial, index) => (
                        <div className="trial-row" key={`trial-${index}`}>
                          <span className="trial-index">
                            第 {chineseNumeral(index + 1)} 掷
                          </span>
                          <div className="trial-faces">
                            {trial.faces.map((item) => (
                              <span
                                className={
                                  item.visible
                                    ? "visible-number"
                                    : "blank-number"
                                }
                                key={item.wheel}
                              >
                                {item.visible === null
                                  ? "·"
                                  : chineseNumeral(item.visible)}
                              </span>
                            ))}
                          </div>
                          <strong>
                            小计 <i>{chineseNumeral(trial.subtotal)}</i>
                          </strong>
                        </div>
                      ))}
                    </div>
                    <div className="sum-panel">
                      <span>三掷合计</span>
                      <strong>{chineseNumeral(thirdTotal)}</strong>
                      <small>／ 一百八十九</small>
                    </div>
                    <div className="board-footer">
                      <button
                        className="text-link"
                        onClick={() => setThirdTrials([])}
                        disabled={rolling}
                      >
                        清空本次三掷记录
                      </button>
                      {thirdTrials.length < 3 ? (
                        <button
                          className="btn btn-terracotta"
                          onClick={rollThird}
                          disabled={rolling}
                        >
                          {rolling
                            ? "正在起轮…"
                            : `第 ${thirdTrials.length + 1} / 3 次起轮`}{" "}
                          <span>↗</span>
                        </button>
                      ) : (
                        <button
                          className="btn btn-dark"
                          onClick={() => setStage("result")}
                          disabled={rolling}
                        >
                          合计并看经文条目 <span>→</span>
                        </button>
                      )}
                    </div>
                  </>
                )}

                {stage === "result" && (
                  <>
                    <SectionTitle
                      eyebrow="第三轮 · 对照经文"
                      title={
                        thirdTotal === 0
                          ? "三掷皆空白"
                          : `合计 ${thirdTotal} · 轮相条目`
                      }
                      detail="条目依 CBETA《占察善恶业报经》卷上转简体；属历史经典文本，并非个人预言。"
                    />
                    {mode === "complete" && skippedSecondCount > 0 && (
                      <div className="soft-notice">
                        <span>二轮记录</span>
                        <p>
                          本次占察有 {skippedSecondCount}{" "}
                          项与初轮不相应并已略过；本页只按第三轮三掷合数查条目。
                        </p>
                      </div>
                    )}
                    {thirdTotal !== 0 && signs.length === 0 ? (
                      signsError ? (
                        <div className="no-result-card" role="status">
                          <div className="empty-seal large">经</div>
                          <h3>经文条目暂时未能载入</h3>
                          <p>
                            请检查网络后
                            <button
                              type="button"
                              className="text-link"
                              onClick={() => setSignsError(false)}
                            >
                              重新载入
                            </button>
                            ；三掷记录已保留在下方计算明细中。
                          </p>
                        </div>
                      ) : (
                        <>
                          <div
                            className="sign-card sign-card-skeleton"
                            aria-busy="true"
                            aria-hidden="true"
                          >
                            <div className="sign-number">
                              <span className="skeleton-block skeleton-number" />
                              <span className="skeleton-block skeleton-label" />
                            </div>
                            <div className="sign-copy">
                              <span className="skeleton-block skeleton-line skeleton-line-short" />
                              <span className="skeleton-block skeleton-line skeleton-line-tall" />
                              <span className="skeleton-block skeleton-line" />
                              <span className="skeleton-block skeleton-line skeleton-line-short" />
                            </div>
                          </div>
                          <p className="sr-only" role="status">
                            正在载入一百八十九相与白话译文，载入后自动显示第{" "}
                            {thirdTotal} 相。
                          </p>
                        </>
                      )
                    ) : thirdTotal === 0 || !resultSign ? (
                      <div className="no-result-card">
                        <div className="empty-seal large">无</div>
                        <h3>三次都没有显数</h3>
                        <p>
                          三掷六枚均未显数，合计为 0；经文轮相 1–189 条，无合数为零的条目，故不作判读，也不据此推断个人。
                        </p>
                      </div>
                    ) : (
                      <div className="sign-card">
                        <div className="sign-number">
                          <small>{resultSign.period}条目</small>
                          <strong>
                            {String(resultSign.number).padStart(3, "0")}
                          </strong>
                          <i>／189</i>
                        </div>
                        <div className="sign-copy">
                          <span className="eyebrow">
                            《占察善恶业报经》卷上 · 轮相第 {resultSign.number}
                          </span>
                          <blockquote>
                            “{resultSign.textSimplified}。”
                          </blockquote>
                          <div className="sign-translation">
                            <span>现代译文</span>
                            <p>{resultSign.modernTranslation}</p>
                          </div>
                          {(() => {
                            const notes = classicalNotesFor(resultSign);
                            return notes.length > 0 ? (
                              <div className="sign-translation sign-term-notes">
                                <span>古语词小注</span>
                                <p>
                                  {notes
                                    .map(
                                      (note) => `${note.term}：${note.gloss}`,
                                    )
                                    .join("；")}
                                  。仅释词义，不改写经文原句。
                                </p>
                              </div>
                            ) : null;
                          })()}
                          <div className="sign-scope-note">
                            <b>{resultSign.period}段</b>
                            <p>
                              {groupText(resultSign.period)}
                              仅示经文分类，不判断个人现实或未来。
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                    {thirdTotal !== 0 && resultSign && (
                      <ResultReading
                        sign={resultSign}
                        category={categoryById(questionCategoryId)}
                        trials={thirdTrials}
                        isExample={mode === "example"}
                        onOpenLibrary={() => openStudy("library")}
                      />
                    )}
                    <div className="calculation-details">
                      <div className="calculation-head">
                        <span className="eyebrow">计算明细</span>
                        <strong>六枚同时掷三次，记录合数</strong>
                      </div>
                      {thirdTrials.map((trial, index) => (
                        <div className="calc-line" key={`calc-${index}`}>
                          <span>第 {index + 1} 掷</span>
                          {trial.faces.map((face) => (
                            <i key={face.wheel}>{face.visible ?? "空"}</i>
                          ))}
                          <b>= {trial.subtotal}</b>
                        </div>
                      ))}
                      <div className="calc-total">
                        <span>条目编号</span>
                        <strong>{thirdTotal}</strong>
                      </div>
                    </div>
                    {mode === "example" ? (
                      <BoundaryNote short="以上为预设占察示例，仅作流程与经文条目展示；不替代医疗、法律、财务等专业判断。" />
                    ) : (
                      <BoundaryNote />
                    )}
                    <div className="board-footer">
                      <button
                        className="text-link"
                        onClick={() =>
                          mode === "example"
                            ? startExample()
                            : (setThirdTrials([]), setStage("third"))
                        }
                      >
                        {mode === "example"
                          ? "从礼敬前行重看示例"
                          : "重新占察第三轮"}
                      </button>
                      <div className="inline-actions">
                        <button
                          className="btn btn-outline"
                          onClick={() => openStudy("text")}
                        >
                          翻阅一百八十九相
                        </button>
                        <button
                          className="btn btn-dark"
                          onClick={() => startRun("complete")}
                        >
                          从礼敬前行重新占察 <span>↗</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </section>

            <aside className="annotation-rail">
              <div className="annotation-card">
                <span className="annotation-kicker">轮相札记</span>
                <LotusGlyph className="annotation-seal" />
                <h3>
                  {stage === "ritual"
                    ? "至心，不是仪式表演"
                    : stage === "catalog"
                      ? "十九枚，分三组"
                      : stage === "first"
                        ? "十善恶，相对成对"
                        : stage === "second"
                          ? "善恶相，分别核对"
                          : stage === "third"
                            ? "总和，不超过一百八十九"
                            : "记录不等于断言"}
                </h3>
                <p>
                  {stage === "ritual"
                    ? "页面仅呈现经文与仪轨读本，实修请依所依仪轨礼敬；经文与后代说明已分别标注。"
                    : stage === "catalog"
                      ? "十枚看善恶，三枚看业之强弱久近，六枚查三世报相。"
                      : stage === "first"
                        ? "善、恶、空白如实记录，不为得到想要的结果反复重占。"
                        : stage === "second"
                          ? "看二轮与初轮的业类、善恶是否相应；不相应时不作宿命化解释。"
                          : stage === "third"
                            ? "六枚同掷，三次小计相加为条目序号；全空白记零。"
                            : "经典原文、现代白话与线上起轮在结果页分层呈现。"}
                </p>
                <div className="annotation-line" />
                <span className="annotation-foot">
                  资料注记 ·{" "}
                  {stage === "ritual"
                    ? "卷上仪轨"
                    : stage === "third" || stage === "result"
                      ? "第三轮相"
                      : "十九轮结构"}
                </span>
              </div>
              <div className="quick-source">
                <span>依据经典</span>
                <strong>《占察善恶业报经》</strong>
                <small>菩提灯译 · 大正藏 T17 No.839</small>
                <button
                  className="text-link"
                  onClick={() => openStudy("sources")}
                >
                  查看版本与引用 <span>→</span>
                </button>
              </div>
            </aside>
          </div>
        </main>
      )}

      {page === "study" && (
        <main
          className="study-page content-width"
          id="main-content"
          tabIndex={-1}
        >
          <section className="study-hero">
            <span className="eyebrow">占察法要略 · 经典与仪轨</span>
            <h1>
              把轮相、仪轨与经文
              <br />
              <em>慢慢读清楚。</em>
            </h1>
            <p>
              经文原义、后世讲解与线上占察功能分层标注，供了解木轮形制、占察次第与出处。
            </p>
            <div className="study-toc">
              <a href="#/study/shape">木轮形制</a>
              <a href="#/study/rules">三组规则</a>
              <a href="#/study/repentance">占察忏法</a>
              <a href="#/study/terms">术语释义</a>
              <a href="#/study/text">189条轮相</a>
              <a href="#/study/library">经文库</a>
              <a href="#/study/sources">资料来源</a>
            </div>
          </section>
          <section className="study-section" id="shape">
            <SectionTitle
              eyebrow="形制 · 经文原义"
              title="木轮，不是骰子"
              detail="经文说木轮“小指许”，不足一寸，中部四面方平，两端斜削，便于转动。下方模型按四面长棱轮制作。"
            />
            <div className="shape-demo">
              <div className="shape-wheel">
                <ThreeWheelTray
                  wheels={[firstWheelSpec(tenKarma[0])]}
                  label="四面长棱形占察木轮三维结构示意"
                  className="tray-single tray-shape"
                />
              </div>
              <div className="shape-notes">
                <div>
                  <span>01</span>
                  <b>短小</b>
                  <p>长约小指，不足一寸。</p>
                </div>
                <div>
                  <span>02</span>
                  <b>中段方平</b>
                  <p>四个纵向主面，中段平直。</p>
                </div>
                <div>
                  <span>03</span>
                  <b>两头渐斜</b>
                  <p>两端收尖，便于转动。</p>
                </div>
              </div>
            </div>
            <div className="source-quote">
              “正中令其四面方平，自余向两头斜渐去之，仰手傍掷，令使易转。”
              <small>《占察善恶业报经》卷上 · 形制条</small>
            </div>
            <div className="visual-source-row">
              <span>
                模型依经文形制定形，并取弘一法师提倡、梦参讲记所述轮款定色：浅色香木、善红恶黑；现代实物另有深红木黄字、绿线黑刻等款，经文未定涂色。
              </span>
            </div>
            <div className="colour-key">
              <span className="good">善面 · 朱色</span>
              <span className="bad">恶面 · 墨色</span>
              <p>
                原经未定涂色；朱、墨仅还原讲记款实物配色，不是界面状态色（站内善为青、恶为赭）。第二组仍以画饰、刻痕及长短深浅为原典标记。
              </p>
            </div>
          </section>
          <section className="study-section" id="rules">
            <SectionTitle
              eyebrow="十九枚 · 三种轮相"
              title="三组轮相，各有其用"
              detail="经典分为十、三、六三类。常见用法：初轮与二轮观十善恶、三业轻重，三轮按三次合数对照条目。"
            />
            <div className="rule-columns">
              {wheelGroups.map((group) => (
                <article className="rule-column" key={group.id}>
                  <div className="rule-count">
                    {group.count}
                    <small>枚</small>
                  </div>
                  <span className="eyebrow">{group.name}</span>
                  <p>{group.summary}</p>
                  {group.id === "first" && (
                    <div className="rule-pills">
                      <span>身三</span>
                      <span>口四</span>
                      <span>意三</span>
                    </div>
                  )}
                  {group.id === "second" && (
                    <ul>
                      <li>长画 / 短画：善业</li>
                      <li>粗深刻 / 细浅刻：恶业</li>
                    </ul>
                  )}
                  {group.id === "third" && (
                    <ul>
                      <li>1–160：现世</li>
                      <li>161–171：过去世</li>
                      <li>172–189：未来世</li>
                    </ul>
                  )}
                </article>
              ))}
            </div>
            <div className="soft-notice">
              <span>关于完整流程</span>
              <p>
                《占察经》分别说明三类轮相；后世也有用第一、二组或仅用第三组的日常用法。全程入口为便于连续操作而串联三组，实际占察仍依所问选用。
              </p>
            </div>
          </section>
          <section className="study-section repentance-section" id="repentance">
            <SectionTitle
              eyebrow="长期修持 · 与单次占察分开"
              title="占察忏法，有另一段修持次第"
              detail="以下据《占察善恶业报经》卷上 0903c17–0904b03 梳理忏悔法；它不属于单次占察前行，也非完整科仪，实修请依《占察善恶业报经行法》原文及正规指导。"
            />
            <div className="repentance-flow">
              <article>
                <span>一</span>
                <div>
                  <h3>先观察业相，判断是否需要先修忏</h3>
                  <p>
                    经文面向修禅定、无相智慧者：先以初轮观察宿世恶业轻重；恶业多厚者先修忏悔。网页随机轮相不可当作个人罪业诊断。
                  </p>
                </div>
              </article>
              <article>
                <span>二</span>
                <div>
                  <h3>备办静处与身心供养</h3>
                  <p>
                    住静处，随力庄严一室，安置佛事经法，悬幡备供，沐浴净衣。经文说“随力所能”，器物丰俭不是修持资格。
                  </p>
                </div>
              </article>
              <article>
                <span>三</span>
                <div>
                  <h3>昼间三时礼敬、称名</h3>
                  <p>
                    每日三时称名，敬礼过去七佛、五十三佛；次第观礼十方诸佛色身、舍利、形像、塔寺与一切佛事，再总礼十方三世诸佛、法藏、贤圣，最后别礼地藏菩萨。全文见行法原文。
                  </p>
                </div>
              </article>
              <article>
                <span>四</span>
                <div>
                  <h3>发露忏悔，继而劝请、随喜、回向</h3>
                  <p>
                    礼毕发露所作罪，仰告诸佛，愿后不再造；观罪性由虚妄颠倒心起、本性空寂，再发劝请、随喜、回向愿。
                  </p>
                </div>
              </article>
              <article>
                <span>五</span>
                <div>
                  <h3>静室称名与夜间用功，日日不废</h3>
                  <p>
                    发愿后至静室端坐，称诵或默念地藏名号，减少睡眠；昏沉时可在道场旋绕诵念。夜间能备灯烛则三时供养、悔过、发愿，否则静室诵念。每日如是，不令懈废。
                  </p>
                </div>
              </article>
              <article>
                <span>六</span>
                <div>
                  <h3>七日后每日清晨，以第二轮检验三业</h3>
                  <p>
                    清净所需时间因业障与根性而异，经文提到七日、十四日、四十九日乃至千日，并非人人七日即成。满七日后，每日清晨以第二轮频三掷，身、口、意皆得纯善相，方称清净相；单次占察不能代替此检验。
                  </p>
                </div>
              </article>
            </div>
            <div className="soft-notice">
              <span>范围与出处</span>
              <p>
                本段仅为经文流程提要，非可直接照读的完整科仪。原文见 CBETA 卷上 0903c17–0904b03；完整行法与每日功课参见下方来源，并以正规佛教机构指导为准。网页串联三组轮相不能代替长期修忏。
              </p>
            </div>
          </section>
          <section className="study-section" id="terms">
            <SectionTitle eyebrow="小词笺" title="先辨清几枚关键词" />
            <div className="term-list">
              <div>
                <b>十善 / 十恶</b>
                <p>
                  身业三、口业四、意业三；本页依经文一一对应显示。
                </p>
              </div>
              <div>
                <b>身、口、意</b>
                <p>
                  行为、言语、念虑三类；第二组按所对应业类分别使用，不以三轮合掷通占。
                </p>
              </div>
              <div>
                <b>相应 / 不相应</b>
                <p>
                  占得之相须与所观、所思相合；不相应称“虚谬”，不强套结论。
                </p>
              </div>
              <div>
                <b>空白</b>
                <p>
                  本页以空白面表示“所掷未现字”；实际轮器与空面安排以具体制作及仪轨为准。
                </p>
              </div>
              <div>
                <b>三世</b>
                <p>
                  经文所说现世、过去世、未来世；此处仅作分类说明，不作人生预测。
                </p>
              </div>
            </div>
          </section>
          <section className="study-section" id="text">
            <SectionTitle
              eyebrow="经文轮相 · 1–189"
              title="一百八十九条，逐条可查"
              detail="条目依 CBETA《占察善恶业报经》卷上，并列简体经文、传统字形与现代白话；译文只释字面，不代替经文或判定个人处境。"
            />
            <div className="third-lookup">
              <div>
                <span className="eyebrow">第三轮占察后的经文索引</span>
                <h3>按三轮合数查条目</h3>
                <p>
                  已按仪轨完成三掷（线上或实体）者，可输入合数查经文与白话。此处只作条目索引，不替代占察或解释个人处境。
                </p>
              </div>
              <form onSubmit={lookupThirdSign}>
                <label htmlFor="third-total">合数（0–189）</label>
                <div className="third-lookup-controls">
                  <input
                    id="third-total"
                    aria-describedby="third-lookup-help"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    max="189"
                    step="1"
                    required
                    value={lookupInput}
                    onChange={(event) => setLookupInput(event.target.value)}
                  />
                  <button className="btn btn-dark" type="submit">
                    查经文
                  </button>
                </div>
                <small id="third-lookup-help">
                  三次都没有显出数字时记为 0；经文轮相条目为 1–189。
                </small>
              </form>
            </div>
            {lookupNumber !== null && (
              <div className="third-lookup-result" aria-live="polite">
                {lookupNumber === 0 ? (
                  <>
                    <strong>合数 0 · 三掷均未显数</strong>
                    <p>经文所列轮相为 1–189 条，没有合数为零的条目。</p>
                  </>
                ) : signs.length === 0 ? (
                  signsError ? (
                    <p>
                      经文条目暂时未能载入，请
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => setSignsError(false)}
                      >
                        重新载入
                      </button>
                      。
                    </p>
                  ) : (
                    <p>正在载入经文条目…</p>
                  )
                ) : lookupSign ? (
                  <>
                    <strong>
                      合数 {lookupNumber} · {lookupSign.period}条目
                    </strong>
                    <blockquote>“{lookupSign.textSimplified}。”</blockquote>
                    <div className="lookup-translation">
                      <b>现代译文</b>
                      <p>{lookupSign.modernTranslation}</p>
                    </div>
                    <p>
                      {groupText(lookupSign.period)}
                      仅为经典条目索引，不判断个人现况或未来。
                    </p>
                  </>
                ) : (
                  <p>没有找到对应条文，请核对合数。</p>
                )}
              </div>
            )}
            <div className="sign-library-controls">
              <label className="search-field">
                <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                  <circle
                    cx="8.6"
                    cy="8.6"
                    r="5.4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                  <path
                    d="m12.8 12.8 4.2 4.2"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
                <span className="sr-only">搜索轮相原文、译文或序号</span>
                <input
                  value={searchText}
                  onChange={(e) => {
                    setSearchText(e.target.value);
                    setPageNum(0);
                  }}
                  placeholder="搜索轮相原文、译文或序号"
                  onKeyDown={(e) => eventBoundary(e, "next")}
                />
              </label>
              <div className="filter-chips">
                {["全部", "现世", "过去世", "未来世"].map((period) => (
                  <button
                    type="button"
                    className={filterPeriod === period ? "filter-active" : ""}
                    aria-pressed={filterPeriod === period}
                    onClick={() => resetStudyFilter(period)}
                    key={period}
                  >
                    {period}
                  </button>
                ))}
              </div>
            </div>
            {signs.length === 0 ? (
              signsError ? (
                <p className="library-status" role="status">
                  经文条目暂时载入失败，请
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setSignsError(false)}
                  >
                    重新载入
                  </button>
                  。
                </p>
              ) : (
                <>
                  <div
                    className="sign-library sign-library-skeleton"
                    aria-busy="true"
                    aria-hidden="true"
                  >
                    {Array.from({ length: 24 }, (_, index) => (
                      <div
                        className="library-entry library-entry-skeleton"
                        key={index}
                      >
                        <span className="skeleton-block skeleton-num" />
                        <div>
                          <span className="skeleton-block skeleton-title" />
                          <span className="skeleton-block skeleton-sub" />
                          <span className="skeleton-block skeleton-text" />
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="sr-only" role="status">
                    正在载入一百八十九相…
                  </p>
                </>
              )
            ) : (
              <>
                <div className="sign-library">
                  {pageSigns.map((sign) => (
                    <article className="library-entry" key={sign.number}>
                      <span>{String(sign.number).padStart(3, "0")}</span>
                      <div>
                        <strong>{sign.textSimplified}</strong>
                        <small>
                          {sign.period} · {sign.textTraditional}
                        </small>
                        <p className="library-translation">
                          <b>现代译文</b>
                          {sign.modernTranslation}
                        </p>
                      </div>
                      <span className="library-mark" aria-hidden="true">
                        ↗
                      </span>
                    </article>
                  ))}
                </div>
                <div className="library-pager">
                  <span role="status" aria-live="polite">
                    显示 {sortedFilteredSigns.length ? pageNum * 24 + 1 : 0}–
                    {Math.min((pageNum + 1) * 24, sortedFilteredSigns.length)}{" "}
                    条 · 共 {sortedFilteredSigns.length} 条
                  </span>
                  <div>
                    <button
                      type="button"
                      onClick={() => setPageNum((n) => Math.max(0, n - 1))}
                      disabled={pageNum === 0}
                    >
                      ← 上一页
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPageNum((n) =>
                          Math.min(
                            Math.ceil(sortedFilteredSigns.length / 24) - 1,
                            n + 1,
                          ),
                        )
                      }
                      disabled={
                        pageNum >=
                        Math.ceil(sortedFilteredSigns.length / 24) - 1
                      }
                    >
                      下一页 →
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
          <section className="study-section library-section" id="library">
            <SectionTitle
              eyebrow="经文库 · 原文可查"
              title="三书互参，不靠摘句"
              detail="《占察善恶业报经》为原典，《行法》为明代智旭集忏仪，《讲记》为梦参老和尚讲述；三者层级不同，阅读时请分清经文、行法与讲解。"
            />
            <Library />
          </section>
          <section className="study-section sources-section" id="sources">
            <SectionTitle eyebrow="出处与版本" title="每条说明，都能回到出处" />
            <div className="source-list">
              {sources.map((source, index) => (
                <article className="source-row" key={source.href}>
                  <div className="source-index">0{index + 1}</div>
                  <div className="source-content">
                    <span className="eyebrow">{source.kind}</span>
                    <h3>{source.title}</h3>
                    <p>{source.note}</p>
                  </div>
                  <a
                    href={source.href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`打开${source.title}`}
                  >
                    ↗
                  </a>
                </article>
              ))}
            </div>
            <BoundaryNote short="木轮动画、随机结果与词义小注均非原典文字；经文按原典呈现，不构成对个人现实的断言。" />
          </section>
        </main>
      )}

      <footer className="site-footer">
        <div className="footer-left">
          <LotusGlyph className="footer-mark" />
          <span>地藏占察法 · 木轮相法</span>
        </div>
        <span>以经为据 · 依仪轨占察 · 不作人生断言</span>
        <button className="text-link" onClick={() => openStudy()}>
          资料与规则 <span>↗</span>
        </button>
      </footer>
      {page !== "game" && (
        <nav className="mobile-bottom-bar" aria-label="快捷入口">
          <button
            type="button"
            onClick={home}
            aria-current={page === "home" ? "page" : undefined}
          >
            首页
          </button>
          <button
            type="button"
            onClick={() => openStudy()}
            aria-current={
              page === "study" && studyTarget !== "library" ? "page" : undefined
            }
          >
            轮相图鉴
          </button>
          <button
            type="button"
            onClick={() => openStudy("library")}
            aria-current={
              page === "study" && studyTarget === "library" ? "page" : undefined
            }
          >
            经文库
          </button>
          <button type="button" onClick={() => startRun("complete")}>
            开始占察
          </button>
        </nav>
      )}
    </div>
  );
}
