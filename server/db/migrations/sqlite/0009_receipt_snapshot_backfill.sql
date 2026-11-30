ALTER TABLE `orders` ADD `receipt_snapshot_at` integer;--> statement-breakpoint
ALTER TABLE `orders` ADD `receipt_snapshot_retry_at` integer;--> statement-breakpoint
CREATE INDEX `orders_receipt_snapshot_pending_idx` ON `orders` (`receipt_snapshot_retry_at`,`id`) WHERE "orders"."receipt_snapshot_at" is null;