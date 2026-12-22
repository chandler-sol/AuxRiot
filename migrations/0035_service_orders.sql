-- Service orders (mixing, mastering, custom beats…): a signed quote, 50% held by AuxRiot,
-- work delivered through the site, then 50% to unlock the files. Money leaves the hold only
-- through status 'settling', which records each Stripe step so it can resume without repeating.
CREATE TABLE service_orders (
	id TEXT PRIMARY KEY,
	conversation_id TEXT NOT NULL REFERENCES conversations(id),
	service_id TEXT NOT NULL REFERENCES services(id),
	buyer_id TEXT NOT NULL REFERENCES users(id),
	seller_id TEXT NOT NULL REFERENCES users(id),
	-- quoted | withdrawn | paid | started | delivered | revising | settling | completed | closed | canceled | refunded
	status TEXT NOT NULL DEFAULT 'quoted',
	category TEXT NOT NULL,
	title TEXT NOT NULL,
	scope TEXT NOT NULL,
	needs TEXT NOT NULL DEFAULT '',
	files TEXT NOT NULL,
	revisions INTEGER NOT NULL,
	work_days INTEGER NOT NULL,
	price_cents INTEGER NOT NULL,
	deposit_cents INTEGER NOT NULL,
	balance_cents INTEGER NOT NULL,
	fee_pct REAL NOT NULL,
	terms_version TEXT NOT NULL,
	seller_legal_name TEXT NOT NULL,
	seller_acceptance_id TEXT,
	buyer_legal_name TEXT,
	buyer_acceptance_id TEXT,
	quote_expires_at INTEGER NOT NULL,
	deposit_pi TEXT, deposit_tax_cents INTEGER NOT NULL DEFAULT 0, deposit_paid_at INTEGER,
	balance_pi TEXT, balance_tax_cents INTEGER NOT NULL DEFAULT 0, balance_paid_at INTEGER,
	due_at INTEGER,
	extend_to INTEGER,                 -- later deadline the seller asked for, until the buyer answers
	started_at INTEGER, start_note TEXT,
	round INTEGER NOT NULL DEFAULT 0,  -- deliveries made
	revisions_used INTEGER NOT NULL DEFAULT 0,
	delivered_at INTEGER, delivery_note TEXT, sounds_note TEXT,
	preview_key TEXT, preview_peaks TEXT, preview_ms INTEGER, preview_round INTEGER NOT NULL DEFAULT 0,
	revision_note TEXT, revision_due_at INTEGER,
	review_by INTEGER, reminded_at INTEGER,
	issue_at INTEGER, issue_text TEXT, correction_due_at INTEGER,
	settle_to TEXT, settle_error TEXT, settle_since INTEGER, transfer_try INTEGER NOT NULL DEFAULT 0,
	deposit_refund_id TEXT, balance_refund_id TEXT,
	deposit_transfer_id TEXT, balance_transfer_id TEXT,
	deposit_reversal_id TEXT, balance_reversal_id TEXT,
	kept_cents INTEGER, kept_tax_cents INTEGER, fee_cents INTEGER, processing_cents INTEGER, net_cents INTEGER,
	end_reason TEXT, dispute_status TEXT,
	created_at INTEGER NOT NULL, settled_at INTEGER, refunded_at INTEGER
);
CREATE INDEX service_orders_buyer ON service_orders(buyer_id, created_at);
CREATE INDEX service_orders_seller ON service_orders(seller_id, created_at);
CREATE INDEX service_orders_thread ON service_orders(conversation_id, created_at);
CREATE INDEX service_orders_status ON service_orders(status);
CREATE INDEX service_orders_dpi ON service_orders(deposit_pi);
CREATE INDEX service_orders_bpi ON service_orders(balance_pi);

-- Private files: what the buyer supplies, and each delivery.
CREATE TABLE service_files (
	id TEXT PRIMARY KEY,
	order_id TEXT NOT NULL REFERENCES service_orders(id) ON DELETE CASCADE,
	side TEXT NOT NULL,                -- buyer | seller
	round INTEGER NOT NULL DEFAULT 0,  -- which delivery it belongs to (seller files)
	r2_key TEXT NOT NULL,
	name TEXT NOT NULL,
	size INTEGER NOT NULL,
	created_at INTEGER NOT NULL
);
CREATE INDEX service_files_order ON service_files(order_id, side, round);
CREATE TABLE service_uploads (
	upload_id TEXT PRIMARY KEY,
	order_id TEXT NOT NULL REFERENCES service_orders(id) ON DELETE CASCADE,
	user_id TEXT NOT NULL REFERENCES users(id),
	side TEXT NOT NULL,
	r2_key TEXT NOT NULL,
	file_name TEXT NOT NULL,
	declared_size INTEGER NOT NULL,
	created_at INTEGER NOT NULL
);
