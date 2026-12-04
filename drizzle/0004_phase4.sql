CREATE TABLE `grid_export` (
	`id` text PRIMARY KEY NOT NULL,
	`grid_project_id` text NOT NULL,
	`version_id` text,
	`kind` text NOT NULL,
	`format` text NOT NULL,
	`file_name` text NOT NULL,
	`storage_key` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`width` integer,
	`height` integer,
	`created_by_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`grid_project_id`) REFERENCES `grid_project`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`version_id`) REFERENCES `grid_version`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`created_by_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `grid_export_storage_key_unique` ON `grid_export` (`storage_key`);--> statement-breakpoint
CREATE INDEX `grid_export_grid_idx` ON `grid_export` (`grid_project_id`,`created_at`);