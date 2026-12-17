export const sourceEdition = {
  title: '《占察善恶业报经》卷上',
  translator: '天竺三藏菩提灯译',
  collection: '大正新脩大藏经 第十七册 No.839（CBETA 电子版）',
  url: 'https://dlbs.liberal.ntu.edu.tw/BDLM/sutra/html/T17/T17n0839.htm',
  retrievedAt: '2026-10-08',
} as const;

export const sourceNotes = {
  shape: '《占察善恶业报经》卷上明确写出木轮短小、中央方平、两端渐斜，并分别说明十轮、三轮、六轮。',
  ritual: '礼拜、供养、称名、乞请的逐步说明参照经文与梦参法师《地藏占察木轮简要修持规则》；此为后世讲解，不与经文原句混写。',
  game: '线上起轮由程序随机生成；轮体动画、概率显示和轮相词义小注属于网站功能，不是经文原文，也不对宗教感应作保证。',
} as const;

export const sources = [
  { title: '《占察善恶业报经》站内全文（隋 · 菩提灯译）', kind: '经文原典 · 经文库', href: '/texts/zhancha-sutra.md', note: '底本为 CBETA T0839。站内经文库可按章阅读与搜索；轮相、形制与前行以此为第一依据。' },
  { title: '《占察善恶业报经行法》站内全文（明 · 智旭集）', kind: '忏法行仪 · 经文库', href: '/texts/zhancha-xingfa.md', note: '底本为 CBETA X74n1485。十科忏仪与附占轮相法，用于分清单次占察与长期占察忏。' },
  { title: '《占察善恶业报经讲记》站内全文（梦参老和尚讲述）', kind: '近现代讲记 · 经文库', href: '/texts/zhancha-jiangji.md', note: '吴碧涛居士整理，源自般若文海电子书。讲记用于理解相应与不相应，不替代经文；转载条件以原出处为准。' },
  { title: '《占察善恶业报经》卷上｜CBETA 电子版（大正藏 T17, no.839）', kind: '经文原典', href: 'https://dlbs.liberal.ntu.edu.tw/BDLM/sutra/html/T17/T17n0839.htm', note: '木轮形制、十九枚分组、占察前仪轨、六枚三掷规则及一百八十九条轮相的主校本。经文转为简体用于学习，引用段落与后代说明明确分层。' },
  { title: '《占察善恶业报经》全文镜像', kind: '交叉核对', href: 'https://www.bookgb.bfnn.org/books2/1263.htm', note: '用于交叉核对形制、轮相与经文条目。' },
  { title: '占察轮实物照片（十九枚三组）', kind: '形制与配色参照', href: '/images/real-wheels.jpg', note: '左六枚第三组数字轮，中十枚第一组十善十恶轮，右三枚第二组身口意轮。形制合经（短粗、中段方平、两端收尖），涂色为现代一款：深红木黄字、第二组绿线黑刻。经文未定涂色；本站模型从弘一法师提倡、梦参讲记所述其轮款：浅色香木、善红恶黑。' },
  { title: '梦参法师《地藏占察木轮简要修持规则》', kind: '后代仪轨讲解', href: 'https://www.lama.com.tw/content/edu/data.aspx?id=3684', note: '解释礼拜、供养、说明所观、称名、乞请和两类常见使用方式；后代祈请范文不冒称为经文原句。' },
  { title: '蕅益智旭《占察善恶业报经行法》卷一', kind: '忏法仪轨', href: 'https://tripitaka.zensoul.org/X/X1485/1', note: '用于说明占察忏与单次占察的不同次第，包括忏前先察初轮、七日后每日清晨以第二轮三掷求三业纯善相。' },
  { title: '灵隐寺｜圆照法师宣说《占察善恶业报经》', kind: '佛教机构讲解', href: 'https://www.lingyinsi.org/detail_13626.html', note: '法门背景、修行语境与避免投机的提醒。' },
];
