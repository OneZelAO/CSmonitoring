export interface ServerPlayer {
  name: string
  score: number
  duration: number
}

export type BotStatus = 'demo' | 'possible' | 'fake'

export interface TopFraggerEntry {
  name: string
  frags: number
  maps: number
  best_map?: string
  best_frags?: number
}

export interface TrustFactors {
  players: number
  retention: number
  rhythm: number
  antifake: number
  maps: number
}

export type PromoKind = 'boost' | 'vip' | 'top' | 'color'

export interface MonitoringEntry {
  source: string
  label?: string
  url?: string
  rank?: number
  promo?: PromoKind[]
  promo_active?: boolean
  promo_first_seen?: string
  promo_last_seen?: string
  promo_label?: string
}

export interface ServerItem {
  ip: string
  name: string
  name_norm?: string
  map: string
  players: number
  max_players: number
  country: string
  rank: number
  auto_tags: string[]
  source?: string
  players_list?: ServerPlayer[]
  fake_bots?: boolean
  has_hltv?: boolean
  bot_status?: BotStatus
  bot_note?: string
  history?: number[]
  trust_score?: number
  map_changes_24h?: number
  map_obs_ticks?: number
  map_changed_at?: string
  map_changed_exact?: boolean
  prev_map?: string
  gm_id?: number
  description?: string
  links?: string[]
  hourly_avg?: number[]
  hourly_seen_mask?: number
  bot_hours_mask?: number
  weekly_avg?: number[]
  weekly_seen_mask?: number
  weekly_bot_mask?: number
  obs_days?: number
  prime_window?: string
  stability_tier?: 'stable' | 'evening' | 'day' | 'night_bots' | 'unstable'
  night_bots_at?: string
  night_bots_cleared_at?: string
  bot_window?: string
  bot_hour_reasons?: Record<string, string>
  top_fraggers?: TopFraggerEntry[]
  frag_is_test?: boolean
  trust_factors?: TrustFactors
  online_rise_at?: string
  peak_hour_msk?: number
  avg_session_min?: number
  monitorings?: MonitoringEntry[]
  promo_baseline_avg?: number
  promo_active_avg?: number
}

const HOMOGLYPH_MAP: Record<string, string> = {
  a: 'а', e: 'е', o: 'о', p: 'р',
  c: 'с', x: 'х', k: 'к', m: 'м', t: 'т',
}

export function normalizeText(str: string): string {
  return (str || '').toLowerCase().replace(/[aeopcxkmt]/g, (ch) => HOMOGLYPH_MAP[ch] || ch)
}

export const TAG_SYNONYMS: Record<string, string[]> = {
  public: ['public', 'pub', 'паблик', 'паблики', 'паб', 'публичный', 'публичные', '18+', '21+', '30+', 'для взрослых', 'мясо', 'мясной', 'народный', 'вечерний', 'душевный', 'уютный', 'общение'],
  classic: ['classic', 'классик', 'классика', 'классический', 'классические', 'классическая', 'oldschool', 'олдскул', 'олдскульный', 'без модов', 'no mods', 'pure', 'clean', 'чистый', 'стандарт', 'ванилла'],
  dust_only: ['dust2 only', 'only dust2', 'only dust', 'only d2', 'd2 only', '24/7 dust', '24/7 dust2', 'только даст', 'только даст2', 'только dust', 'только dust2', 'только д2', 'только де даст', 'онли даст', 'онли даст2', 'онли д2', 'онли dust', 'круглосуточно даст', 'вечный даст'],
  de_dust2: ['de_dust2', 'dust2', 'dust', 'd2', 'д2', 'даст', 'даст2', 'де даст', 'dd', 'dd2', 'дд', 'дд2'],
  inferno: ['de_inferno', 'inferno', 'инферно'],
  nuke: ['de_nuke', 'nuke', 'нюк', 'ядерка'],
  mirage: ['de_mirage', 'mirage', 'мираж'],
  train: ['de_train', 'train', 'трейн', 'поезда'],
  fy_maps: ['fy_', '$2000$', '2000', '2000$', '2к', 'двушка', 'pool_day', 'poolday', 'пул дей', 'пулдей', 'бассейн', 'fy', 'фй', 'snow', 'сноу', 'снег', 'iceworld', 'айсворлд'],
  zombie: ['zombie', 'zombi', 'зомби', 'зомбик', 'зомбики', 'зомби-мод', 'зомби мод', 'зомбак', 'зомбаки', 'зомбо', 'зм', 'zm', 'plague', 'biohazard', 'немезида', 'nemesis', 'выживший', 'survivor', 'мутант', 'мутанты', 'заражение', 'инфекция', 'апокалипсис', 'undead', 'нежить', 'umbrella', 'амбрелла', 'resident evil', 'обитель зла', 'cso', 'zm_', 'ze_'],
  zm_plague: ['plague', 'zp', '4.3', '5.0', 'чума', 'пушки', 'лазер', 'лазеры', 'lasers', 'jetpack', 'джетпак', 'ранец', 'мины', 'базука'],
  zm_escape: ['escape', 'побег', 'беги', 'эскейп', 'ze_'],
  zm_bio: ['biohazard', 'bio', 'биохазард', 'био'],
  csdm: ['csdm', 'ксдм', 'дм', 'dm', 'deathmatch', 'дезматч', 'детматч', 'пушки и лазеры', 'пушки лазеры', 'sentry', 'сентри', 'раздатчик', 'разминка', 'warmup', 'ffa', 'respawn', 'респавн', 'возрождение'],
  aim: ['aim', 'аим', 'аимка', 'аимки', 'хс', 'hs', 'headshot', 'хедшот', 'в голову', 'aim_'],
  awp: ['awp', 'авп', 'авпшка', 'авпшки', 'снайпер', 'снайперка', 'снайперы', 'sniper', 'india', 'awp_india', 'индия', 'awp_'],
  knife: ['knife', 'найф', 'нож', 'ножи', 'ножики', 'ножевой', 'ножевые', 'на ножах', '1hp', '35hp', '35хп', '1хп', 'ka_'],
  deathrun: ['deathrun', 'death run', 'dr', 'детран', 'дезран', 'десран', 'ловушки', 'кнопка', 'кнопки', 'deathrun_'],
  surf: ['surf', 'серф', 'сёрф', 'рампы', 'горки', 'surf_'],
  kz: ['kz', 'kreedz', 'kzm', 'кз', 'кзм', 'кридз', 'паркур', 'прыжки', 'jump', 'climbing', 'lj', 'kz_', 'kzlu_', 'kzro_', 'bkz_', 'lj_'],
  bhop: ['bhop', 'b-hop', 'бхоп', 'банихоп', 'распрыжка', 'распрыг', 'autobhop', 'автобхоп', 'bhop_'],
  hns: ['hns', 'hide n seek', 'хнс', 'прятки', 'догонялки', 'blockmaker', 'блоки', 'hns_'],
  jail: ['jail', 'jailbreak', 'jb', 'джайл', 'джайлы', 'тюрьма', 'тюряга', 'зек', 'зеки', 'саймон', 'начальник', 'охрана', 'бунт', 'jail_', 'jb_'],
  warcraft: ['warcraft', 'wc3', 'war3', 'варкрафт', 'вар3', 'вк3', 'вк', 'расы', 'уровни', 'прокачка', 'магия', 'герои', 'rpg', 'рпг'],
  gungame: ['gungame', 'gun game', 'gg', 'ган гейм', 'гангейм', 'гг', 'гонка вооружений', 'gg_'],
  mix: ['mix', 'микс', 'миксы', 'cw', 'кв', '5x5', '5х5', 'fastcup', 'фасткап', 'турнир', 'eac', 'clanwar', 'кланвар', 'праки'],
  basebuilder: ['basebuilder', 'bb', 'база', 'строитель', 'стройбаза', 'стройка', 'bb_'],
  free_vip: ['free', 'free vip', 'vip free', 'фри вип', 'фрии вип', 'бесплатно', 'бесплатная', 'бесплатный', 'бесплатные', 'бесплатная випка', 'бесплатный вип', 'вип бесплатно', 'випка бесплатно', 'вип даром', 'халява', 'халявный вип', 'халявная випка', 'vip test', 'вип тест', 'тест вип'],
  vip: ['vip', 'вип', 'випка', 'випки', 'випку', 'випкой', 'випок', 'привилегии', 'gold', 'голд', 'премиум', 'premium'],
  parachute: ['parachute', 'парашют', 'парашут', 'парашуты'],
  skins: ['skins', 'скины', 'скинчики', 'модельки', 'csgo', 'cs:go', 'cs2', 'ксго', 'кс2', 'азимов', 'asiimov', 'перчатки'],
  '1000fps': ['1000fps', '1000 fps', '1000фпс', '1000 фпс', 'rehlds', 'рехлдс', 'regamedll', '1000', 'fps', 'фпс', 'low ping', 'низкий пинг', 'no lag', 'без лагов'],
  no_bots: ['no bots', 'nobots', 'без ботов', 'только люди', 'no fake', 'без фейков', 'живые'],
  girls_vip: ['girls', 'girls vip', 'девушки', 'девушкам', 'девушкам вип', 'девушкам бесплатно', 'женский'],
  double_jump: ['double jump', 'мультипрыжок', 'двойной прыжок', 'дабл джамп'],
  damager: ['damager', 'дамагер', 'показ урона', 'урон'],
  rs: ['resetscore', 'обнуление', 'ресет', 'сброс счёта', 'rs'],
}

const MAP_ALIAS_ENTRIES: Array<{ maps: string[]; aliases: string[] }> = [
  { maps: ['de_dust2'], aliases: ['de_dust2', 'dust2', 'd2', 'д2', 'даст2', 'даст', 'де даст', 'dd', 'dd2', 'дд', 'дд2', '2x2', '2х2', 'dust2_2x2'] },
  { maps: ['de_dust2002', 'dust2002', '2002'], aliases: ['2002', 'de_dust2002', 'dust2002', 'даст 2002', 'даст2002'] },
  { maps: ['de_dust'], aliases: ['de_dust', 'dust1', 'первый даст', 'даст1'] },
  { maps: ['de_inferno'], aliases: ['de_inferno', 'inferno', 'инферно'] },
  { maps: ['de_nuke'], aliases: ['de_nuke', 'nuke', 'нюк', 'ядерка'] },
  { maps: ['de_mirage'], aliases: ['de_mirage', 'mirage', 'мираж'] },
  { maps: ['de_train'], aliases: ['de_train', 'train', 'трейн', 'поезда'] },
  { maps: ['de_aztec'], aliases: ['de_aztec', 'aztec', 'ацтек', 'азтек'] },
  { maps: ['de_cbble'], aliases: ['de_cbble', 'cbble', 'cobble', 'cobblestone', 'кэббл', 'кобл', 'замок'] },
  { maps: ['de_tuscan'], aliases: ['de_tuscan', 'tuscan', 'тускан', 'тушкан', 'таскан'] },
  { maps: ['de_clan1_mill', 'de_cpl_mill', 'mill'], aliases: ['de_clan1_mill', 'de_cpl_mill', 'mill', 'милл', 'мельница'] },
  { maps: ['de_kabul'], aliases: ['de_kabul', 'kabul', 'кабул'] },
  { maps: ['de_alexandra', 'alexandra'], aliases: ['de_alexandra', 'alexandra', 'александра'] },
  { maps: ['de_abaddon', 'abaddon'], aliases: ['de_abaddon', 'abaddon', 'абаддон'] },
  { maps: ['de_westwood', 'westwood'], aliases: ['de_westwood', 'westwood', 'вествуд', 'вест', 'дикий запад'] },
  { maps: ['de_eldorado', 'eldorado'], aliases: ['de_eldorado', 'eldorado', 'эльдорадо'] },
  { maps: ['de_vertigo', 'vertigo'], aliases: ['de_vertigo', 'vertigo', 'вертиго', 'небоскрёб'] },
  { maps: ['de_cache', 'cache'], aliases: ['de_cache', 'cache', 'кэш'] },
  { maps: ['de_overpass', 'overpass'], aliases: ['de_overpass', 'overpass', 'оверпасс'] },
  { maps: ['rats'], aliases: ['de_rats', 'cs_rats', 'rats', 'крысы', 'кухня'] },
  { maps: ['de_prodigy', 'prodigy'], aliases: ['de_prodigy', 'prodigy', 'продиджи'] },
  { maps: ['de_chateau', 'chateau'], aliases: ['chateau', 'шато'] },
  { maps: ['de_piranesi', 'piranesi'], aliases: ['piranesi', 'пиранези'] },
  { maps: ['de_irak', 'irak'], aliases: ['de_irak', 'irak', 'ирак'] },
  { maps: ['cs_office', 'office'], aliases: ['cs_office', 'office', 'офис'] },
  { maps: ['cs_italy', 'italy'], aliases: ['cs_italy', 'italy', 'итали', 'италия'] },
  { maps: ['cs_assault', 'assault'], aliases: ['cs_assault', 'assault', 'ассаулт', 'асаулт', 'ангар'] },
  { maps: ['cs_mansion', 'mansion'], aliases: ['cs_mansion', 'mansion', 'меншен', 'мэншн', 'особняк'] },
  { maps: ['cs_estate', 'estate'], aliases: ['cs_estate', 'estate', 'эстейт', 'истейт', 'дача'] },
  { maps: ['cs_militia', 'militia'], aliases: ['cs_militia', 'militia', 'милития', 'милиция'] },
  { maps: ['sauna'], aliases: ['cs_sauna', 'sauna', 'сауна', 'баня'] },
  { maps: ['$2000$', '2000'], aliases: ['$2000$', '2000', '2000$', '2к', 'двушка'] },
  { maps: ['pool_day', 'poolday'], aliases: ['fy_pool_day', 'pool_day', 'poolday', 'пул дей', 'пулдей', 'бассейн'] },
  { maps: ['fy_snow', 'snow'], aliases: ['fy_snow', 'snow', 'сноу', 'снег'] },
  { maps: ['iceworld'], aliases: ['fy_iceworld', 'iceworld', 'айсворлд', 'лёд'] },
  { maps: ['awp_india', 'india'], aliases: ['awp_india', 'india', 'индия'] },
  { maps: ['awp_zigzag', 'zigzag'], aliases: ['awp_zigzag', 'zigzag', 'зигзаг'] },
  { maps: ['awp_lego', 'lego'], aliases: ['awp_lego', 'lego', 'лего'] },
  { maps: ['ak-colt', 'ak_colt'], aliases: ['aim_ak-colt', 'ak-colt', 'ак кольт'] },
  { maps: ['35hp'], aliases: ['35hp', '35хп'] },
  { maps: ['1hp'], aliases: ['1hp', '1хп'] },
]

const NORMALIZED_MAP_ALIASES = MAP_ALIAS_ENTRIES.map((entry) => ({
  maps: entry.maps.map((m) => m.toLowerCase()),
  aliases: entry.aliases.map((a) => ({ raw: a.toLowerCase(), norm: normalizeText(a) })),
}))

const NORMALIZED_SYNONYMS: Record<string, Array<{ raw: string; norm: string }>> = {}
for (const [tag, words] of Object.entries(TAG_SYNONYMS)) {
  NORMALIZED_SYNONYMS[tag] = words.map((w) => ({
    raw: w.toLowerCase(),
    norm: normalizeText(w),
  }))
}

function resolveMatchingTags(tokenRaw: string, tokenNorm: string): Set<string> {
  const matched = new Set<string>()
  for (const [tag, syns] of Object.entries(NORMALIZED_SYNONYMS)) {
    if (tag === tokenRaw || tag.replace(/_/g, ' ') === tokenRaw) {
      matched.add(tag)
      continue
    }
    for (const syn of syns) {
      const exactMatch =
        (tokenRaw.length >= 2 && syn.raw === tokenRaw) ||
        (tokenNorm.length >= 2 && syn.norm === tokenNorm)
      const stemMatch =
        tokenRaw.length >= 5 &&
        syn.raw.length >= 5 &&
        !syn.raw.includes(' ') &&
        (syn.raw.startsWith(tokenRaw.slice(0, 5)) || tokenRaw.startsWith(syn.raw.slice(0, 5)))
      if (exactMatch || stemMatch) {
        matched.add(tag)
        break
      }
    }
  }
  return matched
}

function matchesMapAlias(tokenRaw: string, tokenNorm: string, mapRaw: string, nameRaw: string): boolean {
  for (const entry of NORMALIZED_MAP_ALIASES) {
    const aliasHit = entry.aliases.some(
      (a) =>
        (tokenRaw.length >= 2 && a.raw === tokenRaw) ||
        (tokenNorm.length >= 2 && a.norm === tokenNorm),
    )
    if (!aliasHit) continue
    if (
      entry.maps.some((m) => {
        if (m === 'de_dust' && mapRaw.includes('de_dust2')) return false
        return mapRaw.includes(m) || nameRaw.includes(m)
      })
    ) {
      return true
    }
  }
  return false
}

export function scoreServer(
  srv: ServerItem,
  queryRaw: string,
  tokens: string[],
): { score: number; matchedTags: Set<string>; matchedPlayers: Set<string> } {
  const nameRaw = (srv.name || '').toLowerCase()
  const nameNorm = srv.name_norm || normalizeText(nameRaw)
  const mapRaw = (srv.map || '').toLowerCase()
  const ipRaw = (srv.ip || '').toLowerCase()
  const tags = srv.auto_tags || []
  const playersList = srv.players_list || []
  const queryNorm = normalizeText(queryRaw)

  let totalScore = 0
  let matchedTokens = 0
  const matchedTags = new Set<string>()
  const matchedPlayers = new Set<string>()

  if (queryRaw.length >= 2 && !queryRaw.startsWith('@')) {
    if (ipRaw.includes(queryRaw)) totalScore += 25
    if (mapRaw.includes(queryRaw)) totalScore += 18
    if (nameRaw.includes(queryRaw)) totalScore += 20
    for (const pl of playersList) {
      if (pl.name.toLowerCase().includes(queryRaw)) {
        totalScore += 24
        matchedPlayers.add(pl.name)
      }
    }
  }

  for (const [tag, syns] of Object.entries(NORMALIZED_SYNONYMS)) {
    if (!tags.includes(tag)) continue
    for (const syn of syns) {
      if (syn.raw.includes(' ') && (queryRaw.includes(syn.raw) || queryNorm.includes(syn.norm))) {
        totalScore += 12
        matchedTags.add(tag)
        break
      }
    }
  }

  for (const entry of NORMALIZED_MAP_ALIASES) {
    const phraseHit = entry.aliases.some(
      (a) => a.raw.includes(' ') && (queryRaw.includes(a.raw) || queryNorm.includes(a.norm)),
    )
    if (phraseHit && entry.maps.some((m) => mapRaw.includes(m) || nameRaw.includes(m))) {
      totalScore += 20
      break
    }
  }

  for (const token of tokens) {
    const isPlayerPrefix = token.startsWith('@') && token.length > 1
    const cleanToken = isPlayerPrefix ? token.slice(1) : token
    const tokenNorm = normalizeText(cleanToken)
    let tokenHit = false

    if (isPlayerPrefix) {
      for (const pl of playersList) {
        const pLow = pl.name.toLowerCase()
        if (pLow.includes(cleanToken)) {
          totalScore += 16
          matchedPlayers.add(pl.name)
          tokenHit = true
        }
      }
      if (tokenHit) matchedTokens += 1
      continue
    }

    if (ipRaw.includes(token)) {
      totalScore += 12
      tokenHit = true
    }
    if (mapRaw.includes(token)) {
      totalScore += 8
      tokenHit = true
    }
    if (nameRaw.includes(token)) {
      totalScore += 10
      tokenHit = true
    } else if (nameNorm.includes(tokenNorm)) {
      totalScore += 3
      tokenHit = true
    }

    for (const pl of playersList) {
      const pLow = pl.name.toLowerCase()
      if (pLow.includes(token)) {
        totalScore += 10
        matchedPlayers.add(pl.name)
        tokenHit = true
      }
    }

    if (matchesMapAlias(token, tokenNorm, mapRaw, nameRaw)) {
      totalScore += 20
      tokenHit = true
    }

    const impliedTags = resolveMatchingTags(token, tokenNorm)
    for (const tag of impliedTags) {
      if (tags.includes(tag)) {
        totalScore += 14
        matchedTags.add(tag)
        tokenHit = true
      }
    }

    if (tokenHit) matchedTokens += 1
  }

  if (tokens.length > 0 && matchedTokens < tokens.length) {
    return { score: 0, matchedTags: new Set<string>(), matchedPlayers: new Set<string>() }
  }

  if (matchedTokens === tokens.length && tokens.length > 1) {
    totalScore += 10
  }

  return { score: totalScore, matchedTags, matchedPlayers }
}
