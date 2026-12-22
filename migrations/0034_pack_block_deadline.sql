-- Copyright-blocked packs: when every paid copy is refunded automatically (Store Terms §7).
ALTER TABLE packs ADD COLUMN block_deadline INTEGER;
