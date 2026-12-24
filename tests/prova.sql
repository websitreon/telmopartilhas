-- Dados fictícios reservados a testes locais
INSERT OR IGNORE INTO events(id,name,start_date,status) VALUES('e','Teste','2026-02-01','live');
INSERT OR IGNORE INTO drivers(id,name,email,password_hash,password_salt) VALUES('a','Teste A','a@example.invalid','-','-'),('b','Teste B','b@example.invalid','-','-');
INSERT OR IGNORE INTO event_entries(id,event_id,driver_id,car_number,transponder_code) VALUES('1','e','a','1','A'),('2','e','b','2','B');
INSERT OR IGNORE INTO race_sessions(id,event_id,name,status) VALUES('a1','e','Teste','live');
INSERT OR IGNORE INTO laps(id,session_id,entry_id,lap_number,lap_time_ms,passed_at) VALUES('f1','a1','1',1,42000,CURRENT_TIMESTAMP),('f2','a1','2',1,40050,CURRENT_TIMESTAMP);
