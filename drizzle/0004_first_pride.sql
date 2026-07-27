CREATE TABLE IF NOT EXISTS `data_sources` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`notes_api_url` text NOT NULL,
	`keywords_api_url` text NOT NULL,
	`api_token` text NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`last_test_status` text DEFAULT 'untested' NOT NULL,
	`last_test_message` text,
	`last_test_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
