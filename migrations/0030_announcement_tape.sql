-- An announcement can also run a short line on the scrolling tape (home and battles pages).
-- The tape shows to everyone while the announcement is live, even after they close the pop-up.
ALTER TABLE announcements ADD COLUMN tape_text TEXT;
