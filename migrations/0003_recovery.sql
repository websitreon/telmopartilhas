CREATE TABLE recovery(driver_id TEXT PRIMARY KEY REFERENCES drivers(id) ON DELETE CASCADE,token_hash TEXT NOT NULL UNIQUE, expires_at TEXT NOT NULL);
CREATE TRIGGER expire_recovery AFTER UPDATE OF active,email,password_hash ON drivers
BEGIN
 DELETE FROM recovery WHERE driver_id=NEW.id;
 DELETE FROM driver_sessions WHERE driver_id=NEW.id;
END;
CREATE INDEX media_album ON media(album_id,is_public,archived);
CREATE INDEX result_session ON results(session_id,position);
CREATE INDEX event_season ON events(season_id,published);
CREATE INDEX public_news ON news(published,created_at);
