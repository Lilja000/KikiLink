-- A BC member can be restricted before their first Cloud sign-in.
-- Retain the revision on release to reject stale administrative requests.
CREATE TABLE IF NOT EXISTS addon_bans (
  member_number INTEGER PRIMARY KEY CHECK(member_number BETWEEN 1 AND 9007199254740991 AND member_number <> 72385),
  revision TEXT NOT NULL,
  issued_at INTEGER NOT NULL,
  expires_at INTEGER CHECK(expires_at IS NULL OR expires_at > issued_at),
  details TEXT
) STRICT;
