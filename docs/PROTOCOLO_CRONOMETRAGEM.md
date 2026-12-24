# API de cronometragem — Telmo Partilhas Rallycross

## Endpoint

`POST /api/timing/pass`

Headers:

```http
Authorization: Bearer <TIMING_INGEST_TOKEN>
Content-Type: application/json
```

Payload:

```json
{
  "pass_id": "decoder-01-000001",
  "session_id": "UUID-DA-SESSAO-ATIVA",
  "transponder_code": "123456789",
  "passed_at": "2026-06-14T11:24:18.327Z"
}
```

- `pass_id`: identificador único fornecido pelo decoder/gateway; evita duplicar a mesma passagem.
- `session_id`: opcional se existir apenas uma sessão live compatível com o transponder.
- `transponder_code`: tem de corresponder ao código atribuído à inscrição do piloto na prova.
- `passed_at`: timestamp ISO 8601 em UTC. Se omitido, usa o instante de receção.

A primeira passagem da sessão cria a referência de tempo. A segunda e seguintes são calculadas como voltas, desde que respeitem o tempo mínimo configurado. Passagens repetidas com o mesmo `pass_id` são ignoradas.

Resposta normal:

```json
{"ok":true,"session_id":"...","lap":{"id":"...","lap_number":1,"lap_time_ms":48327}}
```

Se o transponder não estiver associado a uma inscrição de uma sessão live, devolve HTTP 404. Token inválido devolve HTTP 401.

## Integração física

É necessário conhecer o fabricante/modelo do decoder, o formato de saída (HTTP, UDP, TCP, CSV, serial, MQTT ou outro), o formato do timestamp e como identifica transponders. Se o decoder não conseguir fazer HTTPS, será necessário um pequeno gateway local que converta o protocolo do fabricante para esta API.
