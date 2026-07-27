CREATE TABLE IF NOT EXISTS `hot_keywords` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`keyword` text NOT NULL,
	`track` text NOT NULL,
	`frequency` integer DEFAULT 0 NOT NULL,
	`heat` real DEFAULT 0 NOT NULL,
	`growth` real DEFAULT 0 NOT NULL,
	`related_notes` integer DEFAULT 0 NOT NULL,
	`level` text NOT NULL,
	`stat_date` text NOT NULL,
	`collected_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `hot_keywords_day_word` ON `hot_keywords` (`stat_date`,`keyword`,`track`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `hot_keywords_day_heat` ON `hot_keywords` (`stat_date`,`heat`);
