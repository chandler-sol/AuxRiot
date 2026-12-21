-- Scheduled promotions ("campaigns"; promos.ts is the paid feed slot, a different thing).
-- Credits only: a campaign can multiply Battle Credits earned or give new accounts bonus
-- credits. Credits never cash out.
CREATE TABLE campaigns (
	id TEXT PRIMARY KEY,
	kind TEXT NOT NULL,                 -- battles | judging | signup
	title TEXT NOT NULL,                -- shown on /credits and in ledger notes
	multiplier REAL NOT NULL DEFAULT 1, -- battles / judging: 1.5, 2, 3 ...
	bonus INTEGER NOT NULL DEFAULT 0,   -- signup: credits per new verified account
	tape_text TEXT,                     -- optional scrolling-bar line while it runs
	starts_at INTEGER NOT NULL,
	ends_at INTEGER NOT NULL,
	cancelled_at INTEGER,
	created_by TEXT NOT NULL,
	created_at INTEGER NOT NULL
);
CREATE INDEX campaigns_window ON campaigns(kind, starts_at, ends_at);
