CREATE INDEX IF NOT EXISTS `idx_leads_telegram_created_at` ON `leads` (`telegram`,`created_at`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `delivery_tasks` (
  `id` text PRIMARY KEY NOT NULL,
  `lead_id` text NOT NULL,
  `channel` text NOT NULL,
  `payload` text,
  `status` text DEFAULT 'pending' NOT NULL,
  `attempts` integer DEFAULT 0 NOT NULL,
  `available_at` text NOT NULL,
  `last_error` text,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL,
  `delivered_at` text,
  FOREIGN KEY (`lead_id`) REFERENCES `leads`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `idx_delivery_tasks_lead_channel`
  ON `delivery_tasks` (`lead_id`,`channel`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_delivery_tasks_due`
  ON `delivery_tasks` (`status`,`available_at`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_delivery_tasks_lead`
  ON `delivery_tasks` (`lead_id`);
--> statement-breakpoint
ALTER TABLE `leads` ADD COLUMN `quality` text DEFAULT 'pending' NOT NULL;
--> statement-breakpoint
ALTER TABLE `leads` ADD COLUMN `outcome` text;
--> statement-breakpoint
ALTER TABLE `leads` ADD COLUMN `review_notes` text;
--> statement-breakpoint
ALTER TABLE `leads` ADD COLUMN `reviewed_at` text;
