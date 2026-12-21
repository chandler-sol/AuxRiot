-- Sound packs (loops, drum kits): non-exclusive, so many buyers per pack. Kept apart from
-- listings/orders because none of the one-buyer reservation rules apply.
CREATE TABLE packs (
	id TEXT PRIMARY KEY,
	seller_id TEXT NOT NULL REFERENCES users(id),
	status TEXT NOT NULL DEFAULT 'draft',      -- draft | listed | unlisted | removed
	kind TEXT NOT NULL,                        -- loops | drums | mixed
	title TEXT NOT NULL,
	description TEXT NOT NULL DEFAULT '',
	contents TEXT NOT NULL DEFAULT '',         -- what's inside, one item per line
	genre TEXT,
	price_cents INTEGER,                       -- 0 = free, NULL = not set
	credit_required INTEGER NOT NULL DEFAULT 0,
	credit_name TEXT,
	cover_key TEXT,                            -- public image (packs/…)
	demo_key TEXT,                             -- public demo track (beats/… mp3)
	demo_peaks TEXT,
	demo_duration_ms INTEGER,
	zip_key TEXT,                              -- private (store/packs/…)
	zip_name TEXT,
	zip_size INTEGER,
	version INTEGER NOT NULL DEFAULT 0,        -- goes up with every signed offer
	license_version TEXT,
	signature TEXT,
	signed_at INTEGER,
	acceptance_id TEXT,
	blocked_at INTEGER,                        -- copyright notice: downloads closed while it is reviewed
	created_at INTEGER NOT NULL,
	updated_at INTEGER NOT NULL
);
CREATE INDEX packs_status ON packs(status, updated_at);
CREATE INDEX packs_seller ON packs(seller_id, status);

-- A few sounds the seller picks to show off (public, streaming only).
CREATE TABLE pack_sounds (
	id TEXT PRIMARY KEY,
	pack_id TEXT NOT NULL REFERENCES packs(id) ON DELETE CASCADE,
	title TEXT NOT NULL,
	audio_key TEXT NOT NULL,
	peaks TEXT NOT NULL,
	duration_ms INTEGER NOT NULL,
	created_at INTEGER NOT NULL
);
CREATE INDEX pack_sounds_pack ON pack_sounds(pack_id, created_at);

CREATE TABLE pack_uploads (
	upload_id TEXT PRIMARY KEY,
	pack_id TEXT NOT NULL REFERENCES packs(id) ON DELETE CASCADE,
	r2_key TEXT NOT NULL,
	file_name TEXT NOT NULL,
	declared_size INTEGER NOT NULL,
	created_at INTEGER NOT NULL
);

-- Each order freezes what was licensed (file, credit rule, license version), so later edits
-- to the pack never change what an earlier buyer has.
CREATE TABLE pack_orders (
	id TEXT PRIMARY KEY,
	pack_id TEXT NOT NULL REFERENCES packs(id),
	buyer_id TEXT NOT NULL REFERENCES users(id),
	seller_id TEXT NOT NULL REFERENCES users(id),
	status TEXT NOT NULL DEFAULT 'pending',    -- pending | paid | refunding | refunded | expired | failed
	amount_cents INTEGER NOT NULL,
	tax_cents INTEGER NOT NULL DEFAULT 0,
	platform_fee_cents INTEGER NOT NULL,
	processing_fee_cents INTEGER NOT NULL,
	seller_net_cents INTEGER NOT NULL,
	title TEXT NOT NULL,
	zip_key TEXT NOT NULL,
	zip_name TEXT NOT NULL,
	pack_version INTEGER NOT NULL,
	license_version TEXT NOT NULL,
	credit_required INTEGER NOT NULL,
	credit_name TEXT NOT NULL,
	seller_legal_name TEXT NOT NULL,
	buyer_legal_name TEXT NOT NULL,
	acceptance_id TEXT,
	merchant TEXT,
	stripe_session_id TEXT,
	stripe_payment_intent TEXT,
	transfer_reversed INTEGER NOT NULL DEFAULT 0,
	dispute_status TEXT,
	refund_reason TEXT,
	refund_fault TEXT,
	created_at INTEGER NOT NULL,
	paid_at INTEGER,
	first_download_at INTEGER,
	download_count INTEGER NOT NULL DEFAULT 0,
	refunded_at INTEGER
);
CREATE INDEX pack_orders_buyer ON pack_orders(buyer_id, created_at);
CREATE INDEX pack_orders_seller ON pack_orders(seller_id, status);
CREATE INDEX pack_orders_pi ON pack_orders(stripe_payment_intent);
-- One active copy per person per pack.
CREATE UNIQUE INDEX pack_orders_owned ON pack_orders(pack_id, buyer_id) WHERE status = 'paid';
