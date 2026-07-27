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
  ]);
}

async function syncTrackedKeywordNotes(env: Env, statDate: string) {
  if (!env.NOTES_API_URL || !env.NOTES_API_TOKEN) return 0;
  let total = 0;
  for (const keyword of ["FPS", "射击游戏", "瓦陪"]) {
    const endpoint = new URL(env.NOTES_API_URL);
    endpoint.searchParams.set("keyword", keyword);
    endpoint.searchParams.set("date", statDate);
    endpoint.searchParams.set("limit", "10");
    const response = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${env.NOTES_API_TOKEN}` },
    });
    if (!response.ok) throw new Error(`关键词笔记接口返回 ${response.status}`);
    const payload = await response.json() as { notes?: ProviderNote[] } | ProviderNote[];
    const topTen = (Array.isArray(payload) ? payload : payload.notes ?? [])
      .sort((a, b) => b.score - a.score).slice(0, 10);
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

async function syncKeywords(env: Env, statDate: string) {
  if (!env.KEYWORDS_API_URL || !env.NOTES_API_TOKEN) return 0;
  const endpoint = new URL(env.KEYWORDS_API_URL);
  endpoint.searchParams.set("date", statDate);
  endpoint.searchParams.set("frequency", "medium,high");
  endpoint.searchParams.set("min_heat", "80");
  const response = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${env.NOTES_API_TOKEN}` },
  });
  if (!response.ok) throw new Error(`热词接口返回 ${response.status}`);
  const payload = await response.json() as { keywords?: ProviderKeyword[] } | ProviderKeyword[];
  const keywords = (Array.isArray(payload) ? payload : payload.keywords ?? [])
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

  if (!env.NOTES_API_URL || !env.NOTES_API_TOKEN) {
    await env.DB.prepare(
      "UPDATE sync_runs SET status='waiting_for_api', message=?, finished_at=? WHERE id=?",
    ).bind("尚未配置授权笔记数据接口", new Date().toISOString(), run?.id).run();
    return { ok: false, status: "waiting_for_api", statDate, count: 0 };
  }

  try {
    let total = 0;
    for (const track of tracks) {
      const endpoint = new URL(env.NOTES_API_URL);
      endpoint.searchParams.set("track", track);
      endpoint.searchParams.set("date", statDate);
      endpoint.searchParams.set("limit", "10");
      const response = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${env.NOTES_API_TOKEN}` },
      });
      if (!response.ok) throw new Error(`数据接口返回 ${response.status}`);
      const payload = await response.json() as { notes?: ProviderNote[] } | ProviderNote[];
      const sourceNotes = Array.isArray(payload) ? payload : payload.notes ?? [];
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
    const keywordCount = await syncKeywords(env, statDate);
    const keywordNoteCount = await syncTrackedKeywordNotes(env, statDate);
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
