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
