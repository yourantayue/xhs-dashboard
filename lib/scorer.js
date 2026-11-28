/**
 * 爆款分计算
 *
 * 思路：不同量级的互动数直接比较没意义（100 赞和 10 万赞）。
 * 用对数刻度压平长尾，再映射到 0-100 分，保证可解释、可比。
 *
 * 权重设计：收藏 > 评论 > 分享 > 点赞
 * 理由：点赞是低成本行为，收藏代表"有用到想回看"，评论代表"有话说"，
 * 分享代表"愿意传播"。做内容选品时，后三者比点赞更能反映内容质量。
 */

const WEIGHTS = {
  liked: 1,
  collected: 3,
  comment: 5,
  share: 8,
};

// 加权互动达到该值时约等于 100 分
// 校准依据：1 万赞 + 3 千收藏这一档，对应真实小红书里的中上水平，应落在 75 分附近
const CEILING = 2000000;

export function engagementOf(note) {
  return (
    (note.liked || 0) * WEIGHTS.liked +
    (note.collected || 0) * WEIGHTS.collected +
    (note.comment || 0) * WEIGHTS.comment +
    (note.share || 0) * WEIGHTS.share
  );
}

export function scoreOf(note) {
  const e = engagementOf(note);
  if (e <= 0) return 0;
  const raw = (Math.log10(1 + e) / Math.log10(1 + CEILING)) * 100;
  return Math.round(Math.min(100, raw) * 10) / 10;
}

export function gradeOf(score) {
  if (score >= 80) return { key: "viral", label: "爆款", tone: "hot" };
  if (score >= 65) return { key: "potential", label: "潜力", tone: "warm" };
  if (score >= 45) return { key: "normal", label: "普通", tone: "plain" };
  return { key: "cold", label: "低效", tone: "cold" };
}

/** 从历史快照算增长速度（每小时新增互动） */
export function velocityOf(note) {
  const snaps = Array.isArray(note.snapshots) ? note.snapshots : [];
  if (snaps.length < 2) return null;
  const first = snaps[0];
  const last = snaps[snaps.length - 1];
  const hours = (new Date(last.at) - new Date(first.at)) / 3600000;
  if (!(hours > 0)) return null;
  const delta =
    (last.liked || 0) - (first.liked || 0) +
    ((last.collected || 0) - (first.collected || 0)) * 3 +
    ((last.comment || 0) - (first.comment || 0)) * 5;
  return Math.round((delta / hours) * 10) / 10;
}

/**
 * 编辑规则：判断一条笔记是否值得进库
 * 用户可以在「任务设置」里替换成自己的行业黑名单
 */
const DEFAULT_BLOCK = [
  "抽奖", "福利", "广告", "招聘", "代运营", "刷单", "兼职日结",
  "课程报名", "加微信", "私信领取", "免费送",
];

export function passesRules(note, blockList = DEFAULT_BLOCK) {
  const text = `${note.title || ""} ${note.desc || ""}`;
  if (!text.trim()) return false;
  return !blockList.some((w) => w && text.includes(w));
}

export function decorate(note) {
  const score = scoreOf(note);
  const grade = gradeOf(score);
  return {
    ...note,
    score,
    grade: grade.label,
    gradeKey: grade.key,
    tone: grade.tone,
    engagement: engagementOf(note),
    velocity: velocityOf(note),
  };
}
