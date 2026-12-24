-- Guardar o quadro oficial anterior na mesma transação que o retira da classificação.
CREATE TABLE result_history(
 revision TEXT NOT NULL,
 session_id TEXT NOT NULL REFERENCES race_sessions(id),
 driver_id TEXT NOT NULL REFERENCES drivers(id),
 position INTEGER NOT NULL,
 snapshot TEXT NOT NULL,
 reopened_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(revision,driver_id)
);
CREATE INDEX result_history_session ON result_history(session_id,reopened_at DESC,revision);
