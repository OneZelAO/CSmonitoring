export interface ServerPlayer {
  name: string
  score: number
  duration: number
}

export type BotStatus = 'demo' | 'possible' | 'fake'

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
  obs_days?: number
  prime_window?: string
  stability_tier?: 'stable' | 'evening' | 'day' | 'night_bots' | 'unstable'
  night_bots_at?: string
  night_bots_cleared_at?: string
}

const HOMOGLYPH_MAP: Record<string, string> = {
  a: 'а', e: 'е', o: 'о', p: 'р',
  c: 'с', x: 'х', k: 'к', m: 'м', t: 'т',
}

export function normalizeText(str: string): string {
  return (str || '').toLowerCase().replace(/[aeopcxkmt]/g, (ch) => HOMOGLYPH_MAP[ch] || ch)
}

export const TAG_SYNONYMS: Record<string, string[]> = {
  public: ['public', 'pub', 'паблик', 'паб', 'classic', 'классика', '18+', '21+', '30+', 'олдскул', 'мясо', 'мясной', 'народный', 'вечерний', 'душевный', 'уютный'],
  classic: ['classic', 'классик', 'классика', 'oldschool', 'олдскул', 'без модов', 'no mods', 'pure', 'clean'],
  dust_only: ['dust2 only', 'only dust2', 'only d2', 'd2 only', '24/7 dust', 'только даст', 'только dust', 'только д2', 'только де даст', 'онли даст', 'онли д2'],
  de_dust2: ['de_dust2', 'dust2', 'dust', 'd2', 'даст', 'даст2', 'де даст'],
  inferno: ['de_inferno', 'inferno', 'инферно'],
  nuke: ['de_nuke', 'nuke', 'нюк'],
  mirage: ['de_mirage', 'mirage', 'мираж'],
  train: ['de_train', 'train', 'трейн'],
  fy_maps: ['fy_', '$2000$', '2000', 'pool_day', 'fy'],
  zombie: ['zombie', 'zombi', 'зомби', 'зомби-мод', 'зомби мод', 'зомбак', 'зомбаки', 'зомбо', 'зм', 'zm', 'plague', 'biohazard', 'немезида', 'nemesis', 'выживший', 'survivor', 'мутант', 'заражение', 'инфекция', 'апокалипсис', 'undead', 'нежить', 'umbrella', 'амбрелла', 'resident evil', 'обитель зла', 'cso', 'zm_', 'ze_'],
  zm_plague: ['plague', 'zp', '4.3', '5.0', 'чума', 'пушки', 'лазер', 'lasers', 'jetpack', 'джетпак', 'мины', 'базука'],
  zm_escape: ['escape', 'побег', 'беги', 'ze_'],
  zm_bio: ['biohazard', 'bio', 'биохазард', 'био'],
  csdm: ['csdm', 'ксдм', 'дм', 'dm', 'deathmatch', 'дезматч', 'пушки и лазеры', 'sentry', 'разминка', 'warmup', 'ffa', 'respawn'],
  aim: ['aim', 'аим', 'аимка', 'хс', 'hs', 'headshot', 'в голову', 'aim_'],
  awp: ['awp', 'авп', 'авпшка', 'снайпер', 'sniper', 'india', 'awp_india', 'awp_'],
  knife: ['knife', 'найф', 'ножи', 'ножевой', 'на ножах', '1hp', '35hp', '35хп', 'ka_'],
  deathrun: ['deathrun', 'death run', 'dr', 'детран', 'дезран', 'ловушки', 'кнопка', 'deathrun_'],
  surf: ['surf', 'серф', 'сёрф', 'рампы', 'surf_'],
  kz: ['kz', 'kreedz', 'kzm', 'кз', 'кзм', 'кридз', 'паркур', 'прыжки', 'jump', 'climbing', 'lj', 'kz_', 'kzlu_', 'kzro_', 'bkz_', 'lj_'],
  bhop: ['bhop', 'b-hop', 'бхоп', 'банихоп', 'распрыжка', 'autobhop', 'bhop_'],
  hns: ['hns', 'hide n seek', 'хнс', 'прятки', 'догонялки', 'blockmaker', 'hns_'],
  jail: ['jail', 'jailbreak', 'jb', 'джайл', 'тюрьма', 'зек', 'саймон', 'охрана', 'jail_', 'jb_'],
  warcraft: ['warcraft', 'wc3', 'war3', 'варкрафт', 'вар3', 'вк3', 'расы', 'уровни'],
  gungame: ['gungame', 'gun game', 'gg', 'ган гейм', 'гангейм', 'гг', 'гонка вооружений', 'gg_'],
  mix: ['mix', 'микс', 'миксы', 'cw', 'кв', '5x5', '5х5', 'fastcup', 'фасткап', 'турнир', 'eac', 'clanwar'],
  basebuilder: ['basebuilder', 'bb', 'база', 'строитель', 'стройбаза', 'bb_'],
  free_vip: ['free vip', 'vip free', 'бесплатный вип', 'бесплатная випка', 'вип бесплатно', 'випка бесплатно', 'vip test', 'вип тест', 'халявный вип', 'бесплатный'],
  vip: ['vip', 'вип', 'випка', 'gold', 'голд'],
  parachute: ['parachute', 'парашют', 'парашут'],
  skins: ['skins', 'скины', 'csgo', 'cs:go', 'cs2', 'ксго', 'кс2', 'азимов', 'asiimov', 'перчатки'],
  '1000fps': ['1000fps', '1000 fps', '1000фпс', '1000 фпс', 'rehlds', 'рехлдс', 'regamedll', '1000', 'fps', 'фпс'],
  no_bots: ['no bots', 'nobots', 'без ботов', 'no fake', 'без фейков'],
  girls_vip: ['girls', 'девушки', 'девушкам'],
  double_jump: ['double jump', 'мультипрыжок', 'двойной прыжок'],
  damager: ['damager', 'дамагер', 'показ урона', 'урон'],
  rs: ['resetscore', 'обнуление', 'ресет', 'rs'],
}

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
      if (
        (tokenRaw.length >= 2 && syn.raw === tokenRaw) ||
        (tokenNorm.length >= 2 && syn.norm === tokenNorm)
      ) {
        matched.add(tag)
        break
      }
    }
  }
  return matched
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
        totalScore += 6
        matchedTags.add(tag)
        break
      }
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

    const impliedTags = resolveMatchingTags(token, tokenNorm)
    for (const tag of impliedTags) {
      if (tags.includes(tag)) {
        totalScore += 4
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

export function sanitizeUserText(str: string, maxLen: number): string {
  return (str || '')
    .replace(/https?:\/\/\S+|www\.\S+/gi, '')
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d{1,5})?\b/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen)
}
