export interface QuestionCategory {
  id: string;
  label: string;
  hint: string;
  /** 与该类所问直接相关的条目编号区间（含端点）。仅用于“相应性提示”，不是经文原有分类。 */
  ranges: Array<[number, number]>;
  reading: string;
  action: string;
}

/**
 * 现代整理：经文只说占得之数须与“心所观主念之事”相当，
 * 并未给出下表分类。下表按 189 条的字面主题归类，
 * 只帮助使用者先定所问、再检查是否相应，不代替本人判断。
 */
export const questionCategories: QuestionCategory[] = [
  {
    id: 'practice',
    label: '修行、学法与戒律',
    hint: '学什么法、亲近何师、受戒、修行是否错谬',
    ranges: [[1, 48]],
    reading: '先看它说的是信、戒、所学、所修还是师友，不要把修行条目硬套到世间得失上。',
    action: '若与所问相应，可把条目记下，回到经文与所依师承核对所学；若指向错谬或障碍，先停下来查证，不急于换法门。',
  },
  {
    id: 'livelihood',
    label: '事业、资生与所求',
    hint: '工作、经营、财物、官位、所求能否得',
    ranges: [[47, 53], [86, 98]],
    reading: '分清它说的是“得与不得”“速得与久得”，还是“得而有损失／受苦”，三者不可混读。',
    action: '把轮相只作反省材料，现实决定仍要核对合同、成本、风险与专业意见；不利条目更适合用来复查贪求与准备不足。',
  },
  {
    id: 'people',
    label: '人际、师友与家庭',
    hint: '某人是否善友、和合、会见、请唤、亲属',
    ranges: [[13, 18], [55, 85]],
    reading: '条目说的是对方心意、和合与否，还是能否会见；不要据此给具体的人下道德定论。',
    action: '回到可观察的言行核对：是否守信、是否劝善、相处后自己是否更清明。涉及安全与关系去留，仍以事实和边界为准。',
  },
  {
    id: 'travel',
    label: '出行、住处与安危',
    hint: '去处、住处、道路、避难、障乱',
    ranges: [[102, 115], [123, 144]],
    reading: '看清它问的是“去”“住”“向处”还是“避难”，同一地点在不同问法下不可互相替代。',
    action: '现实层面先做路线、天气、治安与备选方案核查；轮相不利时，优先补足准备，而不是反复起轮求一个好数。',
  },
  {
    id: 'health',
    label: '疾病、医药与疗治',
    hint: '病患、医生、药物、疗法是否对治',
    ranges: [[103, 103], [145, 160]],
    reading: '经文病业条目是古代经典文本，不是对病因、预后或疗效的医学判断。',
    action: '身体不适请及时就医并遵医嘱；称名、忏悔可作安定身心的修持，不能替代检查、药物与治疗。',
  },
  {
    id: 'lost',
    label: '失物与寻觅',
    hint: '所失能否得、求觅能否见',
    ranges: [[80, 80], [99, 101]],
    reading: '分清“求当得”“自还得”与“永不得”，也不要把寻人、寻物与一般所求混为一谈。',
    action: '先按时间线复盘最后出现地点、联系失物招领并保留凭证；贵重物品或证件遗失应走正式挂失程序。',
  },
  {
    id: 'past',
    label: '过去业因与来处',
    hint: '从何道来、曾否闻法供养',
    ranges: [[161, 171]],
    reading: '这一组只在明确观过去世时才相应；问现世事情却得此组，按经文应先判为不相应，不强行解释。',
    action: '可把它作为生起惭愧、珍惜闻法因缘的提醒，不据此给自己或他人贴身份标签。',
  },
  {
    id: 'future',
    label: '未来去处与修行结果',
    hint: '舍身去处、住乘、见佛、果证',
    ranges: [[1, 9], [172, 189]],
    reading: '这一组回答的是长远去向与修行结果，不能拿来断定眼前一件事的成败。',
    action: '落点应回到当下：持戒、忏悔、称名与修二种观道。不要把未来条目当作已经获得的保证。',
  },
  {
    id: 'world',
    label: '国土与时局',
    hint: '君民、丰乐、灾乱、疾疫',
    ranges: [[116, 122]],
    reading: '这是经文中关于君民与国土的条目，不是对现实政局的预测工具。',
    action: '现实判断应查可靠信息、做好家庭与生计的冗余准备，不以轮相代替公共信息核查。',
  },
  {
    id: 'open',
    label: '不预设，只查条目',
    hint: '尚未定所问，或只想学习 189 相',
    ranges: [[1, 189]],
    reading: '没有预先定下所观之事，就无法按经文判断相应与否；此时只宜把条目当作经文学习。',
    action: '若要正式占察，先写清一件所问、选定类别，再依前行起轮；不要先看结果再倒推问题。',
  },
];

export function categoryById(id: string): QuestionCategory {
  return questionCategories.find((item) => item.id === id) ?? questionCategories[questionCategories.length - 1];
}

export type Correspondence = 'match' | 'mismatch' | 'open';

export function correspondenceFor(category: QuestionCategory, signNumber: number): Correspondence {
  if (category.id === 'open') return 'open';
  return category.ranges.some(([from, to]) => signNumber >= from && signNumber <= to) ? 'match' : 'mismatch';
}

export function signTheme(signNumber: number): string {
  if (signNumber <= 12) return '求乘、神通、戒律与信心';
  if (signNumber <= 18) return '善友、所闻与实德';
  if (signNumber <= 41) return '所观义、诵持、修行与所学';
  if (signNumber <= 48) return '出家、闻法、经卷与所作事';
  if (signNumber <= 54) return '富贵、寿命、仙道与学问';
  if (signNumber <= 75) return '师友亲属、和合与会见';
  if (signNumber <= 85) return '所观人、求觅与疑事';
  if (signNumber <= 98) return '佛事、资生与有所求';
  if (signNumber <= 101) return '所失之物';
  if (signNumber <= 115) return '离厄、去住、向处与游路';
  if (signNumber <= 122) return '君民与国土';
  if (signNumber <= 144) return '避难、住处、怪异、梦与障乱';
  if (signNumber <= 160) return '病患、医药与疗治';
  if (signNumber <= 171) return '过去世来处';
  return '未来世去处';
}
