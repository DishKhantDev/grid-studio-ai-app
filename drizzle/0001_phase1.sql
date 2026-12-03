ALTER TABLE `brand_asset` ADD `thumbnail_key` text;--> statement-breakpoint
ALTER TABLE `creative_direction` ADD `moodboard` text NOT NULL;--> statement-breakpoint
ALTER TABLE `grid_project` ADD `content_plan` text NOT NULL;--> statement-breakpoint
ALTER TABLE `grid_project` ADD `brand_analysis` text;