"use client";

import { useEffect, useMemo, useState } from "react";

type Product = {
  id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  sales: number;
  status: "在售" | "已下架";
  tone: string;
};

const initialProducts: Product[] = [
  { id: "SKU-240701", name: "夏日冰感防晒衣", category: "服饰", price: 189, stock: 86, sales: 1248, status: "在售", tone: "peach" },
  { id: "SKU-240702", name: "轻盈云朵托特包", category: "箱包", price: 259, stock: 42, sales: 896, status: "在售", tone: "blue" },
  { id: "SKU-240703", name: "氨基酸净透洁面", category: "护肤", price: 119, stock: 0, sales: 2156, status: "已下架", tone: "mint" },
  { id: "SKU-240704", name: "复古方框太阳镜", category: "配饰", price: 139, stock: 125, sales: 632, status: "在售", tone: "violet" },
  { id: "SKU-240705", name: "香氛护手霜礼盒", category: "个护", price: 168, stock: 18, sales: 1450, status: "已下架", tone: "rose" },
];

const noteSeeds = [
  { rank: 1, title: "黄黑皮也能穿的夏日显白公式", author: "柚子气泡水", category: "穿搭", likes: "8.6万", saves: "3.2万", score: 98.6, tag: "爆发" },
  { rank: 2, title: "把海边的风穿在身上｜度假感穿搭", author: "小岛日记", category: "穿搭", likes: "7.9万", saves: "2.8万", score: 96.4, tag: "爆发" },
  { rank: 3, title: "通勤包里装什么？极简女孩的一天", author: "Momo的衣橱", category: "箱包", likes: "6.3万", saves: "2.5万", score: 94.8, tag: "上升" },
  { rank: 4, title: "敏感肌空瓶记：真正会回购的5样", author: "栗子酱", category: "护肤", likes: "5.8万", saves: "3.7万", score: 93.2, tag: "上升" },
  { rank: 5, title: "百元墨镜也能戴出高级感", author: "七七不迟到", category: "配饰", likes: "4.9万", saves: "1.9万", score: 90.5, tag: "稳定" },
  { rank: 6, title: "夏天不脱妆的小心机都在这里", author: "桃桃实验室", category: "美妆", likes: "4.4万", saves: "2.1万", score: 89.1, tag: "稳定" },
  { rank: 7, title: "租房也能拥有的治愈系香气", author: "晚风收藏家", category: "家居", likes: "3.9万", saves: "1.8万", score: 87.7, tag: "上升" },
  { rank: 8, title: "一周轻食不重样，打工人收藏", author: "吃饭研究所", category: "美食", likes: "3.6万", saves: "2.9万", score: 86.3, tag: "稳定" },
  { rank: 9, title: "我的低成本精致生活清单", author: "慢慢生活", category: "生活方式", likes: "3.2万", saves: "1.6万", score: 84.9, tag: "稳定" },
  { rank: 10, title: "周末48小时江南小城路线", author: "野生旅行菌", category: "旅行", likes: "2.8万", saves: "2.2万", score: 83.5, tag: "新入榜" },
];

type Note = (typeof noteSeeds)[number] & { url: string };
const notes: Note[] = noteSeeds.map((note) => ({
  ...note,
  url: `https://www.xiaohongshu.com/search_result?keyword=${encodeURIComponent(note.title)}`,
}));

const categories = ["全部", "游戏", "穿搭", "箱包", "护肤", "配饰", "美妆", "家居", "美食", "生活方式", "旅行"];

const hotWords = [
  { word: "FPS", track: "游戏", frequency: 32680, heat: 99.1, growth: 48.7, level: "高频", related: 1862 },
  { word: "射击游戏", track: "游戏", frequency: 30140, heat: 98.4, growth: 45.3, level: "高频", related: 1648 },
  { word: "瓦陪", track: "游戏", frequency: 21860, heat: 95.6, growth: 72.8, level: "高频", related: 1186 },
  { word: "夏日显白", track: "穿搭", frequency: 28640, heat: 98.7, growth: 42.6, level: "高频", related: 1280 },
  { word: "黄黑皮友好", track: "美妆", frequency: 24190, heat: 96.2, growth: 38.4, level: "高频", related: 986 },
  { word: "通勤松弛感", track: "穿搭", frequency: 19860, heat: 94.8, growth: 56.9, level: "高频", related: 764 },
  { word: "敏感肌空瓶", track: "护肤", frequency: 17620, heat: 92.5, growth: 31.7, level: "高频", related: 691 },
  { word: "低成本精致", track: "生活方式", frequency: 14980, heat: 90.1, growth: 67.3, level: "中频", related: 548 },
  { word: "云朵包", track: "箱包", frequency: 12740, heat: 88.6, growth: 29.8, level: "中频", related: 426 },
  { word: "治愈系香气", track: "家居", frequency: 11580, heat: 86.9, growth: 44.2, level: "中频", related: 391 },
  { word: "周末微度假", track: "旅行", frequency: 10620, heat: 85.3, growth: 51.6, level: "中频", related: 365 },
];
type HotWord = (typeof hotWords)[number];
type Rule = {
  id?: number;
  name: string;
  rule_type: string;
  keywords: string;
  track: string;
  result_limit: number;
  min_heat: number;
  min_frequency: number;
  schedule_time: string;
  enabled: boolean | number;
};
const emptyRule: Rule = { name: "", rule_type: "keyword_notes", keywords: "", track: "全部", result_limit: 10, min_heat: 80, min_frequency: 5000, schedule_time: "09:00", enabled: true };
type DataSource = {
  name: string;
  notes_api_url: string;
  keywords_api_url: string;
  api_token: string;
  enabled: boolean;
  last_test_status?: string;
  last_test_message?: string;
  last_test_at?: string;
};
const emptySource: DataSource = { name: "小红书授权数据源", notes_api_url: "", keywords_api_url: "", api_token: "", enabled: true };

type TrackedKeyword = "FPS" | "射击游戏" | "瓦陪";
const gamingTitles: Record<TrackedKeyword, string[]> = {
  FPS: ["FPS 新手三天快速上手设置","压枪稳到离谱的灵敏度分享","高帧率真的会影响枪法吗","适合女生入坑的 FPS 游戏清单","从零开始练枪的每日训练表","职业选手都在用的准星设置","低配置电脑的帧数优化技巧","FPS 耳机脚步声实测对比","键鼠玩家必须改掉的五个习惯","本周最值得玩的 FPS 新作"],
  射击游戏: ["近期最上头的射击游戏盘点","多人射击游戏开黑快乐加倍","零氪也能玩爽的射击游戏推荐","射击游戏画质与流畅度怎么选","手柄玩射击游戏的辅助瞄准技巧","女生友好的射击游戏入坑指南","战术射击和竞技射击怎么选","手机射击游戏操作布局分享","被低估的国产射击游戏","2026 射击游戏期待榜"],
  瓦陪: ["第一次点瓦陪是什么体验","高情商瓦陪都这样带气氛","瓦陪上分局真实记录","新手怎么挑靠谱瓦陪","瓦陪沟通不尴尬的小技巧","不同价位瓦陪体验对比","和瓦陪开黑的快乐瞬间","瓦陪接单前要准备什么","技术型瓦陪训练日常","本周高热瓦陪话题盘点"],
};

const gamingNotes = (keyword: TrackedKeyword): Note[] =>
  gamingTitles[keyword].map((title, index) => ({
    rank: index + 1,
    title,
    author: ["枪线研究所", "阿K练枪日记", "帧数玩家", "柚子开黑", "准星实验室"][index % 5],
    category: "游戏",
    likes: `${(8.9 - index * .55).toFixed(1)}万`,
    saves: `${(3.7 - index * .25).toFixed(1)}万`,
    score: Number((99.2 - index * 1.55).toFixed(1)),
    tag: index < 2 ? "爆发" : index < 6 ? "上升" : "稳定",
    url: `https://www.xiaohongshu.com/search_result?keyword=${encodeURIComponent(`${keyword} ${title}`)}`,
  }));

export default function Home() {
  const [active, setActive] = useState<"overview" | "products" | "notes" | "keywords" | "rules" | "source">("overview");
  const [products, setProducts] = useState(initialProducts);
  const [category, setCategory] = useState("全部");
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [noteRows, setNoteRows] = useState<Note[]>(notes);
  const [dataSource, setDataSource] = useState<"演示数据" | "授权接口">("演示数据");
  const [wordTrack, setWordTrack] = useState("全部");
  const [wordQuery, setWordQuery] = useState("");
  const [hotWordRows, setHotWordRows] = useState<HotWord[]>(hotWords);
  const [selectedKeyword, setSelectedKeyword] = useState<TrackedKeyword>("FPS");
  const [keywordNoteRows, setKeywordNoteRows] = useState<Note[]>(gamingNotes("FPS"));
  const [rules, setRules] = useState<Rule[]>([]);
  const [ruleDraft, setRuleDraft] = useState<Rule>(emptyRule);
  const [editingRule, setEditingRule] = useState<number | null>(null);
  const [savingRule, setSavingRule] = useState(false);
  const [source, setSource] = useState<DataSource>(emptySource);
  const [savingSource, setSavingSource] = useState(false);
  const [testingSource, setTestingSource] = useState(false);

  const loadNotes = async () => {
    try {
      const response = await fetch("/api/notes");
      const payload = await response.json() as { notes?: Array<Record<string, unknown>> };
      if (payload.notes?.length) {
        setNoteRows(payload.notes.map((note) => ({
          rank: Number(note.rank),
          title: String(note.title),
          author: String(note.author),
          category: String(note.track),
          likes: Number(note.likes).toLocaleString("zh-CN"),
          saves: Number(note.saves).toLocaleString("zh-CN"),
          score: Number(note.score),
          tag: "已归档",
          url: String(note.note_url),
        })));
        setDataSource("授权接口");
      }
    } catch {
      setDataSource("演示数据");
    }
  };

  const loadKeywords = async () => {
    try {
      const response = await fetch("/api/keywords");
      const payload = await response.json() as { keywords?: Array<Record<string, unknown>> };
      if (payload.keywords?.length) {
        setHotWordRows(payload.keywords.map((item) => ({
          word: String(item.keyword),
          track: String(item.track),
          frequency: Number(item.frequency),
          heat: Number(item.heat),
          growth: Number(item.growth),
          level: String(item.level),
          related: Number(item.related_notes),
        })));
        setDataSource("授权接口");
      }
    } catch {
      // Keep the clearly labeled demonstration set until an authorized source is configured.
    }
  };

  const loadRules = async () => {
    try {
      const response = await fetch("/api/rules");
      const payload = await response.json() as { rules?: Rule[] };
      setRules(payload.rules ?? []);
    } catch {
      showToast("采集规则暂时无法加载");
    }
  };

  const loadSource = async () => {
    try {
      const response = await fetch("/api/data-source");
      const payload = await response.json() as { source?: Record<string, unknown> | null };
      if (payload.source) {
        setSource({
          name: String(payload.source.name || "小红书授权数据源"),
          notes_api_url: String(payload.source.notes_api_url || ""),
          keywords_api_url: String(payload.source.keywords_api_url || ""),
          api_token: String(payload.source.api_token || "••••••••"),
          enabled: Boolean(payload.source.enabled),
          last_test_status: String(payload.source.last_test_status || "untested"),
          last_test_message: String(payload.source.last_test_message || ""),
          last_test_at: payload.source.last_test_at ? String(payload.source.last_test_at) : undefined,
        });
      }
    } catch {
      showToast("数据源配置暂时无法加载");
    }
  };

  useEffect(() => {
    void loadNotes();
    void loadKeywords();
    void loadRules();
    void loadSource();
  }, []);

  const saveSource = async () => {
    if (!source.notes_api_url || !source.api_token) {
      showToast("请填写笔记接口和访问令牌");
      return;
    }
    setSavingSource(true);
    try {
      const response = await fetch("/api/data-source", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(source) });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        showToast(result.error || "数据源保存失败");
        return;
      }
      await loadSource();
      showToast("数据源配置已保存");
    } finally {
      setSavingSource(false);
    }
  };

  const testSource = async () => {
    setTestingSource(true);
    try {
      const response = await fetch("/api/data-source/test", { method: "POST" });
      const result = await response.json() as { message?: string };
      showToast(result.message || (response.ok ? "连接成功" : "连接失败"));
      await loadSource();
    } finally {
      setTestingSource(false);
    }
  };

  const saveRule = async () => {
    if (!ruleDraft.name.trim()) {
      showToast("请填写规则名称");
      return;
    }
    if (ruleDraft.rule_type === "keyword_notes" && !ruleDraft.keywords.trim()) {
      showToast("关键词笔记规则至少需要一个关键词");
      return;
    }
    setSavingRule(true);
    try {
      const target = editingRule ? `/api/rules/${editingRule}` : "/api/rules";
      await fetch(target, { method: editingRule ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ruleDraft) });
      await loadRules();
      setRuleDraft(emptyRule);
      setEditingRule(null);
      showToast(editingRule ? "采集规则已更新" : "采集规则已新增");
    } finally {
      setSavingRule(false);
    }
  };

  const editRule = (rule: Rule) => {
    setEditingRule(rule.id ?? null);
    setRuleDraft({ ...rule, enabled: Boolean(rule.enabled) });
  };

  const toggleRule = async (rule: Rule) => {
    await fetch(`/api/rules/${rule.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...rule, enabled: !Boolean(rule.enabled) }) });
    await loadRules();
  };

  const deleteRule = async (rule: Rule) => {
    await fetch(`/api/rules/${rule.id}`, { method: "DELETE" });
    await loadRules();
    showToast("采集规则已删除");
  };

  useEffect(() => {
    const loadKeywordNotes = async () => {
      try {
        const response = await fetch(`/api/keyword-notes?keyword=${encodeURIComponent(selectedKeyword)}`);
        const payload = await response.json() as { notes?: Array<Record<string, unknown>> };
        if (payload.notes?.length) {
          setKeywordNoteRows(payload.notes.map((note) => ({
            rank: Number(note.rank),
            title: String(note.title),
            author: String(note.author),
            category: "游戏",
            likes: Number(note.likes).toLocaleString("zh-CN"),
            saves: Number(note.saves).toLocaleString("zh-CN"),
            score: Number(note.score),
            tag: "已归档",
            url: String(note.note_url),
          })));
          return;
        }
      } catch {
        // Keep the demonstration list until the authorized source returns records.
      }
      setKeywordNoteRows(gamingNotes(selectedKeyword));
    };
    void loadKeywordNotes();
  }, [selectedKeyword]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2200);
  };

  const toggleProduct = (id: string) => {
    setProducts((current) =>
      current.map((product) =>
        product.id === id
          ? { ...product, status: product.status === "在售" ? "已下架" : "在售" }
          : product,
      ),
    );
    const target = products.find((product) => product.id === id);
    showToast(`${target?.name}已${target?.status === "在售" ? "下架" : "上架"}`);
  };

  const runSync = async () => {
    setSyncing(true);
    try {
      const response = await fetch("/api/sync", { method: "POST" });
      const result = await response.json() as { ok: boolean; count?: number; status?: string };
      if (result.ok) {
        await loadNotes();
        await loadKeywords();
        showToast(`已完成昨日榜单归档，共 ${result.count ?? 0} 条`);
      } else if (result.status === "waiting_for_api") {
        showToast("定时任务已就绪，等待配置授权数据接口");
      } else {
        showToast("本次同步未完成，请检查数据接口");
      }
    } catch {
      showToast("同步服务暂时不可用");
    } finally {
      setSyncing(false);
    }
  };

  const filteredNotes = useMemo(
    () =>
      noteRows.filter(
        (note) =>
          (category === "全部" || note.category === category) &&
          (note.title.includes(query) || note.author.includes(query)),
      ),
    [category, query, noteRows],
  );

  const filteredWords = useMemo(
    () => hotWordRows.filter((item) =>
      (wordTrack === "全部" || item.track === wordTrack) &&
      item.word.includes(wordQuery),
    ),
    [wordTrack, wordQuery, hotWordRows],
  );

  const nav = [
    { key: "overview" as const, icon: "⌂", label: "工作台" },
    { key: "products" as const, icon: "▣", label: "商品管理" },
    { key: "notes" as const, icon: "✦", label: "热门笔记" },
    { key: "keywords" as const, icon: "⌁", label: "热词雷达" },
    { key: "rules" as const, icon: "⚙", label: "采集规则" },
    { key: "source" as const, icon: "⌘", label: "数据源配置" },
  ];

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">小</span>
          <div><strong>小红管家</strong><small>内容电商工作台</small></div>
        </div>
        <nav>
          <p className="nav-title">运营中心</p>
          {nav.map((item) => (
            <button key={item.key} className={active === item.key ? "nav-item active" : "nav-item"} onClick={() => setActive(item.key)}>
              <span>{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="mini-card"><span className="pulse" /><div><strong>自动任务运行中</strong><small>每天 09:00 采集昨日榜单</small></div></div>
          <button className="nav-item"><span>?</span>帮助中心</button>
          <div className="profile"><span className="avatar">L</span><div><strong>鹿岛商店</strong><small>运营账号</small></div><span>⋯</span></div>
        </div>
      </aside>

      <section className="content">
        <header className="topbar">
          <div><p className="eyebrow">MONDAY · JUL 27</p><h1>{active === "products" ? "商品管理" : active === "notes" ? "热门笔记" : active === "keywords" ? "热词雷达" : active === "rules" ? "采集规则" : active === "source" ? "数据源配置" : "早上好，今天也要稳稳增长"}</h1></div>
          <div className="header-actions"><button className="icon-btn">⌕</button><button className="icon-btn">♧<span className="notify" /></button><button className="primary" onClick={runSync}>{syncing ? "同步中…" : "↻ 立即同步"}</button></div>
        </header>

        {active === "overview" && (
          <>
            <section className="hero-grid">
              <div className="hero-card">
                <div><span className="status-pill"><i /> 今日数据已更新</span><h2>热门趋势，<br />一眼掌握。</h2><p>自动筛选高热笔记，按类型沉淀灵感，让每一次内容决策都有依据。</p><button onClick={() => setActive("notes")}>查看今日榜单 <span>→</span></button></div>
                <div className="trend-art"><div className="orbit o1" /><div className="orbit o2" /><div className="sun">TOP<br /><b>10</b></div><span className="spark s1">✦</span><span className="spark s2">✦</span></div>
              </div>
              <div className="task-card">
                <div className="section-head"><div><p className="eyebrow">AUTOMATION</p><h3>自动化任务</h3></div><span className="live">运行中</span></div>
                <div className="task-row"><span className="task-icon mint">↗</span><div><strong>热门笔记采集</strong><small>每天 09:00 自动执行</small></div><b>明天</b></div>
                <div className="task-row"><span className="task-icon lilac">▤</span><div><strong>分类 Top 10 归档</strong><small>统计前一天各赛道榜单</small></div><b>昨日</b></div>
                <div className="task-row"><span className="task-icon yellow">◫</span><div><strong>库存状态检查</strong><small>低库存自动提醒</small></div><b>09:30</b></div>
                <button className="text-btn">管理全部任务 →</button>
              </div>
            </section>

            <section className="metrics">
              <div className="metric"><span className="metric-icon red">♥</span><div><p>今日收录笔记</p><strong>128</strong><small className="up">↑ 18.5% <i>较昨日</i></small></div></div>
              <div className="metric"><span className="metric-icon blue">▥</span><div><p>覆盖内容类型</p><strong>10</strong><small>全部分类已更新</small></div></div>
              <div className="metric"><span className="metric-icon green">◉</span><div><p>在售商品</p><strong>{products.filter((p) => p.status === "在售").length}</strong><small className="up">↑ 2 <i>本周上新</i></small></div></div>
              <div className="metric"><span className="metric-icon orange">↗</span><div><p>平均热度指数</p><strong>91.6</strong><small className="up">↑ 6.2%</small></div></div>
            </section>

            <section className="panel">
              <div className="section-head"><div><p className="eyebrow">TRENDING NOW</p><h3>今日热门笔记</h3><p>基于互动量、增速与收藏价值综合排序</p></div><button className="outline" onClick={() => setActive("notes")}>查看完整榜单 →</button></div>
              <NoteTable rows={noteRows.slice(0, 5)} />
            </section>
          </>
        )}

        {active === "products" && (
          <section className="panel page-panel">
            <div className="section-head"><div><p className="eyebrow">PRODUCTS</p><h3>商品上下架</h3><p>统一查看库存与销售状态，快速调整店铺商品。</p></div><button className="primary" onClick={() => showToast("商品目录已同步")}>＋ 同步商品</button></div>
            <div className="product-grid">
              {products.map((product) => (
                <article className="product-card" key={product.id}>
                  <div className={`product-cover ${product.tone}`}><span>{product.category.slice(0, 1)}</span><em>{product.status}</em></div>
                  <div className="product-info"><small>{product.id}</small><h4>{product.name}</h4><div className="product-data"><b>¥{product.price}</b><span>库存 {product.stock}</span><span>已售 {product.sales}</span></div>
                    <button className={product.status === "在售" ? "danger-outline" : "success-btn"} disabled={product.stock === 0 && product.status === "已下架"} onClick={() => toggleProduct(product.id)}>{product.stock === 0 && product.status === "已下架" ? "库存不足" : product.status === "在售" ? "下架商品" : "重新上架"}</button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {active === "notes" && (
          <section className="panel page-panel">
            <div className="section-head"><div><p className="eyebrow">CONTENT INTELLIGENCE</p><h3>分类热门 Top 10</h3><p>每类自动保留热度最高的 10 条笔记，便于选题与复盘。</p></div><button className="primary" onClick={runSync}>{syncing ? "正在采集…" : "↻ 采集最新笔记"}</button></div>
            <div className="filterbar">
              <div className="search"><span>⌕</span><input aria-label="搜索笔记" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索标题或作者" /></div>
              <div className="tabs">{categories.map((item) => <button key={item} onClick={() => setCategory(item)} className={category === item ? "selected" : ""}>{item}</button>)}</div>
            </div>
            <div className="record-summary"><span>当前分类：<b>{category}</b></span><span>收录规则：昨日各赛道综合热度前 10</span><span>自动执行：每天 09:00</span><span>数据源：<b>{dataSource}</b></span></div>
            <NoteTable rows={filteredNotes} />
          </section>
        )}

        {active === "keywords" && (
          <section className="panel page-panel">
            <div className="section-head">
              <div><p className="eyebrow">KEYWORD RADAR</p><h3>站内中高频热词</h3><p>识别高频、高热度和快速增长词，为选题、标题与商品卖点提供参考。</p></div>
              <button className="primary" onClick={runSync}>{syncing ? "正在采集…" : "↻ 采集最新热词"}</button>
            </div>
            <div className="word-overview">
              <div><span>收录热词</span><strong>1,286</strong><small>昨日新增 96</small></div>
              <div><span>高频词</span><strong>328</strong><small>频次 ≥ 20,000</small></div>
              <div><span>中频词</span><strong>958</strong><small>频次 5,000–19,999</small></div>
              <div><span>增长最快</span><strong>+67.3%</strong><small>低成本精致</small></div>
            </div>
            <div className="filterbar">
              <div className="search"><span>⌕</span><input aria-label="搜索热词" value={wordQuery} onChange={(e) => setWordQuery(e.target.value)} placeholder="搜索关键词" /></div>
              <div className="tabs">{categories.map((item) => <button key={item} onClick={() => setWordTrack(item)} className={wordTrack === item ? "selected" : ""}>{item}</button>)}</div>
            </div>
            <div className="record-summary"><span>统计范围：<b>小红书站内</b></span><span>筛选标准：中高频且热度 ≥ 80</span><span>自动执行：每天 09:00</span><span>数据源：<b>{dataSource}</b></span></div>
            <div className="word-layout">
              <div className="word-cloud">
                <p className="eyebrow">TREND CLOUD</p>
                <h4>昨日热词云</h4>
                <div className="cloud-body">
                  {filteredWords.map((item, index) => (
                    <button key={item.word} className={`cloud-word cw${index % 5}`} onClick={() => item.word === "FPS" || item.word === "射击游戏" || item.word === "瓦陪" ? setSelectedKeyword(item.word) : window.open(`https://www.xiaohongshu.com/search_result?keyword=${encodeURIComponent(item.word)}`, "_blank")} style={{ fontSize: `${14 + (item.heat - 80) * .65}px` }}>{item.word}</button>
                  ))}
                </div>
                <small>词越大，综合热度越高 · 点击可查看站内搜索结果</small>
              </div>
              <div className="word-table-wrap">
                <table className="word-table">
                  <thead><tr><th>关键词</th><th>赛道</th><th>出现频次</th><th>热度</th><th>增速</th><th>相关笔记</th></tr></thead>
                  <tbody>{filteredWords.map((item) => (
                    <tr key={item.word}>
                      <td>{item.word === "FPS" || item.word === "射击游戏" || item.word === "瓦陪" ? <button className="word-select" onClick={() => setSelectedKeyword(item.word)}><strong>{item.word}</strong><span className={`freq-level ${item.level}`}>{item.level}</span></button> : <a href={`https://www.xiaohongshu.com/search_result?keyword=${encodeURIComponent(item.word)}`} target="_blank" rel="noopener noreferrer"><strong>{item.word}</strong><span className={`freq-level ${item.level}`}>{item.level}</span></a>}</td>
                      <td><span className="category-tag">{item.track}</span></td>
                      <td>{item.frequency.toLocaleString()}</td>
                      <td><div className="score"><b>{item.heat}</b><span><i style={{ width: `${item.heat}%` }} /></span></div></td>
                      <td><span className="growth">↑ {item.growth}%</span></td>
                      <td>{item.related.toLocaleString()} 篇</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
            <div className="keyword-notes">
              <div className="section-head">
                <div><p className="eyebrow">KEYWORD TOP 10</p><h3>关键词热门笔记</h3><p>统计前一天包含指定关键词、综合热度最高的 10 条笔记。</p></div>
                <div className="keyword-switch">
                  <button className={selectedKeyword === "FPS" ? "selected" : ""} onClick={() => setSelectedKeyword("FPS")}>FPS</button>
                  <button className={selectedKeyword === "射击游戏" ? "selected" : ""} onClick={() => setSelectedKeyword("射击游戏")}>射击游戏</button>
                  <button className={selectedKeyword === "瓦陪" ? "selected" : ""} onClick={() => setSelectedKeyword("瓦陪")}>瓦陪</button>
                </div>
              </div>
              <NoteTable rows={keywordNoteRows} />
            </div>
          </section>
        )}

        {active === "rules" && (
          <section className="panel page-panel">
            <div className="section-head">
              <div><p className="eyebrow">COLLECTION RULES</p><h3>动态采集规则</h3><p>配置多条独立规则；启用后，定时任务会按规则中的关键词和数量执行。</p></div>
              <span className="live">{rules.filter((rule) => Boolean(rule.enabled)).length} 条运行中</span>
            </div>
            <div className="rule-editor">
              <div className="editor-title"><strong>{editingRule ? "编辑规则" : "新增规则"}</strong><small>带 * 为必填项</small></div>
              <div className="rule-form">
                <label><span>规则名称 *</span><input value={ruleDraft.name} onChange={(e) => setRuleDraft({ ...ruleDraft, name: e.target.value })} placeholder="例如：游戏关键词日报" /></label>
                <label><span>采集类型 *</span><select value={ruleDraft.rule_type} onChange={(e) => setRuleDraft({ ...ruleDraft, rule_type: e.target.value })}><option value="keyword_notes">关键词热门笔记</option><option value="track_notes">赛道热门笔记</option><option value="keywords">中高频热词</option></select></label>
                <label className="wide"><span>关键词（支持多条）{ruleDraft.rule_type === "keyword_notes" ? " *" : ""}</span><input value={ruleDraft.keywords} onChange={(e) => setRuleDraft({ ...ruleDraft, keywords: e.target.value })} placeholder="用逗号分隔，例如：FPS，射击游戏，瓦陪" /></label>
                <label><span>所属赛道</span><select value={ruleDraft.track} onChange={(e) => setRuleDraft({ ...ruleDraft, track: e.target.value })}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
                <label><span>每组采集数量</span><input type="number" min="1" max="50" value={ruleDraft.result_limit} onChange={(e) => setRuleDraft({ ...ruleDraft, result_limit: Number(e.target.value) })} /></label>
                <label><span>最低热度</span><input type="number" min="0" max="100" value={ruleDraft.min_heat} onChange={(e) => setRuleDraft({ ...ruleDraft, min_heat: Number(e.target.value) })} /></label>
                <label><span>最低频次</span><input type="number" min="0" value={ruleDraft.min_frequency} onChange={(e) => setRuleDraft({ ...ruleDraft, min_frequency: Number(e.target.value) })} /></label>
                <label><span>每日执行时间</span><input type="time" value={ruleDraft.schedule_time} onChange={(e) => setRuleDraft({ ...ruleDraft, schedule_time: e.target.value })} /></label>
              </div>
              <div className="editor-actions">
                {editingRule && <button className="outline" onClick={() => { setEditingRule(null); setRuleDraft(emptyRule); }}>取消编辑</button>}
                <button className="primary" disabled={savingRule} onClick={saveRule}>{savingRule ? "保存中…" : editingRule ? "保存修改" : "＋ 新增规则"}</button>
              </div>
            </div>
            <div className="rules-list">
              {rules.map((rule) => (
                <article className={`rule-card ${Boolean(rule.enabled) ? "" : "disabled"}`} key={rule.id}>
                  <div className="rule-main">
                    <span className={`rule-kind ${rule.rule_type}`}>{rule.rule_type === "keyword_notes" ? "笔记" : rule.rule_type === "track_notes" ? "赛道" : "热词"}</span>
                    <div><strong>{rule.name}</strong><small>{rule.keywords || `${rule.track}赛道`} · 每组 {rule.result_limit} 条</small></div>
                  </div>
                  <div className="rule-conditions"><span>热度 ≥ {rule.min_heat}</span><span>频次 ≥ {rule.min_frequency.toLocaleString()}</span><span>每天 {rule.schedule_time}</span></div>
                  <div className="rule-actions">
                    <button className={`toggle ${Boolean(rule.enabled) ? "on" : ""}`} aria-label={`${rule.name}${Boolean(rule.enabled) ? "停用" : "启用"}`} onClick={() => toggleRule(rule)}><i /></button>
                    <button className="mini-action" onClick={() => editRule(rule)}>编辑</button>
                    <button className="mini-action delete" onClick={() => deleteRule(rule)}>删除</button>
                  </div>
                </article>
              ))}
              {rules.length === 0 && <div className="empty">暂无规则，请先新增一条采集规则</div>}
            </div>
          </section>
        )}

        {active === "source" && (
          <section className="panel page-panel">
            <div className="section-head">
              <div><p className="eyebrow">DATA SOURCE</p><h3>授权数据接口</h3><p>保存后，立即同步和每日定时任务都会实时调用此处配置的接口。</p></div>
              <span className={`source-status ${source.last_test_status || "untested"}`}><i />{source.last_test_status === "success" ? "连接正常" : source.last_test_status === "failed" ? "连接失败" : "等待测试"}</span>
            </div>
            <div className="source-card">
              <div className="source-heading"><span className="source-logo">API</span><div><strong>{source.name}</strong><small>Bearer Token 授权</small></div><button className={`toggle ${source.enabled ? "on" : ""}`} aria-label="启停数据源" onClick={() => setSource({ ...source, enabled: !source.enabled })}><i /></button></div>
              <div className="source-form">
                <label><span>数据源名称</span><input value={source.name} onChange={(e) => setSource({ ...source, name: e.target.value })} /></label>
                <label className="full"><span>热门笔记接口 *</span><input type="url" value={source.notes_api_url} onChange={(e) => setSource({ ...source, notes_api_url: e.target.value })} placeholder="https://provider.example/api/hot-notes" /><small>支持参数：track、keyword、date、limit</small></label>
                <label className="full"><span>热词接口</span><input type="url" value={source.keywords_api_url} onChange={(e) => setSource({ ...source, keywords_api_url: e.target.value })} placeholder="https://provider.example/api/hot-keywords" /><small>留空时使用热门笔记接口</small></label>
                <label className="full"><span>访问令牌 *</span><input type="password" value={source.api_token} onFocus={() => source.api_token === "••••••••" && setSource({ ...source, api_token: "" })} onChange={(e) => setSource({ ...source, api_token: e.target.value })} placeholder="输入接口 Token" autoComplete="new-password" /><small>保存后不会在页面中显示原始令牌</small></label>
              </div>
              <div className="source-help">
                <strong>接口返回格式</strong>
                <code>{`{ "notes": [{ "id", "title", "author", "track", "url", "likes", "saves", "score" }] }`}</code>
                <code>{`{ "keywords": [{ "keyword", "track", "frequency", "heat", "growth", "relatedNotes" }] }`}</code>
                <p>兼容 data/list/items 外层结构，以及 note_id、note_url、like_count、hot_score 等字段别名；失败时自动重试 3 次。</p>
              </div>
              <div className="official-note"><span>合规接入</span><p>小红书 Ark 官方开放平台用于商品、订单和库存；站内笔记与热词需接入获得授权的内容数据服务。本工具不会使用账号 Cookie 或自动登录方式采集。</p></div>
              <div className="push-adapter">
                <div><span className="source-logo small">IN</span><div><strong>标准数据推送入口</strong><small>适配服务商、内部数据任务或本地采集器的 JSON 输出</small></div></div>
                <code>POST /api/ingest</code>
                <p>请求头：Authorization: Bearer 你在上方保存的令牌</p>
                <code>{`{ "date":"2026-07-26", "keyword":"FPS", "notes":[...] }`}</code>
                <code>{`{ "date":"2026-07-26", "keywords":[...] }`}</code>
                <small>推送后自动字段映射、去除无效记录、按热度排序并保存；无需把浏览器 Cookie 上传到后台。</small>
              </div>
              {source.last_test_message && <div className={`test-result ${source.last_test_status}`}><span>{source.last_test_status === "success" ? "✓" : "!"}</span><div><strong>{source.last_test_message}</strong><small>{source.last_test_at ? new Date(source.last_test_at).toLocaleString("zh-CN") : ""}</small></div></div>}
              <div className="editor-actions">
                <button className="outline" disabled={testingSource || savingSource} onClick={testSource}>{testingSource ? "测试中…" : "测试连接"}</button>
                <button className="primary" disabled={savingSource || testingSource} onClick={saveSource}>{savingSource ? "保存中…" : "保存数据源"}</button>
              </div>
            </div>
            <div className="sync-flow">
              <div><span>1</span><strong>读取启用规则</strong><small>关键词、赛道与数量</small></div><b>→</b>
              <div><span>2</span><strong>实时请求接口</strong><small>携带日期与 Token</small></div><b>→</b>
              <div><span>3</span><strong>热度排序</strong><small>筛选每组 Top N</small></div><b>→</b>
              <div><span>4</span><strong>保存并展示</strong><small>写入历史榜单</small></div>
            </div>
          </section>
        )}
      </section>
      {toast && <div className="toast"><span>✓</span>{toast}</div>}
    </main>
  );
}

function NoteTable({ rows }: { rows: Note[] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>排名</th><th>笔记内容</th><th>类型</th><th>互动表现</th><th>热度指数</th><th>趋势</th></tr></thead>
        <tbody>
          {rows.map((note) => (
            <tr key={note.rank}>
              <td><span className={`rank r${note.rank}`}>{note.rank}</span></td>
              <td><div className="note-title"><span className={`note-thumb n${(note.rank % 5) + 1}`}>0{note.rank}</span><div><a href={note.url} target="_blank" rel="noopener noreferrer" title="打开小红书笔记">{note.title}<span className="external-link">↗</span></a><small>@{note.author}</small></div></div></td>
              <td><span className="category-tag">{note.category}</span></td>
              <td><div className="engagement"><span>♥ {note.likes}</span><span>☆ {note.saves}</span></div></td>
              <td><div className="score"><b>{note.score}</b><span><i style={{ width: `${note.score}%` }} /></span></div></td>
              <td><span className={`trend ${note.tag}`}>{note.tag === "爆发" ? "↗" : note.tag === "上升" ? "↑" : note.tag === "新入榜" ? "✦" : "—"} {note.tag}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <div className="empty">没有找到匹配的笔记</div>}
    </div>
  );
}
