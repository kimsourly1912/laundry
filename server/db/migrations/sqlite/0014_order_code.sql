-- Hand-edited (D58): drizzle-kit rebuilt `orders` to add `code`, but dropping `orders` would
-- cascade-delete its Telegram links, invites and messages (D1 enforces foreign keys; its
-- `PRAGMA foreign_keys=OFF` is ignored). The column is added in place instead (so the default ''
-- only lets the column be added; the server always sets a code), and the snapshot is drizzle-kit's.
ALTER TABLE `orders` ADD `code` text DEFAULT '' NOT NULL;--> statement-breakpoint
-- Codes for the orders already saved: the order's number, scrambled by a multiplier that shares no
-- factor with 30^5 (24,300,000), so it is a one-to-one map of 0..24,299,999 onto the 5-symbol codes:
-- never two equal codes in a shop, and nothing to retry. Symbols are the alphabet in
-- shared/slip/order-code.ts. (A shop with 24.3 million orders would repeat; it has about ten.)
UPDATE `orders` SET `code` =
	substr('23456789ABCDEFGHJKMNPQRTUVWXYZ', 1 + (`number` * 7919 % 24300000) / 810000 % 30, 1) ||
	substr('23456789ABCDEFGHJKMNPQRTUVWXYZ', 1 + (`number` * 7919 % 24300000) / 27000 % 30, 1) ||
	substr('23456789ABCDEFGHJKMNPQRTUVWXYZ', 1 + (`number` * 7919 % 24300000) / 900 % 30, 1) ||
	substr('23456789ABCDEFGHJKMNPQRTUVWXYZ', 1 + (`number` * 7919 % 24300000) / 30 % 30, 1) ||
	substr('23456789ABCDEFGHJKMNPQRTUVWXYZ', 1 + (`number` * 7919 % 24300000) % 30, 1);--> statement-breakpoint
CREATE UNIQUE INDEX `orders_shop_code_unique` ON `orders` (`shop_id`,`code`);
