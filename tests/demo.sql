-- Apenas em D1 local vazia. As contas de demonstração não permitem iniciar sessão.
INSERT INTO drivers(id,name,email,password_hash,password_salt,active,car_number,category) VALUES
('p1','DEMO A','a@example.invalid','','',0,'11','RX'),('p2','DEMO B','b@example.invalid','','',0,'22','RX');
INSERT INTO championships VALUES ('ch','DEMO');
INSERT INTO seasons VALUES ('season','ch','2026 · DEMO');
INSERT INTO events(id,name,season_id,start_date,status) VALUES('event','Prova DEMO','season','2026-01-01','live');
INSERT INTO event_entries(id,event_id,driver_id,car_number,category,transponder_code) VALUES('a','event','p1','11','RX','T11'),('b','event','p2','22','RX','T22');
INSERT INTO race_sessions(id,event_id,name,status,session_type) VALUES('s','event','Final DEMO','live','final');
INSERT INTO scoring VALUES('rule','season','final','25,18,15','best');
INSERT INTO laps(id,session_id,entry_id,lap_number,lap_time_ms,passed_at,joker) VALUES ('1','s','a',1,42310,'2026-01-01T10:00:00Z',1),('2','s','b',1,42001,'2026-01-01T10:00:01Z',0);
