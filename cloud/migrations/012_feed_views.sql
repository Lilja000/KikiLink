ALTER TABLE posts ADD COLUMN view_count INTEGER NOT NULL DEFAULT 0 CHECK(view_count >= 0);

CREATE TABLE feed_views (
  member_number INTEGER NOT NULL REFERENCES users(member_number),
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  PRIMARY KEY (post_id, member_number)
) STRICT, WITHOUT ROWID;

CREATE TRIGGER feed_view_added AFTER INSERT ON feed_views
BEGIN
  UPDATE posts SET view_count = view_count + 1 WHERE id = NEW.post_id;
END;
