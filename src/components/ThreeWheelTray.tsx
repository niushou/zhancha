import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ROLL_DURATION_MS } from './wheelMotion';

export type WheelKind = 'first' | 'second' | 'third';
export type FaceMark = 'blank' | 'text' | 'digit' | 'long' | 'short' | 'deep' | 'shallow';
export type FaceTone = 'good' | 'bad' | 'neutral';

const RESULT_FACE_UP_ROTATIONS = [-Math.PI / 2, Math.PI / 2, 0, Math.PI] as const;

export interface WheelFaceSpec {
  label: string;
  mark: FaceMark;
  tone?: FaceTone;
}

export interface WheelSpec {
  id: string;
  kind: WheelKind;
  /** 四个纵向轮面：正面、背面、上侧面、下侧面。尖端不是额外轮面。 */
  faces: [WheelFaceSpec, WheelFaceSpec, WheelFaceSpec, WheelFaceSpec];
  /** 最后显示哪一面；为空时用略有差异的静止角度展示。 */
  resultFace?: 0 | 1 | 2 | 3;
}

interface Props {
  wheels: WheelSpec[];
  rolling?: boolean;
  rollingIds?: string[];
  label: string;
  className?: string;
}

type Corner = [number, number, number];

// ---------------------------------------------------------------------------
// 形制：依经“如小指许……正中四面方平，自余向两头斜渐去之”，并取“小指一个关节”
// 的短粗比例——全长约为面宽的 1.5 倍，中段方平约占全长 58%，两端短锥斜收。
// ---------------------------------------------------------------------------
const WHEEL_TOTAL_LENGTH = 1.58;
const WHEEL_HALF_CENTER = 0.43;
const WHEEL_HALF_SIDE = 0.5;
const WHEEL_END_X = WHEEL_TOTAL_LENGTH / 2;
const WHEEL_CENTER_LENGTH = WHEEL_HALF_CENTER * 2;
const BASE_Y = WHEEL_HALF_SIDE;
const STRIDE_X = 1.8;
const STRIDE_Z = 1.62;
const CAMERA_FOV = (28 * Math.PI) / 180;
const CAMERA_ELEVATION = (58 * Math.PI) / 180;
// 落定后抬到近俯视：只让朝上的轮面成为判读对象，避免侧面字迹混入结果。
const RESULT_ELEVATION = (89.4 * Math.PI) / 180;

// 贴图：每面按约 320 px/世界单位绘制，四条边留 8px 木色护边防止 mipmap 串色。
const FACE_PX_PER_UNIT = 320;
const FACE_PX_W = Math.round(WHEEL_CENTER_LENGTH * FACE_PX_PER_UNIT);
const FACE_PX_H = Math.round(WHEEL_HALF_SIDE * 2 * FACE_PX_PER_UNIT);
const CELL_GUTTER = 8;
const CELL_W = FACE_PX_W + CELL_GUTTER * 2;
const CELL_H = FACE_PX_H + CELL_GUTTER * 2;
const KAI_FONT = '"KaiTi", "STKaiti", "Kaiti SC", "BiauKai", "AR PL UKai CN", "Noto Serif CJK SC", "Songti SC", "STSong", "SimSun", "宋体", serif';
const RED_INK = '#962116';
const BLACK_INK = '#221812';
const MARK_LABELS = { long: '长画', short: '短画', deep: '粗深刻', shallow: '细浅刻' } as const;

/** 读屏与二维回退用的轮面说明：第二组补上画/刻名称，避免只读“身”而分不清四面。 */
function describeFace(wheel: WheelSpec, face: WheelFaceSpec): string {
  if (wheel.kind === 'second' && face.mark in MARK_LABELS) {
    return `${face.label}·${MARK_LABELS[face.mark as keyof typeof MARK_LABELS]}`;
  }
  return face.label || '空白';
}

// ---------------------------------------------------------------------------
// 小型确定性随机：同一枚轮、同一面每次绘制一致；不同轮、不同面各有细微差别。
// ---------------------------------------------------------------------------
function hashString(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建木轮纹理');
  return [canvas, ctx];
}

// ---------------------------------------------------------------------------
// 轮面绘制：浅色香木底 + 木纹/棕眼 + 棱边磨损 + 楷体刻绘字与第二组画/刻。
// 经未定色；从弘一法师提倡、梦参讲记所述其轮款：浅色香木、善红恶黑。
// ---------------------------------------------------------------------------
function paintWoodBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  innerX: number,
  innerY: number,
  innerW: number,
  innerH: number,
  rand: () => number,
) {
  // 香木底色：温暖浅木色，中段略亮，四周略沉。
  const base = ctx.createLinearGradient(0, y, 0, y + height);
  base.addColorStop(0, '#b68952');
  base.addColorStop(0.42, '#c59a62');
  base.addColorStop(0.78, '#af8350');
  base.addColorStop(1, '#9a6f3f');
  ctx.fillStyle = base;
  ctx.fillRect(x, y, width, height);

  // 两三条较宽的木理深浅带，避免整面过于均匀。
  for (let i = 0; i < 3; i += 1) {
    const bandY = y + height * (0.18 + rand() * 0.64);
    const bandH = 8 + rand() * 16;
    const g = ctx.createLinearGradient(0, bandY - bandH, 0, bandY + bandH);
    g.addColorStop(0, 'rgba(96, 58, 24, 0)');
    g.addColorStop(0.5, `rgba(96, 58, 24, ${0.1 + rand() * 0.08})`);
    g.addColorStop(1, 'rgba(96, 58, 24, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, bandY - bandH, width, bandH * 2);
  }

  // 宽幅深浅木色带（沿轮长方向）。
  for (let i = 0; i < 7; i += 1) {
    const bandY = y + rand() * height;
    const bandH = 10 + rand() * 26;
    const tone = rand() < 0.5 ? '110,72,36' : '255,236,200';
    const alpha = 0.03 + rand() * 0.05;
    const band = ctx.createLinearGradient(0, bandY - bandH, 0, bandY + bandH);
    band.addColorStop(0, `rgba(${tone},0)`);
    band.addColorStop(0.5, `rgba(${tone},${alpha})`);
    band.addColorStop(1, `rgba(${tone},0)`);
    ctx.fillStyle = band;
    ctx.fillRect(x, bandY - bandH, width, bandH * 2);
  }

  // 顺纹木理：沿长轴起伏的细线。
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i += 1) {
    const y0 = y + rand() * height;
    const amp = 1 + rand() * 3.4;
    const freq = ((0.6 + rand() * 1.4) * Math.PI * 2) / width;
    const phase = rand() * Math.PI * 2;
    ctx.beginPath();
    for (let px = 0; px <= width; px += 14) {
      const py = y0 + Math.sin(px * freq + phase) * amp + Math.sin(px * freq * 2.7 + phase) * 0.8;
      if (px === 0) ctx.moveTo(x + px, py);
      else ctx.lineTo(x + px, py);
    }
    const dark = rand() < 0.6;
    ctx.strokeStyle = dark
      ? `rgba(92,56,24,${0.11 + rand() * 0.17})`
      : `rgba(255,238,204,${0.08 + rand() * 0.11})`;
    ctx.lineWidth = 0.7 + rand() * 1.7;
    ctx.stroke();
  }

  // 棕眼与细孔：短促、稀疏，避免“vector 木纹”观感。
  for (let i = 0; i < 260; i += 1) {
    const px = x + rand() * width;
    const py = y + rand() * height;
    const len = 2 + rand() * 8;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + len, py + (rand() - 0.5) * 1.4);
    ctx.strokeStyle = `rgba(84,50,22,${0.09 + rand() * 0.17})`;
    ctx.lineWidth = 0.6 + rand() * 1;
    ctx.stroke();
  }

  // 棱边磨损：内框四周略暗，贴边有细小磨白缺口（像经年手持的棱角）。
  const edge = 15;
  const top = ctx.createLinearGradient(0, innerY, 0, innerY + edge);
  top.addColorStop(0, 'rgba(62,38,18,0.4)');
  top.addColorStop(1, 'rgba(62,38,18,0)');
  ctx.fillStyle = top;
  ctx.fillRect(innerX, innerY, innerW, edge);
  const bottom = ctx.createLinearGradient(0, innerY + innerH, 0, innerY + innerH - edge);
  bottom.addColorStop(0, 'rgba(60,36,16,0.42)');
  bottom.addColorStop(1, 'rgba(60,36,16,0)');
  ctx.fillStyle = bottom;
  ctx.fillRect(innerX, innerY + innerH - edge, innerW, edge);
  const left = ctx.createLinearGradient(innerX, 0, innerX + edge, 0);
  left.addColorStop(0, 'rgba(62,38,18,0.36)');
  left.addColorStop(1, 'rgba(62,38,18,0)');
  ctx.fillStyle = left;
  ctx.fillRect(innerX, innerY, edge, innerH);
  const right = ctx.createLinearGradient(innerX + innerW, 0, innerX + innerW - edge, 0);
  right.addColorStop(0, 'rgba(62,38,18,0.38)');
  right.addColorStop(1, 'rgba(62,38,18,0)');
  ctx.fillStyle = right;
  ctx.fillRect(innerX + innerW - edge, innerY, edge, innerH);
  for (let i = 0; i < 26; i += 1) {
    const onVertical = rand() < 0.5;
    const px = onVertical
      ? innerX + (rand() < 0.5 ? rand() * 5 : innerW - rand() * 5)
      : innerX + rand() * innerW;
    const py = onVertical
      ? innerY + rand() * innerH
      : innerY + (rand() < 0.5 ? rand() * 5 : innerH - rand() * 5);
    ctx.fillStyle = `rgba(255,244,220,${0.16 + rand() * 0.2})`;
    ctx.beginPath();
    ctx.ellipse(px, py, 2 + rand() * 5, 0.8 + rand() * 1.6, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
}

interface KaiTextOptions {
  spacing?: number;
  fitWidth?: number;
  jitter?: number;
}

function drawKaiText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  fontSize: number,
  color: string,
  rand: () => number,
  options: KaiTextOptions = {},
) {
  const chars = [...text];
  const fitWidth = options.fitWidth ?? FACE_PX_W - 18;
  const jitter = options.jitter ?? 1;
  const baseSpacing = options.spacing ?? fontSize * 0.05;
  let size = fontSize;
  let spacing = baseSpacing;
  const measure = (fontSizeNow: number) => {
    ctx.font = `700 ${fontSizeNow}px ${KAI_FONT}`;
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const total = widths.reduce((sum, item) => sum + item, 0) + spacing * Math.max(0, chars.length - 1);
    return { widths, total };
  };
  let measured = measure(size);
  if (measured.total > fitWidth) {
    const ratio = fitWidth / measured.total;
    size *= ratio;
    spacing *= ratio;
    measured = measure(size);
  }
  let penX = cx - measured.total / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  chars.forEach((char, index) => {
    const charWidth = measured.widths[index];
    const jx = (rand() - 0.5) * size * 0.02 * jitter;
    const jy = (rand() - 0.5) * size * 0.035 * jitter;
    const rotation = (rand() - 0.5) * 0.04 * jitter;
    ctx.save();
    ctx.translate(penX + charWidth / 2 + jx, cy + jy);
    ctx.rotate(rotation);
    // 刻绘凹槽：右下受光提亮，左上压暗，再填墨色。
    ctx.fillStyle = 'rgba(255, 242, 214, 0.46)';
    ctx.fillText(char, 1.8, 2.2);
    ctx.fillStyle = 'rgba(46, 26, 12, 0.30)';
    ctx.fillText(char, -1.1, -1.3);
    ctx.fillStyle = color;
    ctx.fillText(char, 0, 0);
    ctx.lineWidth = Math.max(1.2, size * 0.016);
    ctx.strokeStyle = color;
    ctx.strokeText(char, 0, 0);
    ctx.restore();
    penX += charWidth + spacing;
  });
}

function drawPaintStroke(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  thickness: number,
) {
  // 善业画饰：朱红画线，圆润笔端，带一线光泽；与恶业“刻”的方直凹槽不同。
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.strokeStyle = 'rgba(255, 228, 198, 0.34)';
  ctx.lineWidth = thickness * 0.36;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x0, y + thickness * 0.08);
  ctx.lineTo(x1, y + thickness * 0.08);
  ctx.strokeStyle = 'rgba(96, 22, 12, 0.28)';
  ctx.lineWidth = thickness;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.strokeStyle = RED_INK;
  ctx.lineWidth = thickness * 0.9;
  ctx.stroke();
  ctx.restore();
}

function drawCarvedGroove(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  thickness: number,
  depth: 'deep' | 'shallow',
) {
  // 恶业损刻：方直凹槽。粗深者宽而深，细浅者窄而浅；下沿受光，槽心沉暗。
  const spread = depth === 'deep' ? thickness * 0.36 : thickness * 0.24;
  ctx.save();
  ctx.fillStyle = depth === 'deep' ? 'rgba(46, 28, 13, 0.42)' : 'rgba(52, 34, 18, 0.22)';
  ctx.fillRect(x0 - 4, y - thickness / 2 - spread, x1 - x0 + 8, thickness + spread * 2);
  ctx.fillStyle = BLACK_INK;
  ctx.fillRect(x0, y - thickness / 2, x1 - x0, thickness);
  ctx.fillStyle = depth === 'deep' ? 'rgba(12, 8, 5, 0.55)' : 'rgba(18, 12, 8, 0.34)';
  ctx.fillRect(x0, y - thickness / 2, x1 - x0, thickness * 0.36);
  ctx.fillStyle = depth === 'deep' ? 'rgba(255, 240, 210, 0.56)' : 'rgba(255, 240, 210, 0.38)';
  ctx.fillRect(x0, y + thickness / 2 - 2, x1 - x0, depth === 'deep' ? 3 : 1.6);
  ctx.restore();
}

// 中段四面方平；两端各以完整方形截面收成四面锥，四条棱线从方角直收至尖端。
const QUAD_CORNERS: Array<{ faceIndex: 0 | 1 | 2 | 3; corners: Corner[] }> = [
  { faceIndex: 0, corners: [[-WHEEL_HALF_CENTER, -WHEEL_HALF_SIDE, WHEEL_HALF_SIDE], [WHEEL_HALF_CENTER, -WHEEL_HALF_SIDE, WHEEL_HALF_SIDE], [WHEEL_HALF_CENTER, WHEEL_HALF_SIDE, WHEEL_HALF_SIDE], [-WHEEL_HALF_CENTER, WHEEL_HALF_SIDE, WHEEL_HALF_SIDE]] },
  { faceIndex: 1, corners: [[WHEEL_HALF_CENTER, -WHEEL_HALF_SIDE, -WHEEL_HALF_SIDE], [-WHEEL_HALF_CENTER, -WHEEL_HALF_SIDE, -WHEEL_HALF_SIDE], [-WHEEL_HALF_CENTER, WHEEL_HALF_SIDE, -WHEEL_HALF_SIDE], [WHEEL_HALF_CENTER, WHEEL_HALF_SIDE, -WHEEL_HALF_SIDE]] },
  { faceIndex: 2, corners: [[-WHEEL_HALF_CENTER, WHEEL_HALF_SIDE, -WHEEL_HALF_SIDE], [-WHEEL_HALF_CENTER, WHEEL_HALF_SIDE, WHEEL_HALF_SIDE], [WHEEL_HALF_CENTER, WHEEL_HALF_SIDE, WHEEL_HALF_SIDE], [WHEEL_HALF_CENTER, WHEEL_HALF_SIDE, -WHEEL_HALF_SIDE]] },
  { faceIndex: 3, corners: [[-WHEEL_HALF_CENTER, -WHEEL_HALF_SIDE, WHEEL_HALF_SIDE], [-WHEEL_HALF_CENTER, -WHEEL_HALF_SIDE, -WHEEL_HALF_SIDE], [WHEEL_HALF_CENTER, -WHEEL_HALF_SIDE, -WHEEL_HALF_SIDE], [WHEEL_HALF_CENTER, -WHEEL_HALF_SIDE, WHEEL_HALF_SIDE]] },
];

// 保持每一面朝上时字迹横向端正（与原 face/resultFace 映射一致）。
const FACE_BASE_UVS: Array<Array<[number, number]>> = [
  [[0, 0], [1, 0], [1, 1], [0, 1]],
  [[1, 1], [0, 1], [0, 0], [1, 0]],
  [[0, 1], [0, 0], [1, 0], [1, 1]],
  [[0, 1], [0, 0], [1, 0], [1, 1]],
];

function faceKey(kind: WheelKind, face: WheelFaceSpec): string {
  if (face.mark === 'blank' || !face.label) return 'blank';
  return `${kind}|${face.mark}|${face.tone ?? ''}|${face.label}`;
}

interface AtlasEntry {
  key: string;
  kind: WheelKind;
  face: WheelFaceSpec;
}

interface BuiltAtlas {
  texture: THREE.CanvasTexture;
  cells: Map<string, number>;
  cols: number;
  rows: number;
  width: number;
  height: number;
}

function cellPixelRect(atlas: BuiltAtlas, cell: number) {
  return {
    x: (cell % atlas.cols) * CELL_W,
    y: Math.floor(cell / atlas.cols) * CELL_H,
    width: CELL_W,
    height: CELL_H,
  };
}

function cellUvRect(atlas: BuiltAtlas, cell: number) {
  const px = (cell % atlas.cols) * CELL_W + CELL_GUTTER;
  const py = Math.floor(cell / atlas.cols) * CELL_H + CELL_GUTTER;
  return {
    u0: px / atlas.width,
    u1: (px + FACE_PX_W) / atlas.width,
    vTop: 1 - py / atlas.height,
    vBottom: 1 - (py + FACE_PX_H) / atlas.height,
  };
}

function drawFaceCell(
  ctx: CanvasRenderingContext2D,
  atlas: BuiltAtlas,
  cell: number,
  entry: AtlasEntry,
) {
  const rect = cellPixelRect(atlas, cell);
  const rand = mulberry32(hashString(entry.key) ^ 0x9e3779b9);
  const innerX = rect.x + CELL_GUTTER;
  const innerY = rect.y + CELL_GUTTER;
  paintWoodBlock(ctx, rect.x, rect.y, CELL_W, CELL_H, innerX, innerY, FACE_PX_W, FACE_PX_H, rand);

  if (entry.key === 'blank') return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(innerX, innerY, FACE_PX_W, FACE_PX_H);
  ctx.clip();
  const cx = innerX + FACE_PX_W / 2;

  if (entry.kind === 'second') {
    drawKaiText(ctx, entry.face.label, cx, innerY + FACE_PX_H * 0.27, 86, BLACK_INK, rand, { fitWidth: FACE_PX_W - 60, jitter: 0.5 });
    const markY = innerY + FACE_PX_H * 0.64;
    if (entry.face.mark === 'long') {
      // 经文：一画令麁长使彻畔。
      drawPaintStroke(ctx, innerX + 9, innerX + FACE_PX_W - 9, markY, 30);
    } else if (entry.face.mark === 'short') {
      // 经文：一画令细短使不至畔。
      drawPaintStroke(ctx, cx - 48, cx + 48, markY, 12);
    } else if (entry.face.mark === 'deep') {
      // 经文：傍刻如画，令其麁深。
      drawCarvedGroove(ctx, cx - 88, cx + 88, markY, 30, 'deep');
    } else if (entry.face.mark === 'shallow') {
      // 经文：亦作傍刻，令使细浅（经不别长短，故与粗深同长）。
      drawCarvedGroove(ctx, cx - 88, cx + 88, markY, 9, 'shallow');
    }
  } else if (entry.kind === 'third') {
    const label = entry.face.label;
    const fontSize = label.length > 1 ? 124 : 200;
    drawKaiText(ctx, label, cx, innerY + FACE_PX_H * 0.52, fontSize, BLACK_INK, rand, { spacing: 4, fitWidth: FACE_PX_W - 22, jitter: 0.65 });
  } else {
    const label = entry.face.label;
    const ink = entry.face.tone === 'good' ? RED_INK : BLACK_INK;
    const fontSize = label.length >= 3 ? 92 : 128;
    drawKaiText(ctx, label, cx, innerY + FACE_PX_H * 0.52, fontSize, ink, rand, { spacing: 5, fitWidth: FACE_PX_W - 20, jitter: 0.8 });
  }

  // 缎面清漆的柔光带：左上略亮、右下略沉，让平面在俯视下也有漆面层次。
  const sheen = ctx.createLinearGradient(innerX, innerY, innerX + FACE_PX_W * 0.85, innerY + FACE_PX_H);
  sheen.addColorStop(0, 'rgba(255, 246, 224, 0.17)');
  sheen.addColorStop(0.42, 'rgba(255, 246, 224, 0.04)');
  sheen.addColorStop(0.62, 'rgba(74, 46, 22, 0)');
  sheen.addColorStop(1, 'rgba(74, 46, 22, 0.13)');
  ctx.fillStyle = sheen;
  ctx.fillRect(innerX, innerY, FACE_PX_W, FACE_PX_H);
  ctx.restore();
}

function buildAtlas(wheels: WheelSpec[], maxAnisotropy: number): BuiltAtlas {
  const entries: AtlasEntry[] = [{ key: 'blank', kind: 'first', face: { label: '', mark: 'blank' } }];
  const cells = new Map<string, number>([['blank', 0]]);
  for (const wheel of wheels) {
    for (const face of wheel.faces) {
      const key = faceKey(wheel.kind, face);
      if (!cells.has(key)) {
        cells.set(key, entries.length);
        entries.push({ key, kind: wheel.kind, face });
      }
    }
  }
  const cols = Math.max(1, Math.ceil(Math.sqrt((entries.length * CELL_H) / CELL_W)));
  const rows = Math.ceil(entries.length / cols);
  const width = cols * CELL_W;
  const height = rows * CELL_H;
  const [canvas, ctx] = createCanvas(width, height);
  const atlas: BuiltAtlas = { texture: null as unknown as THREE.CanvasTexture, cells, cols, rows, width, height };
  entries.forEach((entry, index) => drawFaceCell(ctx, atlas, index, entry));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy || 1);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  atlas.texture = texture;
  return atlas;
}

function buildWheelGeometry(spec: WheelSpec, atlas: BuiltAtlas): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vertexOffset = 0;
  // 顶点色只用于端部四面锥：略暖略沉，令四棱面在受光下分界更清楚，不盖过木色。
  const FACE_TINT: [number, number, number] = [1, 1, 1];
  const END_TINT: [number, number, number] = [0.88, 0.78, 0.66];

  const pushVertex = (corner: Corner, u: number, v: number, tint: [number, number, number]) => {
    positions.push(corner[0], corner[1], corner[2]);
    uvs.push(u, v);
    colors.push(tint[0], tint[1], tint[2]);
    return vertexOffset++;
  };

  for (const { faceIndex, corners } of QUAD_CORNERS) {
    const cell = atlas.cells.get(faceKey(spec.kind, spec.faces[faceIndex])) ?? 0;
    const rect = cellUvRect(atlas, cell);
    const baseUvs = FACE_BASE_UVS[faceIndex];
    const local: number[] = [];
    corners.forEach((corner, i) => {
      const [bu, bv] = baseUvs[i];
      const u = rect.u0 + (rect.u1 - rect.u0) * bu;
      const v = rect.vBottom + (rect.vTop - rect.vBottom) * bv;
      local.push(pushVertex(corner, u, v, FACE_TINT));
    });
    indices.push(local[0], local[1], local[2], local[0], local[2], local[3]);
  }

  // 两端四面锥收尖：木色取自空白木纹格中央。
  const woodRect = cellUvRect(atlas, 0);
  const woodU = (t: number) => woodRect.u0 + (woodRect.u1 - woodRect.u0) * t;
  const woodV = (t: number) => woodRect.vBottom + (woodRect.vTop - woodRect.vBottom) * t;

  const woodUvs: Array<[number, number]> = [
    [woodU(0.5), woodV(0.82)],
    [woodU(0.18), woodV(0.2)],
    [woodU(0.82), woodV(0.2)],
  ];
  const side = WHEEL_HALF_SIDE;
  const ring: Array<[number, number]> = [
    [-side, -side],
    [side, -side],
    [side, side],
    [-side, side],
  ];
  for (const direction of [-1, 1]) {
    const tip: Corner = [direction * WHEEL_END_X, 0, 0];
    const x = direction * WHEEL_HALF_CENTER;
    for (let i = 0; i < ring.length; i += 1) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const pa: Corner = [x, a[0], a[1]];
      const pb: Corner = [x, b[0], b[1]];
      const points: Corner[] = direction < 0 ? [tip, pb, pa] : [tip, pa, pb];
      const base = vertexOffset;
      points.forEach((corner, index) => pushVertex(corner, woodUvs[index][0], woodUvs[index][1], END_TINT));
      indices.push(base, base + 1, base + 2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

// ---------------------------------------------------------------------------
// 程序化环境贴图：暖色天光 + 主光柔光箱 + 侧后暖反光，给清漆层一层缎面高光。
// 不引入外部 HDR 资源。
// ---------------------------------------------------------------------------
function buildEnvironmentTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 128);
  // 天顶压为中暖反光色，避免朝上轮面被纯白高光冲淡发白；柔光箱放在斜上方形成缎面高光。
  const sky = ctx.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, '#8f7a60');
  sky.addColorStop(0.28, '#b39a78');
  sky.addColorStop(0.48, '#877055');
  sky.addColorStop(0.62, '#584634');
  sky.addColorStop(0.82, '#2e231a');
  sky.addColorStop(1, '#1b1410');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 256, 128);
  const glow = (cx: number, cy: number, rx: number, ry: number, color: string, alpha: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  // 左上方主柔光箱、右后方暖轮廓光与一点冷补光，桌面方向留一条暖反光带。
  glow(54, 24, 46, 20, 'rgba(255, 249, 232, 1)', 0.98);
  glow(68, 40, 22, 10, 'rgba(255, 243, 218, 0.9)', 0.52);
  glow(190, 34, 30, 14, 'rgba(255, 224, 176, 1)', 0.76);
  glow(238, 50, 20, 9, 'rgba(214, 230, 255, 0.6)', 0.34);
  glow(128, 76, 150, 16, 'rgba(196, 150, 98, 0.55)', 0.34);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  return texture;
}

function buildContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(18,12,6,0.72)');
  gradient.addColorStop(0.55, 'rgba(18,12,6,0.34)');
  gradient.addColorStop(1, 'rgba(18,12,6,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

interface RollState {
  startMs: number;
  startX: number;
  startY: number;
  startZ: number;
  targetX: number;
  deltaX: number;
  land: number;
  reboundAmp: number;
  wobbleY: number;
  wobbleZ: number;
  wobbleFreqY: number;
  wobbleFreqZ: number;
  hop1: number;
  hop2: number;
  hop3: number;
  driftX: number;
  driftZ: number;
}

interface WheelRuntime {
  specId: string;
  slot: number;
  rollCount: number;
  group: THREE.Group;
  blob: THREE.Mesh;
  blobMat: THREE.MeshBasicMaterial;
  home: THREE.Vector3;
  restEuler: THREE.Euler;
  settledKey: string;
  roll?: RollState;
}

interface LayoutInfo {
  columns: number;
  rows: number;
  fitWidth: number;
  fitDepth: number;
}

function computeLayout(count: number, trayWidth: number): LayoutInfo {
  const maxColumns = count >= 7
    ? trayWidth < 330 ? 2 : trayWidth < 720 ? 3 : 5
    : count >= 5
      ? trayWidth < 330 ? 2 : trayWidth < 720 ? 3 : count
      : Math.max(1, count);
  const columns = Math.min(maxColumns, Math.max(1, count));
  const rows = Math.ceil(count / columns);
  return {
    columns,
    rows,
    fitWidth: (columns - 1) * STRIDE_X + WHEEL_TOTAL_LENGTH + 0.5,
    fitDepth: (rows - 1) * STRIDE_Z + WHEEL_HALF_SIDE * 2 + 0.42,
  };
}

/** 未起轮时的陈列朝向：把有字/有画的一面朝上，略作错落，而不是露出空白面。 */
function restEulerFor(kind: WheelKind, slot: number, specId: string): THREE.Euler {
  const faceUpRotation = [-Math.PI / 2, Math.PI / 2, 0, Math.PI] as const;
  const faceUp = kind === 'first'
    ? (slot % 2 === 0 ? 0 : 1)
    : (slot % 3) as 0 | 1 | 2;
  const rand = mulberry32(hashString(`rest-${specId}-${slot}`));
  const x = faceUpRotation[faceUp] + (rand() - 0.5) * 0.05;
  const y = (rand() - 0.5) * (kind === 'second' ? 0.16 : 0.2);
  const z = (rand() - 0.5) * 0.045;
  return new THREE.Euler(x, y, z, 'XYZ');
}

function easeOutSpin(u: number): number {
  const clamped = Math.min(1, Math.max(0, u));
  return 1 - Math.pow(1 - clamped, 2.2);
}

function hopAt(u: number, land: number, h1: number, h2: number, h3: number): number {
  if (u <= 0) return 0;
  if (u < land) return h1 * Math.sin((Math.PI * u) / land);
  const secondEnd = land + 0.16;
  if (u < secondEnd) return h2 * Math.sin((Math.PI * (u - land)) / (secondEnd - land));
  const thirdEnd = secondEnd + 0.09;
  if (u < thirdEnd) return h3 * Math.sin((Math.PI * (u - secondEnd)) / (thirdEnd - secondEnd));
  return 0;
}

interface Engine {
  rebuild(wheels: WheelSpec[]): void;
  applyState(wheels: WheelSpec[], rolling: boolean, rollingIds: string[] | undefined, reduced: boolean, label: string): void;
  resize(): void;
  destroy(): void;
}

function createEngine(host: HTMLDivElement, onContextLost: () => void): Engine | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch {
    return null;
  }
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.className = 'three-wheel-canvas';
  canvas.setAttribute('role', 'img');
  host.prepend(canvas);

  const scene = new THREE.Scene();
  const envTexture = buildEnvironmentTexture();
  scene.environment = envTexture;
  scene.environmentIntensity = 0.58;

  const camera = new THREE.PerspectiveCamera(CAMERA_FOV * (180 / Math.PI), 1, 0.1, 120);
  const camTarget = new THREE.Vector3(0, 0.14, 0);
  let currentElevation = CAMERA_ELEVATION;
  let resultMode = false;
  let stateInitialized = false;
  let cameraAnim: { from: number; to: number; startMs: number; duration: number } | null = null;

  const hemi = new THREE.HemisphereLight('#fff3dc', '#4b3a28', 0.34);
  scene.add(hemi);
  const keyLight = new THREE.DirectionalLight('#fff1d4', 1.62);
  keyLight.position.set(-4.2, 9.6, 6.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.028;
  keyLight.shadow.radius = 3;
  scene.add(keyLight);
  scene.add(keyLight.target);
  const rimLight = new THREE.DirectionalLight('#ffd5a0', 0.72);
  rimLight.position.set(5.2, 5.4, -5.8);
  scene.add(rimLight);
  const fillLight = new THREE.DirectionalLight('#e6edff', 0.28);
  fillLight.position.set(-5.5, 4.2, 3.4);
  scene.add(fillLight);

  // 只承接光影的桌面：不画地面实体，避免“舞台地板”模板感。
  const table = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.28, transparent: true }));
  table.rotation.x = -Math.PI / 2;
  table.position.y = 0.002;
  table.receiveShadow = true;
  scene.add(table);

  const wheelsGroup = new THREE.Group();
  scene.add(wheelsGroup);

  const blobTexture = buildContactShadowTexture();
  const blobGeometry = new THREE.PlaneGeometry(2.05, 1.46);
  let material: THREE.MeshPhysicalMaterial | null = null;
  let atlasTexture: THREE.CanvasTexture | null = null;
  let runtimes: WheelRuntime[] = [];
  let layout: LayoutInfo = computeLayout(1, 280);

  let rafId = 0;
  let destroyed = false;
  let inView = true;
  let currentLabel = '';
  let currentWheels: WheelSpec[] = [];
  let currentRolling = false;
  let currentRollingIds: string[] | undefined;
  let currentReduced = false;

  const dprCap = () => (host.clientWidth < 740 ? 1.75 : 2);

  const fitCamera = () => {
    const rect = host.getBoundingClientRect();
    const widthPx = Math.max(200, rect.width);
    const heightPx = Math.max(160, rect.height);
    const aspect = widthPx / heightPx;
    camera.aspect = aspect;
    const halfTan = Math.tan(CAMERA_FOV / 2);
    const elev = currentElevation;
    const dir = new THREE.Vector3(0, Math.sin(elev), Math.cos(elev));
    const upCam = new THREE.Vector3(0, Math.cos(elev), -Math.sin(elev));
    const forward = dir.clone().multiplyScalar(-1);
    let distance = 5;
    const halfW = layout.fitWidth / 2;
    const halfD = layout.fitDepth / 2;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        for (const y of [0, 0.98]) {
          const rel = new THREE.Vector3(sx * halfW, y, sz * halfD).sub(camTarget);
          const xc = rel.x;
          const yc = rel.dot(upCam);
          const along = rel.dot(forward);
          const needX = Math.abs(xc) / (0.9 * halfTan * aspect) - along;
          const needY = Math.abs(yc) / (0.86 * halfTan) - along;
          distance = Math.max(distance, needX, needY);
        }
      }
    }
    camera.position.copy(camTarget).addScaledVector(dir, distance);
    camera.up.copy(upCam);
    camera.lookAt(camTarget);
    camera.updateProjectionMatrix();
  };

  const applyLayoutPositions = () => {
    runtimes.forEach((runtime, index) => {
      const row = Math.floor(index / layout.columns);
      const col = index % layout.columns;
      const rowCount = Math.min(layout.columns, runtimes.length - row * layout.columns);
      runtime.home.set((col - (rowCount - 1) / 2) * STRIDE_X, BASE_Y, (row - (layout.rows - 1) / 2) * STRIDE_Z);
      if (!runtime.roll) {
        runtime.group.position.copy(runtime.home);
        runtime.blob.position.set(runtime.home.x, 0.006, runtime.home.z);
      }
    });
    const radius = Math.hypot(layout.fitWidth, layout.fitDepth) / 2 + 1.4;
    const shadowCam = keyLight.shadow.camera;
    shadowCam.left = -radius;
    shadowCam.right = radius;
    shadowCam.top = radius;
    shadowCam.bottom = -radius;
    shadowCam.near = 1;
    shadowCam.far = 34;
    shadowCam.updateProjectionMatrix();
  };

  const shadowBlobBaseOpacity = 0.34;

  const resetBlob = (runtime: WheelRuntime) => {
    runtime.blob.position.set(runtime.home.x, 0.006, runtime.home.z);
    runtime.blob.scale.set(1, 1, 1);
    runtime.blobMat.opacity = shadowBlobBaseOpacity;
  };

  const finishWheel = (runtime: WheelRuntime, targetX: number | null) => {
    runtime.roll = undefined;
    if (targetX === null) {
      runtime.group.rotation.set(runtime.restEuler.x, runtime.restEuler.y, runtime.restEuler.z);
      runtime.settledKey = 'rest';
    } else {
      runtime.group.rotation.set(targetX, 0, 0);
      runtime.settledKey = String(targetX);
    }
    runtime.group.position.copy(runtime.home);
    resetBlob(runtime);
  };

  const startRoll = (runtime: WheelRuntime, targetX: number) => {
    runtime.rollCount += 1;
    const rand = mulberry32(hashString(runtime.specId) ^ Math.imul(runtime.rollCount, 0x9e3779b1) ^ 0x5bd1e995);
    const startX = runtime.group.rotation.x;
    const startY = runtime.group.rotation.y;
    const startZ = runtime.group.rotation.z;
    const minTurns = 2 + Math.floor(rand() * 2);
    const base = targetX - startX;
    const turns = Math.max(0, Math.ceil((Math.PI * 2 * minTurns - base) / (Math.PI * 2)));
    const deltaX = base + turns * Math.PI * 2;
    const hop1 = 0.30 + rand() * 0.14;
    runtime.roll = {
      startMs: performance.now(),
      startX,
      startY,
      startZ,
      targetX,
      deltaX,
      land: 0.66 + rand() * 0.06,
      reboundAmp: 0.1 + rand() * 0.06,
      wobbleY: (rand() < 0.5 ? -1 : 1) * (0.16 + rand() * 0.18),
      wobbleZ: (rand() < 0.5 ? -1 : 1) * (0.12 + rand() * 0.14),
      wobbleFreqY: 2.2 + rand() * 1.6,
      wobbleFreqZ: 2.8 + rand() * 1.9,
      hop1,
      hop2: hop1 * (0.24 + rand() * 0.1),
      hop3: hop1 * (0.06 + rand() * 0.05),
      driftX: (rand() - 0.5) * 0.26,
      driftZ: (rand() - 0.5) * 0.18,
    };
    runtime.settledKey = '';
  };

  const applyRollPose = (runtime: WheelRuntime, now: number) => {
    const roll = runtime.roll;
    if (!roll) return;
    const u = Math.min(1, Math.max(0, (now - roll.startMs) / ROLL_DURATION_MS));
    if (u >= 1) {
      finishWheel(runtime, roll.targetX);
      return;
    }
    // 主旋转：先快后慢，约在落定处转到目标；随后轻微回弹摆动。
    const mainEnd = 0.76;
    const spin = easeOutSpin(u / mainEnd);
    let x = roll.startX + roll.deltaX * spin;
    if (u > mainEnd) {
      const s = (u - mainEnd) / (1 - mainEnd);
      x += roll.reboundAmp * Math.sin(Math.PI * 2 * s) * Math.pow(1 - s, 1.15);
    }
    const ramp = Math.min(1, u / 0.06);
    const decay = Math.pow(1 - u, 2.4);
    const y = roll.startY * Math.pow(1 - u, 2.2) + roll.wobbleY * Math.sin(Math.PI * 2 * roll.wobbleFreqY * u) * decay * ramp;
    const z = roll.startZ * Math.pow(1 - u, 2.2) + roll.wobbleZ * Math.sin(Math.PI * 2 * roll.wobbleFreqZ * u) * decay * ramp;
    runtime.group.rotation.set(x, y, z);
    const hop = hopAt(u, roll.land, roll.hop1, roll.hop2, roll.hop3);
    const driftWindow = Math.min(1, u / roll.land);
    const drift = Math.sin(Math.PI * driftWindow);
    const px = runtime.home.x + roll.driftX * drift;
    const pz = runtime.home.z + roll.driftZ * drift;
    runtime.group.position.set(px, BASE_Y + hop, pz);
    runtime.blob.position.set(px, 0.006, pz);
    const lift = Math.min(hop * 1.25, 0.7);
    const blobScale = 1 + hop * 0.42;
    runtime.blob.scale.set(blobScale, blobScale, 1);
    runtime.blobMat.opacity = shadowBlobBaseOpacity * (1 - lift);
  };

  const renderNow = () => {
    if (destroyed) return;
    renderer.render(scene, camera);
  };

  const frame = (now: number) => {
    rafId = 0;
    if (destroyed) return;
    let active = false;
    if (cameraAnim) {
      const u = Math.min(1, Math.max(0, (now - cameraAnim.startMs) / cameraAnim.duration));
      const eased = 1 - Math.pow(1 - u, 3);
      currentElevation = cameraAnim.from + (cameraAnim.to - cameraAnim.from) * eased;
      if (u >= 1) cameraAnim = null;
      else active = true;
      fitCamera();
    }
    for (const runtime of runtimes) {
      if (runtime.roll) {
        applyRollPose(runtime, now);
        if (runtime.roll) active = true;
      }
    }
    renderNow();
    if (active && !document.hidden && inView) scheduleFrame();
  };

  const scheduleFrame = () => {
    if (!rafId && !destroyed && !document.hidden && inView) {
      rafId = requestAnimationFrame(frame);
    }
  };

  const resize = () => {
    if (destroyed) return;
    const rect = host.getBoundingClientRect();
    const widthPx = Math.max(200, rect.width);
    const heightPx = Math.max(160, rect.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap()));
    renderer.setSize(widthPx, heightPx, false);
    if (runtimes.length > 0) {
      const nextLayout = computeLayout(runtimes.length, widthPx);
      const changed = nextLayout.columns !== layout.columns || nextLayout.rows !== layout.rows;
      layout = nextLayout;
      if (changed) applyLayoutPositions();
    }
    fitCamera();
    renderNow();
  };

  const rebuild = (wheels: WheelSpec[]) => {
    if (destroyed) return;
    // 清理旧轮：几何、材质、贴图、接触阴影材质。
    for (const runtime of runtimes) {
      wheelsGroup.remove(runtime.group);
      runtime.group.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
      scene.remove(runtime.blob);
      runtime.blobMat.dispose();
    }
    wheelsGroup.clear();
    material?.dispose();
    material = null;
    atlasTexture?.dispose();
    atlasTexture = null;
    runtimes = [];
    currentWheels = wheels;

    if (wheels.length === 0) {
      renderNow();
      return;
    }
    const atlas = buildAtlas(wheels, maxAnisotropy);
    atlasTexture = atlas.texture;
    material = new THREE.MeshPhysicalMaterial({
      map: atlas.texture,
      vertexColors: true,
      roughness: 0.48,
      metalness: 0,
      clearcoat: 0.62,
      clearcoatRoughness: 0.3,
      envMapIntensity: 1,
    });
    const rect = host.getBoundingClientRect();
    layout = computeLayout(wheels.length, Math.max(200, rect.width));

    wheels.forEach((spec, index) => {
      const geometry = buildWheelGeometry(spec, atlas);
      const group = new THREE.Group();
      const mesh = new THREE.Mesh(geometry, material as THREE.MeshPhysicalMaterial);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      group.rotation.order = 'XYZ';
      const blobMat = new THREE.MeshBasicMaterial({
        map: blobTexture,
        transparent: true,
        depthWrite: false,
        opacity: shadowBlobBaseOpacity,
      });
      const blob = new THREE.Mesh(blobGeometry, blobMat);
      blob.rotation.x = -Math.PI / 2;
      blob.position.y = 0.006;
      blob.renderOrder = 1;
      scene.add(blob);
      wheelsGroup.add(group);
      const runtime: WheelRuntime = {
        specId: spec.id,
        slot: index,
        rollCount: 0,
        group,
        blob,
        blobMat,
        home: new THREE.Vector3(),
        restEuler: restEulerFor(spec.kind, index, spec.id),
        settledKey: '',
      };
      finishWheel(runtime, spec.resultFace === undefined ? null : RESULT_FACE_UP_ROTATIONS[spec.resultFace]);
      runtimes.push(runtime);
    });
    applyLayoutPositions();
    // 重建后若正在起轮（如切换身口意轮时），按当前状态继续或直接落定。
    applyState(currentWheels, currentRolling, currentRollingIds, currentReduced, currentLabel);
    resize();
  };

  const applyState = (
    wheels: WheelSpec[],
    rolling: boolean,
    rollingIds: string[] | undefined,
    reduced: boolean,
    label: string,
  ) => {
    if (destroyed) return;
    currentWheels = wheels;
    currentRolling = rolling;
    currentRollingIds = rollingIds;
    currentReduced = reduced;
    currentLabel = label;
    const byId = new Map(runtimes.map((runtime) => [runtime.specId, runtime]));
    const resultParts: string[] = [];
    let dirty = false;
    for (const spec of wheels) {
      const runtime = byId.get(spec.id);
      if (!runtime) continue;
      const targetX = spec.resultFace === undefined ? null : RESULT_FACE_UP_ROTATIONS[spec.resultFace];
      if (spec.resultFace !== undefined) resultParts.push(describeFace(spec, spec.faces[spec.resultFace]));
      const selected = !rollingIds || rollingIds.includes(spec.id);
      if (rolling && selected) {
        if (reduced || targetX === null) {
          if (runtime.roll || runtime.settledKey !== (targetX === null ? 'rest' : String(targetX))) {
            finishWheel(runtime, targetX);
            dirty = true;
          }
        } else if (!runtime.roll) {
          startRoll(runtime, targetX);
          dirty = true;
        }
      } else if (!rolling) {
        const wantKey = targetX === null ? 'rest' : String(targetX);
        if (runtime.roll || runtime.settledKey !== wantKey) {
          finishWheel(runtime, targetX);
          dirty = true;
        }
      }
    }
    // 落定后把镜头平滑抬到近俯视，只读朝上的轮面；静态或减弱动效时直接到位。
    const wantTop = wheels.some((wheel) => wheel.resultFace !== undefined);
    const targetElevation = wantTop ? RESULT_ELEVATION : CAMERA_ELEVATION;
    if (!stateInitialized) {
      stateInitialized = true;
      resultMode = wantTop;
      currentElevation = targetElevation;
      cameraAnim = null;
      fitCamera();
    } else if (wantTop !== resultMode || (Math.abs(currentElevation - targetElevation) > 1e-4 && !cameraAnim)) {
      resultMode = wantTop;
      if (reduced) {
        currentElevation = targetElevation;
        cameraAnim = null;
        fitCamera();
      } else {
        cameraAnim = { from: currentElevation, to: targetElevation, startMs: performance.now(), duration: 560 };
      }
      dirty = true;
    }
    canvas.setAttribute(
      'aria-label',
      `${label}；${resultParts.length > 0 ? `已落定轮面：${resultParts.join('、')}` : '尚未起轮'}`,
    );
    if (dirty) scheduleFrame();
  };

  const handleContextLost = (event: Event) => {
    event.preventDefault();
    if (destroyed) return;
    window.cancelAnimationFrame(rafId);
    rafId = 0;
    onContextLost();
  };
  const handleContextRestored = () => {
    // 上下文恢复后由上层重建渲染引擎（父组件监听 fallback 状态）。
  };
  canvas.addEventListener('webglcontextlost', handleContextLost);
  canvas.addEventListener('webglcontextrestored', handleContextRestored);

  const handleVisibility = () => {
    if (!document.hidden) scheduleFrame();
  };
  document.addEventListener('visibilitychange', handleVisibility);

  const intersection = new IntersectionObserver((entries) => {
    const entry = entries[entries.length - 1];
    inView = entry ? entry.isIntersecting : true;
    if (inView) scheduleFrame();
  }, { threshold: 0.02 });
  intersection.observe(host);

  const resizeObserver = new ResizeObserver(() => resize());
  resizeObserver.observe(host);

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    window.cancelAnimationFrame(rafId);
    rafId = 0;
    resizeObserver.disconnect();
    intersection.disconnect();
    document.removeEventListener('visibilitychange', handleVisibility);
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    canvas.removeEventListener('webglcontextrestored', handleContextRestored);
    for (const runtime of runtimes) {
      wheelsGroup.remove(runtime.group);
      runtime.group.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
      runtime.blobMat.dispose();
      scene.remove(runtime.blob);
    }
    runtimes = [];
    material?.dispose();
    atlasTexture?.dispose();
    blobGeometry.dispose();
    blobTexture.dispose();
    envTexture.dispose();
    table.geometry.dispose();
    (table.material as THREE.Material).dispose();
    scene.environment = null;
    scene.clear();
    renderer.dispose();
    canvas.remove();
  };

  // 先做一次尺寸适配，避免首帧尺寸为 0。
  resize();
  return { rebuild, applyState, resize, destroy };
}

export function ThreeWheelTray({ wheels, rolling = false, rollingIds, label, className = '' }: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Engine | null>(null);
  const wheelsRef = useRef(wheels);
  const rollingRef = useRef(rolling);
  const rollingIdsRef = useRef(rollingIds);
  const reduceRef = useRef(false);
  const [fallback, setFallback] = useState<'none' | 'unsupported' | 'lost'>('none');
  wheelsRef.current = wheels;
  rollingRef.current = rolling;
  rollingIdsRef.current = rollingIds;

  // 减弱动效：监听系统设置变化，起轮时直接落到终态，不做旋转收敛。
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    reduceRef.current = query.matches;
    const onChange = () => { reduceRef.current = query.matches; };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  // 仅由轮面文字/刻记决定重建；resultFace 变化不再重建场景。
  const structureKey = wheels
    .map((wheel) => `${wheel.id}/${wheel.kind}/${wheel.faces.map((face) => `${face.label}:${face.mark}:${face.tone ?? ''}`).join(',')}`)
    .join('|');
  const resultKey = wheels.map((wheel) => `${wheel.id}:${wheel.resultFace ?? 'n'}`).join('|');

  useEffect(() => {
    const host = hostRef.current;
    if (!host || fallback !== 'none') return undefined;
    if (typeof window === 'undefined' || !('WebGLRenderingContext' in window)) {
      setFallback('unsupported');
      return undefined;
    }
    const engine = createEngine(host, () => setFallback('lost'));
    if (!engine) {
      setFallback('unsupported');
      return undefined;
    }
    engineRef.current = engine;
    return () => {
      engine.destroy();
      if (engineRef.current === engine) engineRef.current = null;
    };
  }, [fallback]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.rebuild(wheelsRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [structureKey, fallback]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.applyState(wheelsRef.current, rolling, rollingIds, reduceRef.current, label);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rolling, resultKey, structureKey, label, fallback]);

  const hasResult = wheels.some((wheel) => wheel.resultFace !== undefined);
  const caption = rolling ? '木轮起轮中…' : hasResult ? '已落定 · 仅显示本次所占轮相' : '四面棱轮形制示意 · 尚未起轮';
  const fallbackNotice = fallback === 'lost'
    ? '三维显示已降级为二维图样'
    : fallback === 'unsupported'
      ? '当前设备不支持 WebGL，以二维图样显示'
      : '';

  return (
    <div className={`three-wheel-stage ${className} ${rolling ? 'is-rolling' : ''} ${fallback !== 'none' ? 'is-fallback' : ''}`} ref={hostRef} role="group" aria-label={label}>
      <span className="three-wheel-caption" aria-hidden="true">{caption}</span>
      {fallback !== 'none' && (
        <div className="three-wheel-fallback" role="group" aria-label={`${label}（二维图样）`}>
          <p className="three-wheel-fallback-note">
            {fallbackNotice}
            {fallback === 'lost' && <button type="button" onClick={() => setFallback('none')}>重试三维显示</button>}
          </p>
          <div className="fallback-grid">
            {wheels.map((wheel) => {
              const resultFace = wheel.resultFace === undefined ? -1 : wheel.resultFace;
              const faceSummary = wheel.faces
                .map((face, index) => `${describeFace(wheel, face)}${index === resultFace ? '（占出）' : ''}`)
                .join('、');
              return (
                <span className="fallback-specimen" key={wheel.id} role="img" aria-label={`${wheel.id}：${faceSummary}`}>
                  {wheel.faces.map((face, index) => {
                    const markGlyph = face.mark === 'long' ? '━━━━' : face.mark === 'short' ? '━━' : face.mark === 'deep' ? '▰' : face.mark === 'shallow' ? '━' : '';
                    const isResult = wheel.resultFace === index;
                    return (
                      <b
                        className={`fallback-face ${face.tone ?? 'neutral'} ${face.mark} ${isResult ? 'result-face-up' : ''}`}
                        key={index}
                        aria-hidden="true"
                      >
                        <span>{face.label || '○'}</span>
                        {markGlyph && <i>{markGlyph}</i>}
                        {isResult && <em>占</em>}
                      </b>
                    );
                  })}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
