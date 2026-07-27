CREATE TABLE IF NOT EXISTS `keyword_notes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`keyword` text NOT NULL,
	`source_id` text NOT NULL,
	`title` text NOT NULL,
	`author` text NOT NULL,
	`note_url` text NOT NULL,
	`likes` integer DEFAULT 0 NOT NULL,
	`saves` integer DEFAULT 0 NOT NULL,
	`score` real DEFAULT 0 NOT NULL,
	`rank` integer NOT NULL,
	`stat_date` text NOT NULL,
	`collected_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `keyword_notes_day_rank` ON `keyword_notes` (`stat_date`,`keyword`,`rank`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `keyword_notes_day_keyword` ON `keyword_notes` (`stat_date`,`keyword`);
