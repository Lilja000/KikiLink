CREATE TABLE message_media (
  asset_id TEXT PRIMARY KEY REFERENCES storage_assets(id),
  message_id TEXT REFERENCES messages(id) ON DELETE CASCADE,
  direct_id TEXT REFERENCES direct_messages(id) ON DELETE CASCADE,
  CHECK ((message_id IS NULL) <> (direct_id IS NULL))
) STRICT;
CREATE INDEX message_media_groups ON message_media(message_id);
CREATE INDEX message_media_direct ON message_media(direct_id);

CREATE TRIGGER release_group_message_media AFTER UPDATE OF deleted_at ON messages
WHEN NEW.deleted_at IS NOT NULL
BEGIN
  DELETE FROM message_media WHERE message_id = NEW.id;
END;

CREATE TRIGGER release_direct_message_media AFTER UPDATE OF payload ON direct_messages
WHEN NEW.payload IS NULL
BEGIN
  DELETE FROM message_media WHERE direct_id = NEW.id;
END;
