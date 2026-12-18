# 功能与 UI/UX 分阶段审查报告

> 审查日期：2026-12-18　|　审查基准：`design.md`（UI/UX 设计标准与优化审查）
> 审查范围：首页 / 占察流程（6 阶段）/ 规则图鉴与经文库（7 板块）+ 功能正确性
> 审查性质：**只读审查**——不修改任何界面代码，仅核验、评级与建议
> 审查方法：按 `design.md` 附录 B 的 8 个维度分阶段，逐阶段调用对应 skill，以各技能的方法论为审查视角；所有结论附 `文件:行号` 证据

---

## 0. 结论摘要

以 `design.md` 的 13 项问题（P0-1~P2-13）与 5 项优势（A1~A5）为核验清单，逐项读源码验证。总体结论：**design.md 的问题清单基本准确，13 项中有 11 项完全成立、2 项与源码存在出入（P1-5、P2-11），另有若干细节口径需澄清（P0-1 计数、P0-3 目标重叠）。A1~A5 五项优势均真实存在。功能层（数据、规则、起轮、类型检查）基线全部通过。**

三处结构性问题依然成立，优先级不变：

1. **设计 token 与样式脱节**（P0-1）——`styles.css` 唯一 hex 157 个、`var()` 引用 422 次并存，字号 32~38 种，`--text-md/lg/base` 作为字号使用 **0 次**；
2. **善恶配色语义冲突**（P0-2）——"善"在 `.face-chip.good` 是青绿、在 `.colour-key .good` 是朱红，朱红又同时是主 CTA 与"恶"文字色；
3. **导航与状态表达冗余**（P0-3）——桌面 6 个入口、"规则图鉴/占察规则"同落学习页、游戏态沿用浏览态导航。

与 `design.md` 描述**不符**、需据实修正的两处：

- **P1-5**：`src/styles.css:2319-2327` 在 `≤740px` 已有 `game-workspace` 单栏并隐藏 `game-rail`，原"未见单栏规则/侧栏挤压手机"断言**不成立**（仅 741–1100px 保留 140px 侧栏属实）；
- **P2-11**：装饰字符仅 4 处且全在 CSS 伪元素中，TSX 正文 0 处，严重性低于原描述。

**核验统计**：P0 三项全部成立；P1 四项中 P1-4/P1-6/P1-7 成立、P1-5 部分不成立；P2 六项中 P2-8/P2-9/P2-10/P2-12/P2-13 成立、P2-11 部分成立。即 **11 项确认、2 项部分成立（核心断言不成立）、0 项完全证伪**。

---

## 1. 阶段审查（8 维度）

每个维度标注本阶段调用的 skill、核验的问题、源码证据与建议。11 个 skill 全部实际调用，覆盖见 §7。

### 阶段 1 · 视觉层级
**调用技能**：`impeccable`（critique / 认知负荷与启发式评分视角）、`design-taste-frontend`（one-section-per-screen / 焦点与响应式视角）、`prototype`（流程态与布局决策验证视角）

**核验问题**：P0-3（确认，部分细节需修正）、P1-5（**核心断言不成立**）

**证据**
- 顶部导航桌面 6 个入口：`src/App.tsx:791-827`（首页 792、规则图鉴 800、经文库 808、占察规则 818、CTA 824，加品牌按钮 761）。控件数处于认知负荷"边界"（≤5 建议）。
- "规则图鉴"→`openStudy()`（学习页顶部，`App.tsx:803`）；"占察规则"→`openStudy("rules")`（学习页 rules 锚点，`App.tsx:820`；实现见 `542-561`）。二者**同落学习页、锚点不同**，属"入口冗余"而非"完全同目标"，`design.md` 表述略有夸大。
- 游戏态仍渲染浏览态主导航；`play-indicator` 仅 `page==="game"` 时渲染（`App.tsx:809-814`），窄屏隐藏（`styles.css:2142-2144`）；`≤740px` 时 `.main-nav`/`.example-nav` 整体 `display:none`（`styles.css:3370-3373`），移动底栏在游戏页完全不渲染（`App.tsx:2630`）。→ "我在流程中"上下文在窄屏丢失，成立。
- `aria-current`：首页/规则图鉴按钮有（796/804），经文库（808）、占察规则（820）、移动底栏 3/4 项（2639-2647）缺失。
- **P1-5**：`≤1100px` 三栏改两栏 `140px minmax(0,1fr)`（`styles.css:2080-2083`）属实；但 `≤740px` 明确单栏 `.game-workspace{display:flex;flex-direction:column}` 且 `.game-rail{display:none}`（`styles.css:2319-2327`）。→ 手机宽度挤压**不成立**。

**建议**：合并"规则图鉴/占察规则"为单一入口；进入 game 后顶部收敛为"退出占察 + 阶段进度 + 返回首页"；窄屏用紧凑 stepper 替代隐藏的 play-indicator；补齐 `aria-current`。P1-5 从问题清单降级为"741–1100px 侧栏偏宽"的打磨项，而非手机阻断问题。

---

### 阶段 2 · 配色材质
**调用技能**：`impeccable`（colorize/视觉一致性视角）、`design-taste-frontend`（one system / 反紫渐变 / 对比度视角）、`theme-factory`（统一调色板与一处权威视角）、`brand-guidelines`（统一视觉身份、明确强调色角色视角）

**核验问题**：P0-2（确认，实际比描述更混乱）、P0-1 颜色部分（确认）、P2-13（确认）

**证据**
- token 定义：`--red:#8f452b`、`--teal:#2f6b63`、`--ink:#2e2721` 等（`styles-tokens.css:15-36`）。
- "善"双色：`.face-chip.good{color:#376b5d}` 青绿（`styles.css:1150-1153`）vs `.colour-key .good{color:var(--red)}` 朱红（`styles-polish.css:638-643`，后加载覆盖 `styles.css:3172-3176` 的 `#9d3528`）。"恶"亦双色：`.face-chip.bad{#915137}` 赭 vs `.colour-key .bad{var(--ink)}` 墨（`styles-polish.css:644-649`）vs `styles.css:3178-3182` 的 `#31564b` 青绿。
- 朱红 `--red` 同时用于导航当前态/CTA（`styles.css:98-99,125-126,2743`）与"恶"文字（`.candidate-card.bad .candidate-mark` `styles.css:1256-1259`、`.is-bad .wheel-face-label` `styles.css:1109-1110`）。
- P2-13：`color-scheme: light`（`styles-tokens.css:93`），全部 CSS 无 `prefers-color-scheme`。
- 对比度（附录 A）：核验 10 组关键组合落在 4.97–10.68:1，均 ≥4.5:1，数值属实。

**建议**：按 `design.md:67-74` 分离 `--color-action`（朱红，仅交互）/`--color-good`（青）/`--color-bad`（赭）/ `--color-specimen-*`（实物还原色，限图鉴并标注）；站内"善"仅一色、"恶"仅一色。图鉴"善红恶黑"保留但加"实物款配色，非界面状态色"标签。夜读模式作为 P2 评估项。

---

### 阶段 3 · 排版间距
**调用技能**：`impeccable`（typeset/layout 视角）、`design-taste-frontend`（one heading scale / 16px 列表文字视角）、`human-writing`（文案 AI 腔视角）

**核验问题**：P1-4（确认）、P0-1 字号/间距部分（确认）

**证据**
- 字号阶梯仅 8 档（`styles-tokens.css:48-56`），但实测直接 px 值 **32 种**（计入 `!important`/`em`/`clamp` 约 38 种），碎值 12.5/13.5/14.5/15.5/17/19/21…/110/160px 均命中。
- `font-size:12px` 出现 **166 次**、`13px` **51 次**（`styles.css` 为主，polish 次之）；`var(--text-md)`/`--text-lg`/`--text-base` 作为字号使用 **0 次**。
- 正文实例：`.home-note p` 13px（`styles.css:526`）、`.soft-notice p` 13px（`883`）、`.candidate-card p/strong/small` 12px（`1264-1273`）、`.full-disclaimer p` 13px（`1594-1598`）。
- 例外：经文库 `.library-text`（`styles-polish.css:513-542`）用 inline `rem` 字号（`Library.tsx:82,310`），默认 16px 但**未写入 localStorage**。
- 间距：token 为 4px 基准（`styles-tokens.css:66-76`），响应式断点混用 1100/820/760/740/640/600/390（与设计标准 §2.4 建议的 5 档不符）。

**建议**：正文 12/13px→15px、判读与白话→16px、辅助≥13px；收敛字号到 ≤12 种；经文库字号写 localStorage 持久化；统一断点为一套变量。文案经 `human-writing` 视角检查：边界声明与判读文案为事实性表述，无明显 AI 套话（详见阶段 7）。

---

### 阶段 4 · 动效交互
**调用技能**：`design-taste-frontend`（motion layer / scroll-reveal 禁令 / loop-pause 视角）、`impeccable`（animate/audit 视角）、`modern-web-guidance`（检索 `motion`/`accessibility`/`skeleton` 指南，Baseline 与 reduced-motion 最佳实践）

> `modern-web-guidance` 检索到并引用指南：`motion`（偏好减弱动效时用 `no-preference` 选择加入、避免双源）、`accessibility`（循环媒体与状态播报）、`skeleton`（`aria-busy` + 预留空间降 CLS）。

**核验问题**：P1-6（确认）、P2-10（确认）、交互反馈（部分）

**证据**
- 动效双源：`@keyframes roll-toss` 定义于 `styles.css:946-962`（`.is-rolling .wood-wheel`），inline `animationDelay`（`App.tsx:1419` `${index*28}ms`、`Library.tsx:171` `*55ms`、`274` `*35ms`），而 `styles-motion.css:196-198` 又定义 `.result-tile{m-rise}` 并在 `main.tsx:7` 最后加载覆盖前层。
- P2-10：Hero 视频 `autoPlay muted loop playsInline`（`App.tsx:839-851`）；`.hero-video-toggle` 有完整样式（`styles-motion.css:75-98,178,253,284`）但**全部 TSX 零渲染**，无 `videoRef`/`.pause()`，减弱动效下还 `display:none`（`284`）→ 既是无暂停控制的 WCAG 2.2.2 问题，也是死代码。
- 正向：Three.js 懒加载 + 错误边界 + 2D 回退、reduced-motion 三处统一降级（`styles.css:2750,3492`、`styles-polish.css:631`、`styles-motion.css:261-288`）真实存在。

**建议**：删除 `styles.css` 的 `roll-toss` 与 inline `animationDelay`，动效归一到 `styles-motion.css` 单一来源，错峰仅引用 `--motion-stagger`；实现 `.hero-video-toggle` 按钮并接 `pause()/play()`（或删除死代码）；按现代指南把入场动画用 `no-preference` 选择加入。

---

### 阶段 5 · 组件一致
**调用技能**：`impeccable`（extract / 组件与 token 一致性视角）、`design-taste-frontend`（one button/card/radius、≤2 层嵌套、tap-size 视角）、`web-artifacts-builder`（React 多组件架构、反 AI slop 视角）

**核验问题**：P0-1 整体（确认）、P2-9（确认）、P2-12（确认）

**证据**
- P0-1：唯一 hex 157（`styles.css`，按 `grep -oE '#[0-9a-fA-F]{3,8}' | sort -u | wc -l` 口径；出现总次数 189）、`var()` 引用 422 次；token 与硬编码并存，主题化不可行。
- P2-9：`.text-link{padding:2px 0;font-size:12px}`（`styles.css:237-243`）命中区约 16px；`.filter-chips button{font-size:12px;padding:7px 9px}`（`1924-1929`）约 28px；全 CSS 唯一 `min-height:44px` 仅在 `.mobile-bottom-bar button`（`2733`）。
- P2-12：加载态仅文字"正在载入经文条目…/一百八十九相…"（`App.tsx:1946,1962,2434,2515`），无 skeleton 类、容器无 `min-height`（`.sign-library` `styles.css:1935-1939`、`.sign-card` `1458-1462`）→ 存在 CLS。
- 组件复用正向：`ResultReading`/`QuestionPicker`/`Library` 为可复用组件，`AsyncWheelTray` 用 `React.lazy`+错误边界（`AsyncWheelTray.tsx:4,21-46`）；未见过度嵌套或 AI slop（居中滥用/紫渐变）。

**建议**：分批替换 hex 与碎字号，`styles.css` 硬编码颜色降至 <20；移动断点下用伪元素把 `.text-link`/`.filter-chips button`/`.study-toc a` 命中区扩到 44px（不改视觉）；按 `modern-web-guidance` skeleton 指南为 `sign-library`/`sign-card` 设 `aria-busy` + 预留高度。

---

### 阶段 6 · 信息密度
**调用技能**：`impeccable`（clarify/信息分层视角）、`design-taste-frontend`（copy / no fact twice 视角）、`documd-visuals`（文本图解呈现结论）

**核验问题**：P2-8（确认）、内容分层（正向）

**证据——边界声明分布（documd-visuals 文本图解）**

```
边界声明出现位置（≥5 处，近乎同义）
App.tsx:1030   首页 note            "程序随机起轮…不替代医疗、法律、财务等专业判断"
App.tsx:2056   判读页 full-disclaimer "线上程序随机起轮…不保证未来应验…"
App.tsx:2386   合数查询              "此处只查经文编号，不替代占察，也不解释个人处境"
App.tsx:2613   study footer         "…不构成对个人现实的断言…"
ResultReading.tsx:50 判读组件        "…不替代实体木轮、专业判断或正规修持指导…"
README.md:69-71,81  文档            同义边界表述
```

- 内容分层正向：经文原文（`public/texts/*.md`）、后代仪轨、现代白话分别标注（如 `App.tsx:1391` 区分"经文记载"与"线上占察"，`gameContent.ts`、问类别 `questionCategories.ts` 标注"现代整理非经文原分类"）；起轮前锁定所观类别，杜绝看结果倒推。

**建议**：抽 `BoundaryNote` 组件，一处权威全文 + 各处短引用 + 可展开；坚持"一个事实只说一次"（no fact twice）。

---

### 阶段 7 · 去 AI 痕迹
**调用技能**：`design-taste-frontend`（copy-lint / 反 slop 视角）、`human-writing`（活人感写作、禁翻案腔/三项排比/破折号视角）、`ai-detector`（AI 痕迹检测维度）、`canvas-design`（统一美学运动、克制装饰、精工视角）

**核验问题**：P2-11（**部分成立**）、文案 AI 痕迹（低）、典籍感一致性（正向）

**证据**
- P2-11：装饰字符 `✦`（`styles.css:419,755`）、`✧`（`809`）、`✳`（`1696`）共 4 处，**全在 CSS 伪元素**，TSX 正文 0 处（grep 无命中）。跨平台字形差异风险仍在，但严重性低于 `design.md`"散落多处"的描述。
- AI 痕迹：`human-writing` 禁令逐项检查——未见翻案腔（"不是…而是…"类）、三项以上同构排比、破折号滥用；"首先/其次/最后"命中处（`App.tsx:2299` 礼忏次第、`questionCategories.ts:63` 行动建议）为真实程序顺序，非洞察路标。文案为事实性、分层标注，**AI 痕迹低**。
- 典籍感：`canvas-design` 视角下，视觉语言（宣纸/墨/朱红/楷体标题/系统字体栈/克制动效）形成统一"可操作线装典籍"身份，装饰克制；Landing 页有真实主视觉（`hero-wheels.webp` + 实物照片 + 循环视频），非模板化。

**建议**：装饰字符改内联 SVG 纳入统一图标组件（低优先级）；保持现有克制的文案与视觉身份，勿引入 AI 套话或过噪装饰。

---

### 阶段 8 · 质量把关与功能审查
**调用技能**：`design-taste-frontend`（系统化 finish gate 视角）、`impeccable`（critique 启发式评分 + audit 视角）、`prototype`（logic 分支：状态模型/路由合理性视角）

**核验问题**：P1-7（确认）、A1~A5（全部成立）、功能正确性（通过）

**证据——路由与状态模型（prototype / logic 视角）**
- `page/mode/stage` 全在 React state（`App.tsx:239-246`），hash 仅服务 study 板块定位（`353-377,545`），全文件**无 `popstate` 监听、无 `bookId/chapterIndex` 路由映射**→ 刷新丢状态、前进后退无效、经文条目无法深链，P1-7 成立。

**证据——A1~A5 优势复核（全部成立）**
- A1 可访问性：skip-link（`App.tsx:749-753`）、aria-live（755-759 等多处）、aria-current（796/804/1066/1135/2635）、aria-pressed（`2491`、`QuestionPicker.tsx:23`）、完整 tablist 键盘模式（`Library.tsx:133-172`，←→/Home/End + roving tabindex）、focus-visible、main 焦点管理（`App.tsx:311`）、reduced-motion 全覆盖。
- A2 对比度：附录 A 10 组 4.97–10.68:1 属实。
- A3 内容分层与伦理：见阶段 6，成立。
- A4 离线弱网：系统字体栈无外链、Three.js 懒加载 + 错误边界 + 2D 回退（`ThreeWheelTray.tsx:1252-1270`、`AsyncWheelTray.tsx`）、189 数据按需载入（`signsLoader.ts:21-22`）。
- A5 动效克制集中：只动 transform/opacity、错峰 token 化、reduced-motion 静止且内容可见（`styles-motion.css:261-288`）。

**证据——功能正确性（只读命令）**
- TypeScript 类型检查：`node node_modules/typescript/bin/tsc --noEmit` **通过（exit 0）**。
- 数据/规则校验：`node scripts/verify-data.mjs` **通过（411885 项断言）**；189 条（现世 160/过去世 11/未来世 18）、译文 189 条、三掷合数 94.59% 与页面"约 94.6%"一致。
- 起轮逻辑：无偏抽样 `drawUniformIndex` 用 `crypto.getRandomValues` + 拒绝采样（`wheelData.ts:60-71`），四轮面各 1/4（`74-77`）、强弱/三掷规则（`79-89`）与文档相符。
- 历史遗留"可反复挑结果"：《AUDIT-2026-12-17.md》曾列为高风险，`design.md` 未纳入本次 13 项；本次源码起轮为每次随机、无撤销，属产品伦理提示范畴，**建议列入后续评估**（非本次 13 项）。

> 环境说明：本环境 `pnpm` 未在 PATH、项目非 git 仓库，故未用 `pnpm check`/`git status`；改用等价的 `node` 直调 `tsc`/`verify-data.mjs`，结论一致。

---

## 2. 13 项问题核验总表

| 编号 | design.md 原述 | 核验结论 | 证据 |
|---|---|---|---|
| P0-1 | token 脱节、157 hex、36 字号 | **确认**（157 唯一值口径；出现 189 次；字号 32~38 种） | `styles.css` 全文、`styles-tokens.css:48-56`、`App.tsx` 等 |
| P0-2 | 善恶配色语义冲突 | **确认**（比描述更混乱：善有青绿/朱红，恶有赭/墨/青绿） | `styles.css:1150-1157,1256-1259`、`styles-polish.css:638-649` |
| P0-3 | 导航冗余、流程态不清 | **确认**（入口同落学习页但锚点不同；窄屏流程态丢失） | `App.tsx:791-827,809-814,2630`、`styles.css:2142-2144,3370-3373` |
| P1-4 | 正文偏小、层级扁平 | **确认**（12px×166、13px×51；text token 作字号 0 次） | `styles.css:526,883,1264-1273,1594-1598` |
| P1-5 | ≤740px 未见单栏规则 | **部分不成立**（`≤740px` 已有单栏并隐藏 game-rail） | `styles.css:2080-2083,2319-2327` |
| P1-6 | 动效定义双源 | **确认** | `styles.css:946-962`、`App.tsx:1419`、`Library.tsx:171,274`、`styles-motion.css:196-198` |
| P1-7 | 无真实路由 | **确认**（无 popstate、无 bookId/chapterIndex 映射） | `App.tsx:239-246,353-377` |
| P2-8 | 边界声明重复 | **确认**（≥5 处） | `App.tsx:1030,2056,2386,2613`、`ResultReading.tsx:50`、`README.md` |
| P2-9 | 触控目标低于建议 | **确认** | `styles.css:237-243,1924-1929,2733` |
| P2-10 | 循环视频无暂停 | **确认**（样式存在、TSX 零渲染、无 pause 控制） | `App.tsx:839-851`、`styles-motion.css:75-98,284` |
| P2-11 | 装饰字符散落 | **部分成立**（仅 4 处、全在 CSS 伪元素、TSX 0 处） | `styles.css:419,755,809,1696` |
| P2-12 | 加载态无骨架、CLS | **确认** | `App.tsx:1946,1962,2434,2515`、`styles.css:1935-1939` |
| P2-13 | 无深色模式 | **确认** | `styles-tokens.css:93`、全 CSS 无 `prefers-color-scheme` |

**统计**：确认 11 项 / 部分成立 2 项（P1-5、P2-11）/ 完全证伪 0 项。

---

## 3. A1~A5 优势复核

| 优势 | 结论 | 关键证据 |
|---|---|---|
| A1 可访问性基础完整 | **成立** | `App.tsx:749-759,796,804,1066,1135,2491,2635`、`Library.tsx:133-172`、`QuestionPicker.tsx:23` |
| A2 核心文本对比度达 AA | **成立** | 附录 A 10 组 4.97–10.68:1 |
| A3 内容分层与伦理声明严谨 | **成立** | `App.tsx:1391,2386`、`gameContent.ts`、`questionCategories.ts` |
| A4 离线与弱网友好 | **成立** | 系统字体栈、`AsyncWheelTray.tsx:4,21-46`、`ThreeWheelTray.tsx:1252-1270`、`signsLoader.ts:21-22` |
| A5 动效克制且集中管理 | **成立**（注：与 P1-6"双源"并存，指已声明动效本身克制且 reduced-motion 完备） | `styles-motion.css:261-288`、`styles.css:2750,3492` |

---

## 4. 功能审查结果

| 检查项 | 方法 | 结果 |
|---|---|---|
| TypeScript 类型 | `node .../tsc --noEmit` | 通过（exit 0） |
| 数据与规则断言 | `node scripts/verify-data.mjs` | 通过（411885 项；189 条 + 189 译文；合数 94.59%） |
| 起轮随机性 | 静态审查 `wheelData.ts` | 无偏抽样（crypto + 拒绝采样），与文档一致 |
| 路由/刷新/后退 | 静态审查 `App.tsx` | 缺失（P1-7） |
| 经文库深链 | 静态审查 `Library.tsx` + hash | 缺失（仅 study 板块 hash） |
| 视频暂停控制 | 静态审查 | 缺失（P2-10） |
| 可反复挑结果 | 对照既往审计 + 起轮逻辑 | 属产品伦理提示，建议后续评估（非本次 13 项） |

---

## 5. 优先级路线图建议（沿用 design.md §5，按核验结果微调）

| 阶段 | 内容 | 核验后的调整 |
|---|---|---|
| 1. 地基 | P0-1 token 收敛（纯样式） | 保持；先做无功能改动的格式化提交，hex 157→<20、字号 ≤12 种 |
| 2. 一致性 | P0-2 配色语义 + P1-4 字号 | 保持；注意"善/恶"各有 2–3 种现有色，需全量替换不止两处 |
| 3. 结构 | P0-3 导航 + P1-5 窄屏 | **P1-5 降级**：手机已单栏，仅优化 741–1100px 侧栏宽度；重点放在导航收敛 |
| 4. 工程 | P1-6 动效归一 + P1-7 路由 | 保持；P2-10 视频按钮并入此阶段 |
| 5. 打磨 | P2-8~P2-13 + axe/Lighthouse | **P2-11 降级**为低优先；新增"可反复挑结果"产品伦理评估 |

建议每阶段独立提交，避免与功能改动混在一起。

---

## 6. 审查边界与说明

- 本报告为**只读审查**，未修改任何界面/数据/样式代码，未修改 `design.md`。
- 全部结论均基于源码静态核验与只读命令；视觉呈现结论（焦点、典籍感、层级）结合既有截图证据（`docs/audit-2026-12-17-2/`、`docs/phase5-2026-12-18/`）与设计技能的方法论，未做浏览器交互实测。
- `design.md` 的两处不实断言（P1-5、P2-11）已据源码修正；计数口径（P0-1）已澄清。建议后续更新 `design.md` 时同步修正。

---

## 7. 技能调用追溯（附录 B 全部 11 个）

| 技能 | 调用阶段 | 审查视角 |
|---|---|---|
| `impeccable` | 1/2/3/4/5/6/8 | critique 启发式评分、认知负荷、colorize/typeset/layout/audit |
| `design-taste-frontend` | 1/2/3/4/5/6/7/8 | one-system、one-section、motion、copy-lint、tap-size、reduced-motion |
| `prototype` | 1/8 | 流程态/布局决策验证 + 状态模型/路由逻辑审查 |
| `theme-factory` | 2 | 统一调色板、一处权威、对比度 |
| `brand-guidelines` | 2 | 统一视觉身份、强调色角色 |
| `human-writing` | 3/7 | 活人感写作、禁翻案腔/三项排比/破折号 |
| `modern-web-guidance` | 4 | 检索 motion/accessibility/skeleton 指南，Baseline 与 reduced-motion 最佳实践 |
| `web-artifacts-builder` | 5 | React 组件架构、反 AI slop |
| `documd-visuals` | 6 | 边界声明分布文本图解 |
| `ai-detector` | 7 | 文案 AI 痕迹检测维度 |
| `canvas-design` | 7 | 统一美学运动、克制装饰、精工视角 |

**11/11 全部调用。**
