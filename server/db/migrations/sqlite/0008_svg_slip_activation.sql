CREATE TABLE `slip_template_activations` (
	`shop_id` text PRIMARY KEY NOT NULL,
	`version_id` text NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`version_id`) REFERENCES `template_versions`(`id`) ON UPDATE no action ON DELETE restrict
);
