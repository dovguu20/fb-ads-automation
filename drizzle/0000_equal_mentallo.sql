CREATE TABLE `leads` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`name` text NOT NULL,
	`age` integer NOT NULL,
	`country` text NOT NULL,
	`telegram` text NOT NULL,
	`instagram` text,
	`experience` text NOT NULL,
	`message` text,
	`language` text NOT NULL,
	`consent_at` text NOT NULL,
	`analytics_consent` integer DEFAULT false NOT NULL,
	`ip_hash` text,
	`user_agent` text,
	`utm_source` text,
	`utm_medium` text,
	`utm_campaign` text,
	`utm_content` text,
	`utm_term` text,
	`fbclid` text,
	`landing_variant` text DEFAULT 'foundation-v1' NOT NULL,
	`telegram_notified` integer DEFAULT false NOT NULL,
	`meta_capi_sent` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_leads_created_at` ON `leads` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_leads_status_created_at` ON `leads` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_leads_ip_hash_created_at` ON `leads` (`ip_hash`,`created_at`);