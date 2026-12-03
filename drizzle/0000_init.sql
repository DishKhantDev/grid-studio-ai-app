CREATE TABLE `ai_usage` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`brand_id` text,
	`feature` text NOT NULL,
	`provider` text NOT NULL,
	`model` text NOT NULL,
	`input_tokens` integer DEFAULT 0 NOT NULL,
	`output_tokens` integer DEFAULT 0 NOT NULL,
	`image_count` integer DEFAULT 0 NOT NULL,
	`cost_micro_usd` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`brand_id`) REFERENCES `brand`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `ai_usage_created_at_idx` ON `ai_usage` (`created_at`);--> statement-breakpoint
CREATE TABLE `app_setting` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `account` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `account_user_id_idx` ON `account` (`user_id`);--> statement-breakpoint
CREATE TABLE `allowed_email` (
	`email` text PRIMARY KEY NOT NULL,
	`added_by_id` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`added_by_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `session` (
	`id` text PRIMARY KEY NOT NULL,
	`expires_at` integer NOT NULL,
	`token` text NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`user_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);--> statement-breakpoint
CREATE INDEX `session_user_id_idx` ON `session` (`user_id`);--> statement-breakpoint
CREATE TABLE `user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`role` text DEFAULT 'designer' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);--> statement-breakpoint
CREATE TABLE `verification` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `verification_identifier_idx` ON `verification` (`identifier`);--> statement-breakpoint
CREATE TABLE `brand` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`industry` text NOT NULL,
	`description` text NOT NULL,
	`products_and_services` text,
	`audience` text,
	`personality` text,
	`tone` text,
	`website` text,
	`instagram_handle` text,
	`typography_notes` text,
	`inspiration_links` text,
	`campaign_notes` text,
	`content_languages` text NOT NULL,
	`logo_placement` text NOT NULL,
	`ai_enabled` integer DEFAULT true NOT NULL,
	`is_sample` integer DEFAULT false NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`archived_at` integer,
	`created_by_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`created_by_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `brand_status_idx` ON `brand` (`status`);--> statement-breakpoint
CREATE TABLE `brand_asset` (
	`id` text PRIMARY KEY NOT NULL,
	`brand_id` text NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`storage_key` text NOT NULL,
	`mime_type` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`width` integer,
	`height` integer,
	`status` text DEFAULT 'active' NOT NULL,
	`logo_variant` text,
	`product_name` text,
	`product_category` text,
	`product_variant` text,
	`notes` text,
	`tags` text NOT NULL,
	`source_asset_id` text,
	`font_rights_confirmed` integer,
	`created_by_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`brand_id`) REFERENCES `brand`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `brand_asset_storage_key_unique` ON `brand_asset` (`storage_key`);--> statement-breakpoint
CREATE INDEX `brand_asset_brand_id_idx` ON `brand_asset` (`brand_id`);--> statement-breakpoint
CREATE INDEX `brand_asset_kind_idx` ON `brand_asset` (`brand_id`,`kind`);--> statement-breakpoint
CREATE TABLE `brand_color` (
	`id` text PRIMARY KEY NOT NULL,
	`brand_id` text NOT NULL,
	`role` text NOT NULL,
	`name` text,
	`hex` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`brand_id`) REFERENCES `brand`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `brand_color_brand_id_idx` ON `brand_color` (`brand_id`);--> statement-breakpoint
CREATE TABLE `content_tile` (
	`id` text PRIMARY KEY NOT NULL,
	`grid_project_id` text NOT NULL,
	`direction_id` text,
	`sequence` integer NOT NULL,
	`post_type` text NOT NULL,
	`is_pinned` integer DEFAULT false NOT NULL,
	`language` text DEFAULT 'en' NOT NULL,
	`topic` text,
	`objective` text,
	`key_message` text,
	`content_pillar` text,
	`visual_brief` text,
	`visual_tags` text NOT NULL,
	`is_locked` integer DEFAULT false NOT NULL,
	`locked_attributes` text NOT NULL,
	`source` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`grid_project_id`) REFERENCES `grid_project`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`direction_id`) REFERENCES `creative_direction`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `content_tile_project_idx` ON `content_tile` (`grid_project_id`);--> statement-breakpoint
CREATE INDEX `content_tile_direction_idx` ON `content_tile` (`direction_id`);--> statement-breakpoint
CREATE TABLE `creative_direction` (
	`id` text PRIMARY KEY NOT NULL,
	`grid_project_id` text NOT NULL,
	`name` text NOT NULL,
	`rationale` text NOT NULL,
	`palette` text NOT NULL,
	`typography_notes` text,
	`photography_notes` text,
	`graphic_elements` text,
	`composition_rules` text,
	`variation_notes` text,
	`source` text NOT NULL,
	`status` text DEFAULT 'proposed' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`grid_project_id`) REFERENCES `grid_project`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `creative_direction_project_idx` ON `creative_direction` (`grid_project_id`);--> statement-breakpoint
CREATE TABLE `grid_project` (
	`id` text PRIMARY KEY NOT NULL,
	`brand_id` text NOT NULL,
	`title` text NOT NULL,
	`period_start` text NOT NULL,
	`period_end` text NOT NULL,
	`campaign_name` text,
	`campaign_date` text,
	`campaign_context` text,
	`static_count` integer DEFAULT 0 NOT NULL,
	`carousel_count` integer DEFAULT 0 NOT NULL,
	`reel_count` integer DEFAULT 0 NOT NULL,
	`pinned_count` integer DEFAULT 0 NOT NULL,
	`columns` integer DEFAULT 3 NOT NULL,
	`planning_mode` text DEFAULT 'explore' NOT NULL,
	`selected_direction_id` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_by_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`brand_id`) REFERENCES `brand`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `grid_project_brand_id_idx` ON `grid_project` (`brand_id`);--> statement-breakpoint
CREATE INDEX `grid_project_period_idx` ON `grid_project` (`brand_id`,`period_start`);--> statement-breakpoint
CREATE TABLE `grid_version` (
	`id` text PRIMARY KEY NOT NULL,
	`grid_project_id` text NOT NULL,
	`version_number` integer NOT NULL,
	`name` text NOT NULL,
	`direction_id` text,
	`snapshot` text NOT NULL,
	`preview_storage_key` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`approved_by_id` text,
	`approved_at` integer,
	`created_by_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`grid_project_id`) REFERENCES `grid_project`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`direction_id`) REFERENCES `creative_direction`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`approved_by_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`created_by_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `grid_version_number_uq` ON `grid_version` (`grid_project_id`,`version_number`);--> statement-breakpoint
CREATE INDEX `grid_version_status_idx` ON `grid_version` (`status`);--> statement-breakpoint
CREATE TABLE `tile_asset` (
	`tile_id` text NOT NULL,
	`asset_id` text NOT NULL,
	PRIMARY KEY(`tile_id`, `asset_id`),
	FOREIGN KEY (`tile_id`) REFERENCES `content_tile`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`asset_id`) REFERENCES `brand_asset`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `brand_memory` (
	`brand_id` text PRIMARY KEY NOT NULL,
	`approved_rules` text,
	`recent_patterns` text NOT NULL,
	`preferences` text,
	`exclusions` text,
	`approved_grid_count` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`brand_id`) REFERENCES `brand`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `feedback` (
	`id` text PRIMARY KEY NOT NULL,
	`grid_project_id` text NOT NULL,
	`tile_id` text,
	`direction_id` text,
	`author_id` text,
	`decision` text NOT NULL,
	`reason_codes` text NOT NULL,
	`note` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`grid_project_id`) REFERENCES `grid_project`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`tile_id`) REFERENCES `content_tile`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`direction_id`) REFERENCES `creative_direction`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`author_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `feedback_project_idx` ON `feedback` (`grid_project_id`);