CREATE TABLE `shop_prices` (
	`shop_id` text NOT NULL,
	`key` text NOT NULL,
	`unit` text NOT NULL,
	`amount` integer,
	`currency` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	PRIMARY KEY(`shop_id`, `key`),
	FOREIGN KEY (`shop_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "shop_prices_unit_check" CHECK("shop_prices"."unit" in ('piece', 'kg', 'flat')),
	CONSTRAINT "shop_prices_currency_check" CHECK("shop_prices"."currency" in ('KHR', 'USD')),
	CONSTRAINT "shop_prices_amount_check" CHECK("shop_prices"."amount" is null or "shop_prices"."amount" >= 0)
);
