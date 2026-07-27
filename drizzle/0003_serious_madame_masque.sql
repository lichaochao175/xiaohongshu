CREATE TABLE IF NOT EXISTS `collection_rules` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`rule_type` text NOT NULL,
	`keywords` text DEFAULT '' NOT NULL,
	`track` text DEFAULT '全部' NOT NULL,
	`result_limit` integer DEFAULT 10 NOT NULL,
	`min_heat` real DEFAULT 80 NOT NULL,
	`min_frequency` integer DEFAULT 5000 NOT NULL,
	`schedule_time` text DEFAULT '09:00' NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
