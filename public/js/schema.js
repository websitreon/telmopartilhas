const types = "practice|qualifying|heat|semi_final|final|race";
export const schema = {
  settings: ["Identidade", "editor", "name! value!"],
  news: [
    "Notícias e páginas",
    "editor",
    "title! kind:Notícia|Reportagem|Entrevista|Resumo|Página body! image:@media published:?",
  ],
  sponsors: ["Parceiros", "editor", "name! url:url image:@media"],
  requests: ["Mensagens", "editor", "state:Novo|Em análise|Concluído"],
  albums: ["Álbuns", "photo", "name! event_id:@events category featured:?"],
  media: [
    "Fotografias",
    "photo",
    "title caption album_id:@albums event_id:@events driver_id:@drivers is_public:? download:? archived:?",
  ],
  drivers: [
    "Pilotos",
    "drivers",
    "name! email!:email phone car_number category team team_id:@teams category_id:@categories car bio sponsors social:url portrait:@media active:? featured:?",
  ],
  teams: ["Equipas", "timing", "name!"],
  categories: ["Categorias", "timing", "name!"],
  championships: ["Campeonatos", "timing", "name!"],
  seasons: ["Épocas", "timing", "championship_id!:@championships name!"],
  circuits: ["Circuitos", "timing", "name! location info"],
  events: [
    "Provas",
    "timing",
    "name! championship! season_id:@seasons circuit_id:@circuits venue circuit region country start_date!:date end_date:date status:upcoming|live|completed|cancelled description published:?",
  ],
  event_entries: [
    "Inscrições",
    "timing",
    "event_id!:@events driver_id!:@drivers car_number! category! transponder_code status:confirmed|withdrawn|excluded",
  ],
  race_sessions: [
    "Sessões",
    "timing",
    "event_id!:@events name! session_type:" +
      types +
      " classification_mode:laps_time|best_lap scheduled_at:datetime-local minimum_lap_ms!:number status:scheduled|live|finished|cancelled flag:Sem bandeira|Verde|Amarela|Vermelha|Azul|Xadrez",
  ],
  grid: [
    "Grelha e estados",
    "timing",
    "session_id!:@race_sessions entry_id!:@event_entries place!:number state:OK|DNS|DNF|DSQ",
  ],
  laps: [
    "Voltas",
    "timing",
    "session_id!:@race_sessions entry_id!:@event_entries lap_time_ms!:number joker:? valid:? note",
  ],
  penalties: [
    "Penalizações",
    "timing",
    "session_id!:@race_sessions entry_id!:@event_entries ms!:number points!:number reason!",
  ],
  scoring: [
    "Pontuação",
    "timing",
    "season_id!:@seasons session_type:" + types + " scale! tie:best|grid",
  ],
  notifications: ["Notificações", "drivers", "driver_id!:@drivers body!"],
  users: [
    "Acessos",
    "super",
    "email!:email role:admin|photo|timing|editor|super active:?",
  ],
  permissions: [
    "Permissões extra",
    "super",
    "user_id!:@users scope:photo|timing|editor|drivers",
  ],
  audit_log: ["Auditoria", "super", ""],
};
export function fields(key) {
  return schema[key][2]
    .split(/ +(?=[a-z_]+[!: ]|[a-z_]+$)/)
    .filter(Boolean)
    .map((s) => {
      let [k, t = "text"] = s.split(":");
      return { name: k.replace("!", ""), required: k.endsWith("!"), type: t };
    });
}
