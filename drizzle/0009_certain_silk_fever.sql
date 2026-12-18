ALTER TABLE `content_tile` ADD `ai_image_needs_text` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `creative_direction` ADD `grid_layout` text DEFAULT 'checkerboard' NOT NULL;