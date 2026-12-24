import { GLOBAL_CONTEXT, KNOWLEDGE_ENTRIES, KNOWLEDGE_VERSION } from "./knowledge.ts";

const SYNONYMS: Record<string, string[]> = {
  "卫生间": ["厕所", "公厕", "智慧厕所"], "洗手间": ["厕所", "公厕"],
  "买票": ["票务", "售票处", "门票"], "取票": ["售票处", "网络取票"],
  "吃饭": ["餐饮", "餐厅", "小吃", "知味小厨", "山野餐厅"],
  "住宿": ["酒店", "帐篷", "野舍"], "住一晚": ["酒店", "两日游", "帐篷"],
  "小孩": ["儿童", "亲子"], "老人": ["长者", "体力", "索道"],
  "高铁": ["大理站", "交通"], "火车站": ["大理站", "交通"], "飞机": ["机场", "交通"],
  "怎么去": ["交通", "路线"], "怎么玩": ["路线", "一日游", "二日游"],
  "爬山": ["登山", "问仙峰"], "山顶": ["问仙峰", "观云台"],
  "看日出": ["日出", "观云台"], "漂流": ["听涛谷", "水上项目"],
  "几点": ["开放时间", "营业时间"], "开放": ["开放时间", "营业时间"],
  "多少钱": ["价格", "票价", "收费"], "菜单": ["餐饮", "价格"],
  "丢东西": ["失物", "售票处"], "走丢": ["走失", "寻人", "广播中心"],
};

function normalize(value: string) {
  return value.toLowerCase().replace(/[\s，。！？、；：,.!?;:（）()“”"'《》<>/\\·—–_-]+/g, "");
}

function queryTerms(question: string) {
  const normalized = normalize(question);
  const terms = new Set<string>();
  if (normalized.length >= 2) terms.add(normalized);
  for (let size = 2; size <= Math.min(5, normalized.length); size++) {
    for (let i = 0; i <= normalized.length - size; i++) terms.add(normalized.slice(i, i + size));
  }
  for (const [trigger, related] of Object.entries(SYNONYMS)) {
    if (normalized.includes(normalize(trigger))) for (const term of related) terms.add(normalize(term));
  }
  return [...terms].filter((term) => term.length >= 2);
}

export type KnowledgeSource = { id: string; title: string; category: string; status: string; source: string };

export function retrieveKnowledge(question: string, limit = 4) {
  const normalizedQuestion = normalize(question);
  const terms = queryTerms(question);
  const ranked = KNOWLEDGE_ENTRIES.map((entry) => {
    const title = normalize(entry.title);
    const aliases = normalize(entry.aliases);
    const haystack = normalize(`${entry.title}\n${entry.aliases}\n${entry.category}\n${entry.content}`);
    let score = 0;
    if (title && normalizedQuestion.includes(title)) score += 60;
    if (aliases && terms.some((term) => aliases.includes(term))) score += 18;
    for (const term of terms) {
      if (!haystack.includes(term)) continue;
      score += term.length >= 5 ? 8 : term.length >= 3 ? 3 : 1;
      if (title.includes(term)) score += 8;
      if (aliases.includes(term)) score += 5;
    }
    return { entry, score };
  }).filter((item) => item.score >= 4).sort((a, b) => b.score - a.score || a.entry.id.localeCompare(b.entry.id));

  const selected = ranked.slice(0, limit).map(({ entry }) => entry);
  return {
    version: KNOWLEDGE_VERSION,
    context: selected.length ? `${GLOBAL_CONTEXT}\n\n${selected.map((e) => `[${e.id}] ${e.content}`).join("\n\n")}` : GLOBAL_CONTEXT,
    sources: selected.map(({ id, title, category, status, source }): KnowledgeSource => ({ id, title, category, status, source })),
    hasRelevantKnowledge: selected.length > 0,
  };
}
