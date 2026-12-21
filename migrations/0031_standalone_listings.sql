-- Beats that didn't battle: a listing no longer needs a battle entry. Each listing now
-- carries its own title and (for standalone beats) its own public preview.
-- SQLite can't drop NOT NULL in place, so the table is rebuilt (D1: defer FK checks).
-- Rows go out to a plain copy and back into a table created under the real name: dropping a
-- parent that orders point at leaves "missing parent" marks that only fresh INSERTs clear
-- (renaming a filled table doesn't), and the commit then fails.
PRAGMA defer_foreign_keys = true;

CREATE TABLE listings_copy AS SELECT * FROM listings;
DROP TABLE listings;

CREATE TABLE listings (
	id TEXT PRIMARY KEY,
	battle_id TEXT REFERENCES battles(id),          -- NULL = standalone (didn't battle)
	entry_id TEXT UNIQUE REFERENCES entries(id),    -- one listing per battle beat; NULL for standalone
	seller_id TEXT NOT NULL REFERENCES users(id),
	status TEXT NOT NULL DEFAULT 'draft',
	price_cents INTEGER,
	stems_price_cents INTEGER,
	bpm INTEGER,
	music_key TEXT,
	genre TEXT,
	moods TEXT NOT NULL DEFAULT '',
	file_key TEXT, file_name TEXT, file_size INTEGER, file_format TEXT,
	tagged INTEGER NOT NULL DEFAULT 0,
	stems_key TEXT, stems_name TEXT, stems_size INTEGER,
	attested_at INTEGER,
	buyer_id TEXT REFERENCES users(id),
	sold_at INTEGER,
	created_at INTEGER NOT NULL,
	updated_at INTEGER NOT NULL,
	sample_disclosure TEXT, producer_signature TEXT, producer_signed_at INTEGER, license_version TEXT, held_until INTEGER, held_by TEXT,
	listing_version INTEGER NOT NULL DEFAULT 0, producer_credit TEXT, producer_entity TEXT, producer_capacity TEXT, rights_schedule TEXT, producer_acceptance_id TEXT,
	-- New: the beat's own title, and a public preview for standalone beats
	title TEXT,
	preview_key TEXT,            -- MP3 in the audio bucket (standalone only; battle beats use the battle audio)
	preview_peaks TEXT,          -- JSON waveform peaks
	preview_duration_ms INTEGER,
	preview_mode TEXT            -- '30' | '60' | '120' | 'full' (how much buyers can hear)
);

INSERT INTO listings (
	id, battle_id, entry_id, seller_id, status, price_cents, stems_price_cents, bpm, music_key, genre, moods,
	file_key, file_name, file_size, file_format, tagged, stems_key, stems_name, stems_size, attested_at, buyer_id, sold_at, created_at, updated_at,
	sample_disclosure, producer_signature, producer_signed_at, license_version, held_until, held_by,
	listing_version, producer_credit, producer_entity, producer_capacity, rights_schedule, producer_acceptance_id, title
)
SELECT
	l.id, l.battle_id, l.entry_id, l.seller_id, l.status, l.price_cents, l.stems_price_cents, l.bpm, l.music_key, l.genre, l.moods,
	l.file_key, l.file_name, l.file_size, l.file_format, l.tagged, l.stems_key, l.stems_name, l.stems_size, l.attested_at, l.buyer_id, l.sold_at, l.created_at, l.updated_at,
	l.sample_disclosure, l.producer_signature, l.producer_signed_at, l.license_version, l.held_until, l.held_by,
	l.listing_version, l.producer_credit, l.producer_entity, l.producer_capacity, l.rights_schedule, l.producer_acceptance_id,
	(SELECT b.title FROM battles b WHERE b.id = l.battle_id)
FROM listings_copy l;

DROP TABLE listings_copy;
CREATE INDEX listings_status ON listings(status, created_at);
CREATE INDEX listings_seller ON listings(seller_id, status);
CREATE INDEX listings_battle ON listings(battle_id);
