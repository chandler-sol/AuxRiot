-- Up to 3 subgenre tags from the main genre's list (src/lib/genres.ts), comma-separated like moods.
ALTER TABLE listings ADD COLUMN subgenres TEXT NOT NULL DEFAULT '';
ALTER TABLE packs ADD COLUMN subgenres TEXT NOT NULL DEFAULT '';
