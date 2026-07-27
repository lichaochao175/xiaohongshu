CREATE TABLE IF NOT EXISTS `hot_notes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`source_id` text NOT NULL,
	`title` text NOT NULL,
	`author` text NOT NULL,
	`track` text NOT NULL,
	`note_url` text NOT NULL,
	`likes` integer DEFAULT 0 NOT NULL,
	`saves` integer DEFAULT 0 NOT NULL,
	`score` real DEFAULT 0 NOT NULL,
	`rank` integer NOT NULL,
	`stat_date` text NOT NULL,
	`collected_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `hot_notes_day_track_rank` ON `hot_notes` (`stat_date`,`track`,`rank`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `hot_notes_day_track` ON `hot_notes` (`stat_date`,`track`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `sync_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`stat_date` text NOT NULL,
	`status` text NOT NULL,
	`note_count` integer DEFAULT 0 NOT NULL,
	`message` text,
	`started_at` text NOT NULL,
	`finished_at` text
);
