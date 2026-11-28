/**
 * 演示数据
 *
 * 用于首次启动时让页面有内容可看，全部标记为 demo。
 * 配置 TikHub API Key 并点「立即采集」后，真实数据会追加进来。
 */

const iso = (daysAgo, hour = 10) => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

const mk = (o) => ({
  id: `demo-${o.id}`,
  type: "normal",
  avatar: "",
  cover: "",
  url: "",
  collectedAt: iso(o.days, o.hour ?? 10),
  updatedAt: iso(o.days, o.hour ?? 10),
  source: "demo",
  snapshots: o.snapshots || [],
  ...o,
});

export function demoNotes() {
  return [
    mk({
      id: 1, days: 0, hour: 9,
      title: "做小红书 3 个月，我把 0 到 1 万的完整路径写成了一张图",
      desc: "从定位、选题、封面到发布时间，每一步我都标了具体阈值。新手最容易踩的坑是第一天就想着涨粉，其实前 20 篇的作用是让系统认识你。",
      author: "运营笔记簿", keyword: "小红书起号",
      liked: 28400, collected: 19200, comment: 1860, share: 4200,
      snapshots: [
        { at: iso(2, 9), liked: 15200, collected: 9800, comment: 900 },
        { at: iso(0, 9), liked: 28400, collected: 19200, comment: 1860 },
      ],
    }),
    mk({
      id: 2, days: 0, hour: 14,
      title: "封面决定 80% 的点击：我测试了 60 组封面后的结论",
      desc: "同一篇内容换封面，点击率差 4.7 倍。三个结论：大字要比你以为的大两号、留白比塞满好、人脸比纯文字高 30%。",
      author: "小林做内容", keyword: "小红书爆款",
      liked: 18600, collected: 14300, comment: 920, share: 2100,
      snapshots: [
        { at: iso(1, 14), liked: 9400, collected: 7200, comment: 480 },
        { at: iso(0, 14), liked: 18600, collected: 14300, comment: 920 },
      ],
    }),
    mk({
      id: 3, days: 0, hour: 18,
      title: "被限流了 3 次后，我终于搞懂了小红书的流量池机制",
      desc: "不是玄学。每篇笔记先给 200 曝光，数据达标才进下一个池。我把四个关键指标达标线整理成了表格，对照自查就行。",
      author: "阿May的复盘", keyword: "小红书运营",
      liked: 12800, collected: 11500, comment: 1420, share: 1860,
      snapshots: [{ at: iso(0, 18), liked: 12800, collected: 11500, comment: 1420 }],
    }),
    mk({
      id: 4, days: 1, hour: 11,
      title: "小红书选题不用愁：我用这套方法每周出 20 个选题",
      desc: "三联法：搜索下拉词 + 同类爆款评论区 + 自己的失败笔记。评论区是最被低估的选题库，用户会直接说他们想看什么。",
      author: "选题实验室", keyword: "小红书选题",
      liked: 9600, collected: 8700, comment: 680, share: 1240,
      snapshots: [{ at: iso(1, 11), liked: 9600, collected: 8700, comment: 680 }],
    }),
    mk({
      id: 5, days: 1, hour: 20,
      title: "一篇笔记带来 47 个咨询，我复盘了它的转化结构",
      desc: "爆款不等于能变现。这篇的转化率高，是因为正文第三段埋了明确的行动指令，评论区前 20 条都在回答「怎么联系」。",
      author: "变现观察", keyword: "小红书变现",
      liked: 7400, collected: 6300, comment: 1520, share: 890,
      snapshots: [{ at: iso(1, 20), liked: 7400, collected: 6300, comment: 1520 }],
    }),
    mk({
      id: 6, days: 2, hour: 10,
      title: "涨粉慢不是内容差，是你没做「账号人格」",
      desc: "同一个赛道，有人 3 个月 5 万粉，有人一年 2000 粉。差别在于用户记不记得住你是谁。三条建立人格的具体做法。",
      author: "人格化运营", keyword: "小红书涨粉",
      liked: 6200, collected: 5100, comment: 430, share: 760,
      snapshots: [{ at: iso(2, 10), liked: 6200, collected: 5100, comment: 430 }],
    }),
    mk({
      id: 7, days: 2, hour: 16,
      title: "小红书笔记的黄金发布时间，我拉了 500 篇数据",
      desc: "结论和你想的不一样：不是晚上 8 点，而是晚上 9:40 之后。原因是这个点竞争笔记少，初始流量池更容易跑出来。",
      author: "数据派阿哲", keyword: "小红书运营",
      liked: 4800, collected: 4100, comment: 380, share: 620,
      snapshots: [{ at: iso(2, 16), liked: 4800, collected: 4100, comment: 380 }],
    }),
    mk({
      id: 8, days: 3, hour: 12, type: "video",
      title: "3 分钟讲完小红书从 0 到 1 的完整流程",
      desc: "视频版，适合不想看长文的朋友。重点讲了账号定位和前三篇怎么发。",
      author: "小周讲运营", keyword: "小红书起号",
      liked: 3600, collected: 2400, comment: 260, share: 480,
      snapshots: [{ at: iso(3, 12), liked: 3600, collected: 2400, comment: 260 }],
    }),
    mk({
      id: 9, days: 3, hour: 19,
      title: "别再用这些封面模板了，审美疲劳已经很严重",
      desc: "三年前好用的模板，现在点击率掉了一半。列举五种正在失效的封面类型，以及替代方向。",
      author: "视觉笔记", keyword: "小红书爆款",
      liked: 2400, collected: 2800, comment: 320, share: 410,
      snapshots: [{ at: iso(3, 19), liked: 2400, collected: 2800, comment: 320 }],
    }),
    mk({
      id: 10, days: 4, hour: 15,
      title: "我帮 12 个账号做过诊断，问题都出在同一处",
      desc: "不是内容不行，是「人设和目标用户不匹配」。举三个真实案例说明怎么判断错位。",
      author: "账号诊断室", keyword: "小红书运营",
      liked: 1800, collected: 1600, comment: 210, share: 260,
      snapshots: [{ at: iso(4, 15), liked: 1800, collected: 1600, comment: 210 }],
    }),
  ];
}

export function demoSuggestions() {
  return [
    {
      keyword: "小红书运营",
      suggestions: [
        "小红书运营是做什么的", "小红书运营工资一般多少", "小红书运营入门",
        "小红书运营每天做什么", "小红书运营和抖音运营区别", "小红书运营面试问题",
      ],
    },
    {
      keyword: "小红书起号",
      suggestions: [
        "小红书起号第一周发什么", "小红书起号需要养号吗", "小红书起号要多久",
        "小红书起号避坑", "小红书起号失败案例", "小红书起号新号流量扶持",
      ],
    },
    {
      keyword: "小红书爆款",
      suggestions: [
        "小红书爆款笔记怎么写", "小红书爆款标题公式", "小红书爆款封面怎么做",
        "小红书爆款笔记的共同点", "小红书爆款选题哪里找",
      ],
    },
  ];
}

export function demoScripts() {
  return {
    titles: [
      "我做了 X 个月，把完整路径写成了一张图",
      "关于 XX，我拉了 N 篇数据后发现",
      "被限流 N 次后，我终于搞懂了 XX",
      "别再用 XX 了，XX 已经很严重",
      "帮 N 个账号做过诊断，问题都出在同一处",
    ],
    hooks: [
      "先说结论，可能会得罪人：",
      "如果你也在 XX，这条能帮你省三个月。",
      "我原来也以为是玄学，直到我自己测了一遍。",
      "这篇不是教程，是我的踩坑记录。",
    ],
    sellingPoints: [
      "所有结论都有数据来源，不是感觉",
      "给出具体阈值，不说「要注重质量」这种空话",
      "包含失败案例，不只是成功经验",
      "可直接对照自查，不需要额外工具",
    ],
  };
}
