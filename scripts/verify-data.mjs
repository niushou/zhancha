// 阶段 4 轻量数据断言（无新增依赖）：校验 189 条经文/译文、三组轮面映射、
// 相应性判断、第三轮合数分布与抽取概率。运行方式：pnpm verify。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import {
  chineseNumeral,
  drawStrength,
  drawTenKarma,
  drawThirdThrow,
  faceSetsChinese,
  strengthFaces,
  tenKarma,
  wheelGroups,
} from '../src/data/wheelData.ts';
import {
  categoryById,
  correspondenceFor,
  questionCategories,
  signTheme,
} from '../src/data/questionCategories.ts';
import { wheelSignTranslations } from '../src/data/wheelSignTranslations.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const signs = JSON.parse(readFileSync(resolve(root, 'src/data/189WheelSigns.json'), 'utf8'));

let checks = 0;
function ok(condition, message) {
  checks += 1;
  assert.ok(condition, message);
}

// ---------- 1. 189 条经文数据完整性 ----------
ok(Array.isArray(signs) && signs.length === 189, '189 条经文数据应为长度 189 的数组');
const numbers = signs.map((sign) => sign.number);
ok(new Set(numbers).size === 189, '189 条编号不得重复');
for (let n = 1; n <= 189; n += 1) ok(numbers.includes(n), `缺少第 ${n} 相`);
const periodCounts = { 现世: 0, 过去世: 0, 未来世: 0 };
for (const sign of signs) {
  ok(typeof sign.textTraditional === 'string' && sign.textTraditional.trim().length > 0, `第 ${sign.number} 相缺传统字形`);
  ok(typeof sign.textSimplified === 'string' && sign.textSimplified.trim().length > 0, `第 ${sign.number} 相缺简体原文`);
  ok(sign.period in periodCounts, `第 ${sign.number} 相 period 非预期：${sign.period}`);
  periodCounts[sign.period] += 1;
  if (sign.number <= 160) ok(sign.period === '现世', `第 ${sign.number} 相应归现世`);
  else if (sign.number <= 171) ok(sign.period === '过去世', `第 ${sign.number} 相应归过去世`);
  else ok(sign.period === '未来世', `第 ${sign.number} 相应归未来世`);
  const translation = wheelSignTranslations[sign.number];
  ok(typeof translation === 'string' && translation.trim().length > 0, `第 ${sign.number} 相缺现代译文`);
  ok(!translation.includes('尚待校对'), `第 ${sign.number} 相译文仍为占位`);
}
ok(periodCounts.现世 === 160 && periodCounts.过去世 === 11 && periodCounts.未来世 === 18, '三世条目数量应为 160 / 11 / 18');
ok(Object.keys(wheelSignTranslations).length === 189, '现代译文应为 189 条');

// ---------- 2. 三组轮面结构与映射 ----------
ok(tenKarma.length === 10, '第一组应为 10 枚');
ok(tenKarma.map((item) => item.id).join(',') === '1,2,3,4,5,6,7,8,9,10', '第一组编号应为 1–10');
const scopes = tenKarma.reduce((acc, item) => { acc[item.scope] = (acc[item.scope] ?? 0) + 1; return acc; }, {});
ok(scopes.身 === 3 && scopes.口 === 4 && scopes.意 === 3, '第一组身三口四意三');
for (const item of tenKarma) {
  ok(item.good.trim() && item.bad.trim(), `第 ${item.id} 枚善恶名不得为空`);
  ok(item.good !== item.bad, `第 ${item.id} 枚善恶名应不同`);
}
ok(Object.keys(strengthFaces).join(',') === '善久强,善近弱,恶久强,恶近弱', '第二组四面标签应完整');
ok(strengthFaces.善久强.tone === 'good' && strengthFaces.善近弱.tone === 'good' && strengthFaces.恶久强.tone === 'bad' && strengthFaces.恶近弱.tone === 'bad', '第二组善恶色调应正确');
const sets = faceSetsChinese();
ok(sets.length === 6, '第三组应为 6 枚');
const thirdValues = sets.flat();
ok(thirdValues.length === 18 && new Set(thirdValues).size === 18, '第三组三面数字应覆盖 1–18 且不重复');
for (let i = 0; i < 6; i += 1) {
  ok(sets[i][0] === chineseNumeral(i * 3 + 1) && sets[i][1] === chineseNumeral(i * 3 + 2) && sets[i][2] === chineseNumeral(i * 3 + 3), `第 ${i + 1} 枚数字分组应为连续三数`);
}
ok(wheelGroups.map((group) => group.count).join(',') === '10,3,6', '三组轮数应为 10 / 3 / 6');

// ---------- 3. 起轮抽取映射与均匀性（抽样 24000 次） ----------
const SAMPLES = 24000;
const firstFaces = [0, 0, 0, 0];
const strengthSeen = new Set();
const thirdFaces = Array.from({ length: 6 }, () => [0, 0, 0, 0]);
for (let i = 0; i < SAMPLES; i += 1) {
  const first = drawTenKarma();
  ok(first.face >= 0 && first.face <= 3, '第一组面号应为 0–3');
  ok(first.side === (first.face === 0 ? '善' : first.face === 1 ? '恶' : '空白'), '第一组面号与善恶映射不一致');
  firstFaces[first.face] += 1;
  const strength = drawStrength();
  ok(facesStrengthValid(strength), `第二轮返回非法值 ${strength}`);
  strengthSeen.add(strength);
  const throwFaces = drawThirdThrow();
  ok(throwFaces.length === 6, '第三轮应返回 6 枚');
  let subtotal = 0;
  throwFaces.forEach((item, index) => {
    ok(item.wheel === index + 1, '第三轮轮号应依次为 1–6');
    const allowed = [null, index * 3 + 1, index * 3 + 2, index * 3 + 3];
    ok(allowed.includes(item.visible), `第 ${index + 1} 枚出现非法面值 ${item.visible}`);
    const faceIndex = item.visible === null ? 3 : item.visible - (index * 3 + 1);
    thirdFaces[index][faceIndex] += 1;
    subtotal += item.visible ?? 0;
  });
  ok(subtotal >= 0 && subtotal <= 63, '单次六枚小计应在 0–63');
}
function facesStrengthValid(value) {
  return value === '善久强' || value === '善近弱' || value === '恶久强' || value === '恶近弱';
}
for (const count of firstFaces) ok(Math.abs(count / SAMPLES - 0.25) < 0.03, `第一组四面概率偏离 1/4：${count / SAMPLES}`);
ok(strengthSeen.size === 4, '第二轮四种结果应都能抽到');
for (const wheelCounts of thirdFaces) {
  for (const count of wheelCounts) ok(Math.abs(count / SAMPLES - 0.25) < 0.03, `第三轮各面概率偏离 1/4：${count / SAMPLES}`);
}

// ---------- 4. 第三轮合数精确分布 ----------
const singleThrow = new Array(64).fill(0);
singleThrow[0] = 1;
for (let wheel = 0; wheel < 6; wheel += 1) {
  const next = new Array(singleThrow.length + 18).fill(0);
  for (let sum = 0; sum < singleThrow.length; sum += 1) {
    if (!singleThrow[sum]) continue;
    for (const value of [0, wheel * 3 + 1, wheel * 3 + 2, wheel * 3 + 3]) {
      next[sum + value] += singleThrow[sum] / 4;
    }
  }
  singleThrow.splice(0, singleThrow.length, ...next);
}
let distribution = [1];
for (let throwIndex = 0; throwIndex < 3; throwIndex += 1) {
  const next = new Array(distribution.length + 63).fill(0);
  for (let a = 0; a < distribution.length; a += 1) {
    if (!distribution[a]) continue;
    for (let b = 0; b < singleThrow.length; b += 1) {
      if (!singleThrow[b]) continue;
      next[a + b] += distribution[a] * singleThrow[b];
    }
  }
  distribution = next;
}
ok(distribution.length === 190, '三掷合数分布应覆盖 0–189');
const totalProb = distribution.reduce((sum, p) => sum + p, 0);
ok(Math.abs(totalProb - 1) < 1e-9, `合数分布概率和应为 1，实际 ${totalProb}`);
const inBand = distribution.slice(90, 166).reduce((sum, p) => sum + p, 0);
ok(Math.abs(inBand - 0.9459) < 0.0005, `90–165 概率应约为 94.59%，实际 ${(inBand * 100).toFixed(3)}%`);
ok(distribution.slice(1, 190).every((p) => p > 0), '1–189 每一相都应可达');

// ---------- 5. 相应性判断 ----------
ok(questionCategories.length === 10, '所观类别应为 10 项');
ok(new Set(questionCategories.map((item) => item.id)).size === 10, '所观类别 id 不得重复');
for (const category of questionCategories) {
  ok(category.label.trim() && category.hint.trim() && category.reading.trim() && category.action.trim(), `类别 ${category.id} 文案不得为空`);
  for (const [from, to] of category.ranges) {
    ok(Number.isInteger(from) && Number.isInteger(to) && from >= 1 && to <= 189 && from <= to, `类别 ${category.id} 区间非法 [${from}, ${to}]`);
  }
}
ok(categoryById('missing') === questionCategories[questionCategories.length - 1], '未知类别应回退到 open');
for (let n = 1; n <= 189; n += 1) {
  ok(signTheme(n).trim().length > 0, `第 ${n} 相缺主题归类`);
  for (const category of questionCategories) {
    const expected = category.id === 'open' ? 'open' : category.ranges.some(([from, to]) => n >= from && n <= to) ? 'match' : 'mismatch';
    ok(correspondenceFor(category, n) === expected, `相应性判断不一致：${category.id} × 第 ${n} 相`);
  }
}
ok(correspondenceFor(categoryById('health'), 145) === 'match', '健康类 × 第 145 相应为 match');
ok(correspondenceFor(categoryById('health'), 5) === 'mismatch', '健康类 × 第 5 相应为 mismatch');
ok(correspondenceFor(categoryById('open'), 5) === 'open', 'open 类别应返回 open');
ok(correspondenceFor(categoryById('travel'), 50) === 'mismatch', '出行类 × 第 50 相应为 mismatch');
ok(correspondenceFor(categoryById('past'), 161) === 'match' && correspondenceFor(categoryById('future'), 180) === 'match', '过去世/未来世边界分类应正确');

// ---------- 6. 札记导出所需字段完备 ----------
for (const sign of signs) {
  ok(Number.isInteger(sign.number) && sign.number >= 1 && sign.number <= 189, '札记条目编号应为 1–189');
  ok(sign.textSimplified.trim() && sign.textTraditional.trim() && wheelSignTranslations[sign.number].trim(), `第 ${sign.number} 相札记字段不完整`);
}

console.log(`PASS  verify-data：${checks} 项断言全部通过`);
console.log(`      189 条：现世 ${periodCounts.现世} / 过去世 ${periodCounts.过去世} / 未来世 ${periodCounts.未来世}；译文 ${Object.keys(wheelSignTranslations).length} 条`);
console.log(`      三掷合数落于 90–165 的精确概率：${(inBand * 100).toFixed(2)}%（页面写明约 94.6%）`);
