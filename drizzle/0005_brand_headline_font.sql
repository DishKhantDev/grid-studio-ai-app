ALTER TABLE `brand` ADD `headline_font_id` text REFERENCES brand_asset(id) ON DELETE set null;
