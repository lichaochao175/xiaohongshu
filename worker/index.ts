/** Cloudflare Worker entry point for the content operations dashboard. */
import { handleImageOptimization, DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";

interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  NOTES_API_URL?: string;
  NOTES_API_TOKEN?: string;
  KEYWORDS_API_URL?: string;
  IMAGES: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

type ProviderNote = {
  id: string;
  title: string;
  author: string;
  track: string;
  url: string;
  likes: number;
  saves: number;
  score: number;
};

type ProviderKeyword = {
  keyword: string;
  track: string;
  frequency: number;
  heat: number;
  growth: number;
  relatedNotes: number;
};

type SourceConfig = {
  notesApiUrl: string;
  keywordsApiUrl: string;
  apiToken: string;
};

// Each track keeps an independent previous-day Top 10 snapshot.
const tracks = ["穿搭", "箱包", "护肤", "配饰", "美妆", "家居", "美食", "生活方式", "旅行", "母婴"];

async function ensureSchema(db: D1Database) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS hot_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_id TEXT NOT NULL,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      track TEXT NOT NULL,
      note_url TEXT NOT NULL,
      likes INTEGER NOT NULL DEFAULT 0,
      saves INTEGER NOT NULL DEFAULT 0,
      score REAL NOT NULL DEFAULT 0,
      rank INTEGER NOT NULL,
      stat_date TEXT NOT NULL,
      collected_at TEXT NOT NULL
    )`),
    db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS hot_notes_day_track_rank ON hot_notes(stat_date, track, rank)"),
    db.prepare("CREATE INDEX IF NOT EXISTS hot_notes_day_track ON hot_notes(stat_date, track)"),
    db.prepare(`CREATE TABLE IF NOT EXISTS sync_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      stat_date TEXT NOT NULL,
      status TEXT NOT NULL,
      note_count INTEGER NOT NULL DEFAULT 0,
      message TEXT,
      started_at TEXT NOT NULL,
      finished_at TEXT
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS hot_keywords (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      keyword TEXT NOT NULL,
      track TEXT NOT NULL,
      frequency INTEGER NOT NULL DEFAULT 0,
      heat REAL NOT NULL DEFAULT 0,
      growth REAL NOT NULL DEFAULT 0,
      related_notes INTEGER NOT NULL DEFAULT 0,
      level TEXT NOT NULL,
      stat_date TEXT NOT NULL,
      collected_at TEXT NOT NULL
    )`),
    db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS hot_keywords_day_word ON hot_keywords(stat_date, keyword, track)"),
    db.prepare("CREATE INDEX IF NOT EXISTS hot_keywords_day_heat ON hot_keywords(stat_date, heat)"),
    db.prepare(`CREATE TABLE IF NOT EXISTS keyword_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      keyword TEXT NOT NULL,
      source_id TEXT NOT NULL,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      note_url TEXT NOT NULL,
      likes INTEGER NOT NULL DEFAULT 0,
      saves INTEGER NOT NULL DEFAULT 0,
      score REAL NOT NULL DEFAULT 0,
      rank INTEGER NOT NULL,
      stat_date TEXT NOT NULL,
      collected_at TEXT NOT NULL
    )`),
    db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS keyword_notes_day_rank ON keyword_notes(stat_date, keyword, rank)"),
    db.prepare("CREATE INDEX IF NOT EXISTS keyword_notes_day_keyword ON keyword_notes(stat_date, keyword)"),
    db.prepare(`CREATE TABLE IF NOT EXISTS collection_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      rule_type TEXT NOT NULL,
      keywords TEXT NOT NULL DEFAULT '',
      track TEXT NOT NULL DEFAULT '全部',
      result_limit INTEGER NOT NULL DEFAULT 10,
      min_heat REAL NOT NULL DEFAULT 80,
      min_frequency INTEGER NOT NULL DEFAULT 5000,
      schedule_time TEXT NOT NULL DEFAULT '09:00',
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS data_sources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      notes_api_url TEXT NOT NULL,
      keywords_api_url TEXT NOT NULL,
      api_token TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      last_test_status TEXT NOT NULL DEFAULT 'untested',
      last_test_message TEXT,
      last_test_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
  ]);
  const existingRules = await db.prepare("SELECT COUNT(*) AS count FROM collection_rules").first<{ count: number }>();
  if (!existingRules?.count) {
    const now = new Date().toISOString();
    await db.batch([
      db.prepare(`INSERT INTO collection_rules
        (name,rule_type,keywords,track,result_limit,min_heat,min_frequency,schedule_time,enabled,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,1,?,?)`).bind("游戏关键词 Top 10", "keyword_notes", "FPS,射击游戏,瓦陪", "游戏", 10, 80, 5000, "09:00", now, now),
      db.prepare(`INSERT INTO collection_rules
        (name,rule_type,keywords,track,result_limit,min_heat,min_frequency,schedule_time,enabled,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,1,?,?)`).bind("全赛道热门笔记", "track_notes", "", "全部", 10, 80, 5000, "09:00", now, now),
      db.prepare(`INSERT INTO collection_rules
        (name,rule_type,keywords,track,result_limit,min_heat,min_frequency,schedule_time,enabled,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,1,?,?)`).bind("中高频热词", "keywords", "", "全部", 30, 80, 5000, "09:00", now, now),
    ]);
  }
}

async function getSourceConfig(env: Env): Promise<SourceConfig | null> {
  const saved = await env.DB.prepare(
    "SELECT notes_api_url, keywords_api_url, api_token FROM data_sources WHERE enabled=1 ORDER BY id DESC LIMIT 1",
  ).first<{ notes_api_url: string; keywords_api_url: string; api_token: string }>();
  if (saved?.notes_api_url && saved.api_token) {
    return { notesApiUrl: saved.notes_api_url, keywordsApiUrl: saved.keywords_api_url, apiToken: saved.api_token };
  }
  if (env.NOTES_API_URL && env.NOTES_API_TOKEN) {
    return { notesApiUrl: env.NOTES_API_URL, keywordsApiUrl: env.KEYWORDS_API_URL || env.NOTES_API_URL, apiToken: env.NOTES_API_TOKEN };
  }
  return null;
}

async function fetchJsonWithRetry(endpoint: URL, token: string, attempts = 3) {
  let lastError = "接口请求失败";
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(endpoint, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "User-Agent": "Xiaohong-Content-Ops/1.0",
        },
        signal: controller.signal,
      });
      if (response.ok) return await response.json() as unknown;
      lastError = `接口返回 ${response.status}`;
      if (response.status < 500 && response.status !== 429) break;
    } catch (error) {
      lastError = error instanceof Error ? error.message : lastError;
    } finally {
      clearTimeout(timeout);
    }
    if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, attempt * 400));
  }
  throw new Error(lastError);
}

function extractList(payload: unknown, preferredKey: "notes" | "keywords") {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  const root = payload as Record<string, unknown>;
  if (Array.isArray(root[preferredKey])) return root[preferredKey] as unknown[];
  if (Array.isArray(root.list)) return root.list as unknown[];
  if (Array.isArray(root.items)) return root.items as unknown[];
  if (root.data && typeof root.data === "object") {
    const data = root.data as Record<string, unknown>;
    if (Array.isArray(data[preferredKey])) return data[preferredKey] as unknown[];
    if (Array.isArray(data.list)) return data.list as unknown[];
    if (Array.isArray(data.items)) return data.items as unknown[];
  }
  return [];
}

function normalizeNote(item: unknown, fallbackTrack: string): ProviderNote | null {
  if (!item || typeof item !== "object") return null;
  const row = item as Record<string, unknown>;
  const id = String(row.id ?? row.note_id ?? row.noteId ?? "");
  const title = String(row.title ?? row.name ?? "");
  const url = String(row.url ?? row.note_url ?? row.noteUrl ?? row.link ?? "");
  if (!id || !title || !url) return null;
  const likes = Number(row.likes ?? row.like_count ?? row.liked_count ?? 0);
  const saves = Number(row.saves ?? row.collect_count ?? row.collected_count ?? 0);
  return {
    id,
    title,
    author: String(row.author ?? row.nickname ?? row.user_name ?? ""),
    track: String(row.track ?? row.category ?? fallbackTrack),
    url,
    likes,
    saves,
    score: Number(row.score ?? row.heat ?? Math.min(100, Math.log10(likes + saves + 10) * 22)),
  };
}

function normalizeKeyword(item: unknown): ProviderKeyword | null {
  if (!item || typeof item !== "object") return null;
  const row = item as Record<string, unknown>;
  const keyword = String(row.keyword ?? row.word ?? row.term ?? "");
  if (!keyword) return null;
  return {
    keyword,
    track: String(row.track ?? row.category ?? "全部"),
    frequency: Number(row.frequency ?? row.count ?? row.mention_count ?? 0),
    heat: Number(row.heat ?? row.score ?? row.hot_score ?? 0),
    growth: Number(row.growth ?? row.growth_rate ?? row.trend ?? 0),
    relatedNotes: Number(row.relatedNotes ?? row.related_notes ?? row.note_count ?? 0),
  };
}

async function syncTrackedKeywordNotes(env: Env, statDate: string, source: SourceConfig) {
  const configured = await env.DB.prepare(
    "SELECT keywords, result_limit FROM collection_rules WHERE enabled=1 AND rule_type='keyword_notes'",
  ).all<{ keywords: string; result_limit: number }>();
  const keywordLimits = new Map<string, number>();
  for (const rule of configured.results) {
    for (const keyword of rule.keywords.split(/[,，\n]/).map((item) => item.trim()).filter(Boolean)) {
      keywordLimits.set(keyword, Math.min(Math.max(rule.result_limit, 1), 50));
    }
  }
  if (!keywordLimits.size) return 0;
  let total = 0;
  for (const [keyword, limit] of keywordLimits) {
    const endpoint = new URL(source.notesApiUrl);
    endpoint.searchParams.set("keyword", keyword);
    endpoint.searchParams.set("date", statDate);
    endpoint.searchParams.set("limit", String(limit));
    const payload = await fetchJsonWithRetry(endpoint, source.apiToken);
    const topTen = extractList(payload, "notes")
      .map((item) => normalizeNote(item, "游戏"))
      .filter((item): item is ProviderNote => Boolean(item))
      .sort((a, b) => b.score - a.score).slice(0, limit);
    await env.DB.prepare("DELETE FROM keyword_notes WHERE stat_date=? AND keyword=?").bind(statDate, keyword).run();
    if (topTen.length) {
      await env.DB.batch(topTen.map((note, index) =>
        env.DB.prepare(`INSERT INTO keyword_notes
          (keyword,source_id,title,author,note_url,likes,saves,score,rank,stat_date,collected_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
          .bind(keyword, note.id, note.title, note.author, note.url, note.likes, note.saves, note.score, index + 1, statDate, new Date().toISOString()),
      ));
    }
    total += topTen.length;
  }
  return total;
}

async function syncKeywords(env: Env, statDate: string, source: SourceConfig) {
  if (!source.keywordsApiUrl) return 0;
  const endpoint = new URL(source.keywordsApiUrl);
  endpoint.searchParams.set("date", statDate);
  endpoint.searchParams.set("frequency", "medium,high");
  endpoint.searchParams.set("min_heat", "80");
  const payload = await fetchJsonWithRetry(endpoint, source.apiToken);
  const keywords = extractList(payload, "keywords")
    .map(normalizeKeyword)
    .filter((item): item is ProviderKeyword => Boolean(item))
    .filter((item) => item.heat >= 80 && item.frequency >= 5000)
    .sort((a, b) => b.heat - a.heat);
  await env.DB.prepare("DELETE FROM hot_keywords WHERE stat_date=?").bind(statDate).run();
  if (keywords.length) {
    await env.DB.batch(keywords.map((item) =>
      env.DB.prepare(`INSERT INTO hot_keywords
        (keyword,track,frequency,heat,growth,related_notes,level,stat_date,collected_at)
        VALUES (?,?,?,?,?,?,?,?,?)`)
        .bind(item.keyword, item.track, item.frequency, item.heat, item.growth, item.relatedNotes, item.frequency >= 20000 ? "高频" : "中频", statDate, new Date().toISOString()),
    ));
  }
  return keywords.length;
}

function yesterdayInShanghai() {
  const now = new Date();
  const shanghai = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  shanghai.setUTCDate(shanghai.getUTCDate() - 1);
  return shanghai.toISOString().slice(0, 10);
}

async function syncPreviousDay(env: Env) {
  await ensureSchema(env.DB);
  const statDate = yesterdayInShanghai();
  const startedAt = new Date().toISOString();
  const run = await env.DB.prepare(
    "INSERT INTO sync_runs (stat_date, status, started_at) VALUES (?, 'running', ?) RETURNING id",
  ).bind(statDate, startedAt).first<{ id: number }>();

  const source = await getSourceConfig(env);
  if (!source) {
    await env.DB.prepare(
      "UPDATE sync_runs SET status='waiting_for_api', message=?, finished_at=? WHERE id=?",
    ).bind("尚未配置授权笔记数据接口", new Date().toISOString(), run?.id).run();
    return { ok: false, status: "waiting_for_api", statDate, count: 0 };
  }

  try {
    let total = 0;
    for (const track of tracks) {
      const endpoint = new URL(source.notesApiUrl);
      endpoint.searchParams.set("track", track);
      endpoint.searchParams.set("date", statDate);
      endpoint.searchParams.set("limit", "10");
      const payload = await fetchJsonWithRetry(endpoint, source.apiToken);
      const sourceNotes = extractList(payload, "notes")
        .map((item) => normalizeNote(item, track))
        .filter((item): item is ProviderNote => Boolean(item));
      const topTen = sourceNotes.sort((a, b) => b.score - a.score).slice(0, 10);

      await env.DB.prepare("DELETE FROM hot_notes WHERE stat_date=? AND track=?").bind(statDate, track).run();
      if (topTen.length) {
        await env.DB.batch(topTen.map((note, index) =>
          env.DB.prepare(`INSERT INTO hot_notes
            (source_id,title,author,track,note_url,likes,saves,score,rank,stat_date,collected_at)
            VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
            .bind(note.id, note.title, note.author, track, note.url, note.likes, note.saves, note.score, index + 1, statDate, new Date().toISOString()),
        ));
      }
      total += topTen.length;
    }
    const keywordCount = await syncKeywords(env, statDate, source);
    const keywordNoteCount = await syncTrackedKeywordNotes(env, statDate, source);
    await env.DB.prepare(
      "UPDATE sync_runs SET status='success', note_count=?, finished_at=? WHERE id=?",
    ).bind(total, new Date().toISOString(), run?.id).run();
    return { ok: true, status: "success", statDate, count: total, keywordCount, keywordNoteCount };
  } catch (error) {
    const message = error instanceof Error ? error.message : "同步失败";
    await env.DB.prepare(
      "UPDATE sync_runs SET status='failed', message=?, finished_at=? WHERE id=?",
    ).bind(message, new Date().toISOString(), run?.id).run();
    return { ok: false, status: "failed", statDate, count: 0, message };
  }
}

async function apiResponse(request: Request, env: Env) {
  const url = new URL(request.url);
  await ensureSchema(env.DB);

  if (url.pathname === "/api/ingest" && request.method === "POST") {
    const source = await getSourceConfig(env);
    if (!source) return Response.json({ error: "请先配置数据源令牌" }, { status: 401 });
    const authorization = request.headers.get("Authorization") || "";
    if (authorization !== `Bearer ${source.apiToken}`) return Response.json({ error: "授权失败" }, { status: 401 });
    const payload = await request.json() as Record<string, unknown>;
    const statDate = String(payload.date || yesterdayInShanghai());
    const receivedAt = new Date().toISOString();
    const noteItems = extractList(payload, "notes")
      .map((item) => normalizeNote(item, String(payload.track || "全部")))
      .filter((item): item is ProviderNote => Boolean(item));
    const keywordItems = extractList(payload, "keywords")
      .map(normalizeKeyword)
      .filter((item): item is ProviderKeyword => Boolean(item));
    const trackedKeyword = payload.keyword ? String(payload.keyword) : "";
    let savedNotes = 0;
    let savedKeywords = 0;

    if (trackedKeyword && noteItems.length) {
      const topNotes = noteItems.sort((a, b) => b.score - a.score).slice(0, 50);
      await env.DB.prepare("DELETE FROM keyword_notes WHERE stat_date=? AND keyword=?").bind(statDate, trackedKeyword).run();
      await env.DB.batch(topNotes.map((note, index) =>
        env.DB.prepare(`INSERT INTO keyword_notes
          (keyword,source_id,title,author,note_url,likes,saves,score,rank,stat_date,collected_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
          .bind(trackedKeyword, note.id, note.title, note.author, note.url, note.likes, note.saves, note.score, index + 1, statDate, receivedAt),
      ));
      savedNotes = topNotes.length;
    } else if (noteItems.length) {
      const grouped = new Map<string, ProviderNote[]>();
      for (const note of noteItems) grouped.set(note.track, [...(grouped.get(note.track) || []), note]);
      for (const [track, items] of grouped) {
        const topNotes = items.sort((a, b) => b.score - a.score).slice(0, 50);
        await env.DB.prepare("DELETE FROM hot_notes WHERE stat_date=? AND track=?").bind(statDate, track).run();
        await env.DB.batch(topNotes.map((note, index) =>
          env.DB.prepare(`INSERT INTO hot_notes
            (source_id,title,author,track,note_url,likes,saves,score,rank,stat_date,collected_at)
            VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
            .bind(note.id, note.title, note.author, track, note.url, note.likes, note.saves, note.score, index + 1, statDate, receivedAt),
        ));
        savedNotes += topNotes.length;
      }
    }

    if (keywordItems.length) {
      await env.DB.prepare("DELETE FROM hot_keywords WHERE stat_date=?").bind(statDate).run();
      await env.DB.batch(keywordItems.sort((a, b) => b.heat - a.heat).slice(0, 500).map((item) =>
        env.DB.prepare(`INSERT INTO hot_keywords
          (keyword,track,frequency,heat,growth,related_notes,level,stat_date,collected_at)
          VALUES (?,?,?,?,?,?,?,?,?)`)
          .bind(item.keyword, item.track, item.frequency, item.heat, item.growth, item.relatedNotes, item.frequency >= 20000 ? "高频" : "中频", statDate, receivedAt),
      ));
      savedKeywords = Math.min(keywordItems.length, 500);
    }

    return Response.json({ ok: true, date: statDate, saved_notes: savedNotes, saved_keywords: savedKeywords });
  }

  if (url.pathname === "/api/notes" && request.method === "GET") {
    const track = url.searchParams.get("track");
    const date = url.searchParams.get("date") || yesterdayInShanghai();
    const query = track && track !== "全部"
      ? env.DB.prepare("SELECT * FROM hot_notes WHERE stat_date=? AND track=? ORDER BY rank LIMIT 10").bind(date, track)
      : env.DB.prepare("SELECT * FROM hot_notes WHERE stat_date=? ORDER BY track, rank").bind(date);
    const result = await query.all();
    return Response.json({ date, notes: result.results });
  }

  if (url.pathname === "/api/keywords" && request.method === "GET") {
    const track = url.searchParams.get("track");
    const date = url.searchParams.get("date") || yesterdayInShanghai();
    const query = track && track !== "全部"
      ? env.DB.prepare("SELECT * FROM hot_keywords WHERE stat_date=? AND track=? ORDER BY heat DESC").bind(date, track)
      : env.DB.prepare("SELECT * FROM hot_keywords WHERE stat_date=? ORDER BY heat DESC").bind(date);
    const result = await query.all();
    return Response.json({ date, keywords: result.results });
  }

  if (url.pathname === "/api/keyword-notes" && request.method === "GET") {
    const keyword = url.searchParams.get("keyword") || "FPS";
    const date = url.searchParams.get("date") || yesterdayInShanghai();
    const result = await env.DB.prepare(
      "SELECT * FROM keyword_notes WHERE stat_date=? AND keyword=? ORDER BY rank LIMIT 10",
    ).bind(date, keyword).all();
    return Response.json({ date, keyword, notes: result.results });
  }

  if (url.pathname === "/api/rules" && request.method === "GET") {
    const result = await env.DB.prepare("SELECT * FROM collection_rules ORDER BY id DESC").all();
    return Response.json({ rules: result.results });
  }

  if (url.pathname === "/api/rules" && request.method === "POST") {
    const body = await request.json() as Record<string, unknown>;
    const now = new Date().toISOString();
    const result = await env.DB.prepare(`INSERT INTO collection_rules
      (name,rule_type,keywords,track,result_limit,min_heat,min_frequency,schedule_time,enabled,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?) RETURNING *`)
      .bind(String(body.name || "未命名规则"), String(body.rule_type || "keyword_notes"), String(body.keywords || ""), String(body.track || "全部"), Number(body.result_limit || 10), Number(body.min_heat || 80), Number(body.min_frequency || 5000), String(body.schedule_time || "09:00"), body.enabled === false ? 0 : 1, now, now)
      .first();
    return Response.json({ rule: result }, { status: 201 });
  }

  const ruleMatch = url.pathname.match(/^\/api\/rules\/(\d+)$/);
  if (ruleMatch && request.method === "PUT") {
    const body = await request.json() as Record<string, unknown>;
    const result = await env.DB.prepare(`UPDATE collection_rules SET
      name=?,rule_type=?,keywords=?,track=?,result_limit=?,min_heat=?,min_frequency=?,schedule_time=?,enabled=?,updated_at=?
      WHERE id=? RETURNING *`)
      .bind(String(body.name), String(body.rule_type), String(body.keywords || ""), String(body.track || "全部"), Number(body.result_limit || 10), Number(body.min_heat || 80), Number(body.min_frequency || 5000), String(body.schedule_time || "09:00"), body.enabled === false || body.enabled === 0 ? 0 : 1, new Date().toISOString(), Number(ruleMatch[1]))
      .first();
    return Response.json({ rule: result });
  }

  if (ruleMatch && request.method === "DELETE") {
    await env.DB.prepare("DELETE FROM collection_rules WHERE id=?").bind(Number(ruleMatch[1])).run();
    return Response.json({ ok: true });
  }

  if (url.pathname === "/api/data-source" && request.method === "GET") {
    const source = await env.DB.prepare(`SELECT id,name,notes_api_url,keywords_api_url,enabled,
      last_test_status,last_test_message,last_test_at,created_at,updated_at
      FROM data_sources ORDER BY id DESC LIMIT 1`).first();
    return Response.json({ source: source ? { ...source, api_token: "••••••••" } : null });
  }

  if (url.pathname === "/api/data-source" && request.method === "PUT") {
    const body = await request.json() as Record<string, unknown>;
    const notesApiUrl = String(body.notes_api_url || "").trim();
    const keywordsApiUrl = String(body.keywords_api_url || notesApiUrl).trim();
    for (const candidate of [notesApiUrl, keywordsApiUrl]) {
      const parsed = new URL(candidate);
      if (parsed.protocol !== "https:") return Response.json({ error: "接口地址必须使用 HTTPS" }, { status: 400 });
    }
    const existing = await env.DB.prepare("SELECT id,api_token FROM data_sources ORDER BY id DESC LIMIT 1").first<{ id: number; api_token: string }>();
    const suppliedToken = String(body.api_token || "");
    const apiToken = suppliedToken && suppliedToken !== "••••••••" ? suppliedToken : existing?.api_token || "";
    if (!apiToken) return Response.json({ error: "请填写访问令牌" }, { status: 400 });
    const now = new Date().toISOString();
    if (existing) {
      await env.DB.prepare(`UPDATE data_sources SET name=?,notes_api_url=?,keywords_api_url=?,api_token=?,enabled=?,updated_at=? WHERE id=?`)
        .bind(String(body.name || "小红书授权数据源"), notesApiUrl, keywordsApiUrl, apiToken, body.enabled === false ? 0 : 1, now, existing.id).run();
    } else {
      await env.DB.prepare(`INSERT INTO data_sources
        (name,notes_api_url,keywords_api_url,api_token,enabled,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?)`)
        .bind(String(body.name || "小红书授权数据源"), notesApiUrl, keywordsApiUrl, apiToken, body.enabled === false ? 0 : 1, now, now).run();
    }
    return Response.json({ ok: true });
  }

  if (url.pathname === "/api/data-source/test" && request.method === "POST") {
    const source = await getSourceConfig(env);
    if (!source) return Response.json({ ok: false, message: "请先保存数据源配置" }, { status: 400 });
    let ok = false;
    let message = "";
    try {
      const notesEndpoint = new URL(source.notesApiUrl);
      notesEndpoint.searchParams.set("keyword", "FPS");
      notesEndpoint.searchParams.set("date", yesterdayInShanghai());
      notesEndpoint.searchParams.set("limit", "1");
      const notesPayload = await fetchJsonWithRetry(notesEndpoint, source.apiToken, 1);
      const noteCount = extractList(notesPayload, "notes").length;
      let keywordCount = 0;
      if (source.keywordsApiUrl) {
        const wordsEndpoint = new URL(source.keywordsApiUrl);
        wordsEndpoint.searchParams.set("date", yesterdayInShanghai());
        wordsEndpoint.searchParams.set("limit", "1");
        const wordsPayload = await fetchJsonWithRetry(wordsEndpoint, source.apiToken, 1);
        keywordCount = extractList(wordsPayload, "keywords").length;
      }
      ok = true;
      message = `连接成功：笔记接口返回 ${noteCount} 条，热词接口返回 ${keywordCount} 条`;
    } catch (error) {
      message = error instanceof Error ? error.message : "连接失败";
    }
    const testedAt = new Date().toISOString();
    await env.DB.prepare("UPDATE data_sources SET last_test_status=?,last_test_message=?,last_test_at=? WHERE enabled=1")
      .bind(ok ? "success" : "failed", message, testedAt).run();
    return Response.json({ ok, message, tested_at: testedAt }, { status: ok ? 200 : 502 });
  }

  if (url.pathname === "/api/sync" && request.method === "POST") {
    return Response.json(await syncPreviousDay(env));
  }
  return null;
}

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      const response = await apiResponse(request, env);
      if (response) return response;
    }
    if (url.pathname === "/_vinext/image") {
      const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
      return handleImageOptimization(request, {
        fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
        transformImage: async (body, { width, format, quality }) => {
          const result = await env.IMAGES.input(body).transform(width > 0 ? { width } : {}).output({ format, quality });
          return result.response();
        },
      }, allowedWidths);
    }
    return handler.fetch(request, env, ctx);
  },
  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(syncPreviousDay(env));
  },
};

export default worker;
