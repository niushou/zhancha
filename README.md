# 地藏占察法 · 木轮相法

![项目首页](docs/homepage.jpg)

一个以《占察善恶业报经》为依据的线上木轮占察网页。暂时没有实体占察木轮时，可用网页起轮、记录轮相并对照经文；页面尽量把经文、后代仪轨说明和现代白话分开呈现。

## 功能

- 按经文介绍十九枚木轮、三组轮相与占察流程。
- 提供礼敬、发愿、供养、称名和乞请等前行文本，并标注经文内容与后代仪轨范文的来源差别。
- 支持十轮、三轮及六枚轮连续三掷，展示实际显出的轮面、每掷合数和第三轮总数。
- 按 1–189 总数对照《占察善恶业报经》轮相条目，提供现代白话说明和计算明细。
- 提供规则图鉴、术语、经文来源及占察忏法资料导读。
- 起轮前先选所观类别（不输入具体问题），结果页做相应性检查，并给出原文、白话、理解与下一步四段判读，可导出占察札记。
- 经文库站内阅读《占察善恶业报经》《占察善恶业报经行法》《占察善恶业报经讲记》，可按章阅读与全文搜索。
- 首页为按实物校形的净布十九枚木轮示意影像与无声循环视频背景，减弱动效偏好下只显示静帧。三维木轮依法定形、依弘一法师制轮与梦参讲记定色：浅色香木、短粗收尖、十善红字十恶黑字、第二组红画与黑刻。经文未定涂色。
- 支持键盘操作、跳至主内容链接与屏幕阅读器状态播报；三维不可用、WebGL 关闭或上下文丢失时自动回退为二维木轮显示。
- 桌面和移动布局、减弱动效偏好支持；不需要账户或服务器。

## 本机运行

需要 Node.js 和 pnpm。

```bash
pnpm install
pnpm dev
```

开发服务器启动后，按终端提示打开本机地址。

```bash
pnpm check
pnpm verify
pnpm build
```

## 项目结构

```text
src/App.tsx                          页面、导航和占察流程状态
src/main.tsx                         入口，按顺序引入四份样式
src/components/ThreeWheelTray.tsx    三维木轮与轮面动画
src/components/AsyncWheelTray.tsx    三维组件延迟加载、错误边界与回退
src/components/wheelMotion.ts        起轮时长与缓动参数
src/components/IllustratedControls.tsx  标题与印章等插画控件
src/components/Library.tsx           经文库阅读器
src/components/QuestionPicker.tsx    先定所观之事
src/components/ResultReading.tsx     结果四段判读与札记导出
src/data/wheelData.ts                轮相、映射与起轮逻辑
src/data/189WheelSigns.json          一百八十九条轮相数据
src/data/wheelSignTranslations.ts    轮相现代白话说明
src/data/signsLoader.ts              轮相数据按需加载与缓存
src/data/gameContent.ts              前行文本与流程说明
src/data/sources.ts                  资料来源
src/data/questionCategories.ts       所观类别与相应性提示（现代整理）
src/styles-tokens.css                颜色、字号、间距与焦点环 tokens
src/styles.css                       基础布局与组件样式
src/styles-polish.css                视觉精修与小字对比度
src/styles-motion.css                入场、起轮与减弱动效规则
public/texts/                        经文、行法、讲记原文
public/images/hero-wheels.webp       首页示意影像
public/video/hero-loop.mp4           首页无声循环视频
scripts/extract_189.py               轮相数据提取与维护脚本
scripts/verify-data.mjs              轮相数据与规则断言脚本
docs/AUDIT-2026-12-17.md             审计与精致化记录
docs/homepage.jpg                    README 首页截图
```

## 经典与使用边界

网页依据经文和所列资料呈现线上起轮。程序生成的轮相是线上随机结果，不能伪称实体木轮，也不宣称能够断定个人命运或保证应验。经文原文、现代白话和线上程序结果在页面中分层显示；白话用于帮助阅读，不是经文原句。

网页不会要求输入姓名或所问之事，也没有账户或应用后端。请勿将轮相用于医疗、法律、财务等现实专业决策。严肃修持请依原典并参考正规的佛教机构或法师指导；占察忏法属于另行说明的修持法门，不应和单次线上起轮流程混为一谈。

## 许可与引用

本项目代码、样式与页面设计采用 [MIT 许可](LICENSE)。

- 如引用、复制或再分发本项目的代码或页面实现，请保留 `LICENSE` 文件及版权声明，并注明原项目地址：<https://github.com/niushou/zhancha>（作者：niushou）。
- `public/texts/` 中的经典原文、行法与讲记整理文本，著作权归原出处与权利人所有，不属于本项目 MIT 许可的授权范围；引用时请沿用站内所列出处并自行核对授权。
- 欢迎基于本项目学习与改进；再分发时请保留「线上程序起轮、非实体掷轮」及使用边界说明，不要将其改称实体木轮占察。

## 技术栈

React、TypeScript、Vite、Three.js。
