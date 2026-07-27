import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const hotNotes = sqliteTable(
  "hot_notes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sourceId: text("source_id").notNull(),
    title: text("title").notNull(),
    author: text("author").notNull(),
    track: text("track").notNull(),
    noteUrl: text("note_url").notNull(),
    likes: integer("likes").notNull().default(0),
    saves: integer("saves").notNull().default(0),
    score: real("score").notNull().default(0),
    rank: integer("rank").notNull(),
    statDate: text("stat_date").notNull(),
    collectedAt: text("collected_at").notNull(),
  },
  (table) => [
    uniqueIndex("hot_notes_day_track_rank").on(table.statDate, table.track, table.rank),
    index("hot_notes_day_track").on(table.statDate, table.track),
  ],
);

export const syncRuns = sqliteTable("sync_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  statDate: text("stat_date").notNull(),
  status: text("status").notNull(),
  noteCount: integer("note_count").notNull().default(0),
  message: text("message"),
  startedAt: text("started_at").notNull(),
  finishedAt: text("finished_at"),
});

export const hotKeywords = sqliteTable(
  "hot_keywords",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    keyword: text("keyword").notNull(),
    track: text("track").notNull(),
    frequency: integer("frequency").notNull().default(0),
    heat: real("heat").notNull().default(0),
    growth: real("growth").notNull().default(0),
    relatedNotes: integer("related_notes").notNull().default(0),
    level: text("level").notNull(),
    statDate: text("stat_date").notNull(),
    collectedAt: text("collected_at").notNull(),
  },
  (table) => [
    uniqueIndex("hot_keywords_day_word").on(table.statDate, table.keyword, table.track),
    index("hot_keywords_day_heat").on(table.statDate, table.heat),
  ],
);

export const keywordNotes = sqliteTable(
  "keyword_notes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    keyword: text("keyword").notNull(),
    sourceId: text("source_id").notNull(),
    title: text("title").notNull(),
    author: text("author").notNull(),
    noteUrl: text("note_url").notNull(),
    likes: integer("likes").notNull().default(0),
    saves: integer("saves").notNull().default(0),
    score: real("score").notNull().default(0),
    rank: integer("rank").notNull(),
    statDate: text("stat_date").notNull(),
    collectedAt: text("collected_at").notNull(),
  },
  (table) => [
    uniqueIndex("keyword_notes_day_rank").on(table.statDate, table.keyword, table.rank),
    index("keyword_notes_day_keyword").on(table.statDate, table.keyword),
  ],
);

export const collectionRules = sqliteTable("collection_rules", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  ruleType: text("rule_type").notNull(),
  keywords: text("keywords").notNull().default(""),
  track: text("track").notNull().default("全部"),
  resultLimit: integer("result_limit").notNull().default(10),
  minHeat: real("min_heat").notNull().default(80),
  minFrequency: integer("min_frequency").notNull().default(5000),
  scheduleTime: text("schedule_time").notNull().default("09:00"),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const dataSources = sqliteTable("data_sources", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  notesApiUrl: text("notes_api_url").notNull(),
  keywordsApiUrl: text("keywords_api_url").notNull(),
  apiToken: text("api_token").notNull(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  lastTestStatus: text("last_test_status").notNull().default("untested"),
  lastTestMessage: text("last_test_message"),
  lastTestAt: text("last_test_at"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});
