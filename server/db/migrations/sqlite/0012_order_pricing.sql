-- D56: how a slip's total was made. Added in place (a column CHECK), not by rebuilding orders: the
-- table keeps its rows and the Telegram tables' foreign keys untouched (operations.md -> Migrations).
ALTER TABLE `orders` ADD `pricing` text CONSTRAINT "orders_pricing_check" CHECK("pricing" is null or json_valid("pricing"));
