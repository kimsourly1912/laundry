-- D59: dollars only, and one exchange rate for every shop, set by the platform. The rate only works
-- out a total's riel figure; each slip keeps the rate it was saved with (D33).
CREATE TABLE `exchange_rate` (
	`id` text PRIMARY KEY NOT NULL,
	`rate` integer,
	`version` integer DEFAULT 1 NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	CONSTRAINT "exchange_rate_one_row_check" CHECK("exchange_rate"."id" = 'platform'),
	CONSTRAINT "exchange_rate_rate_check" CHECK("exchange_rate"."rate" is null or "exchange_rate"."rate" between 1000 and 10000)
);
--> statement-breakpoint
-- Its one row, with no rate until the platform sets one.
INSERT INTO `exchange_rate` (`id`, `rate`) VALUES ('platform', NULL);
--> statement-breakpoint
-- Each shop's own currency and rate (D56) are cleared and no longer read; dropped by a later
-- migration (operations.md -> Migrations: expand, then contract).
UPDATE `shop_settings` SET `currency` = 'USD', `exchange_rate` = NULL, `version` = `version` + 1 WHERE `currency` <> 'USD' OR `exchange_rate` IS NOT NULL;
--> statement-breakpoint
-- Riel prices are cleared, not converted: the owner types them again in dollars. The rows stay
-- (a price is never deleted); the new version makes a Prices page opened before this save again.
UPDATE `shop_prices` SET `amount` = NULL, `currency` = 'USD', `version` = `version` + 1 WHERE `currency` <> 'USD';
