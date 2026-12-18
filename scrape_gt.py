#!/usr/bin/env python3
"""GameTracker CS 1.6 server scraper with text normalization and auto-tagging."""

import argparse
import json
import os
import random
import re
import sys
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Set, Tuple

import requests
from bs4 import BeautifulSoup

BASE_URL = "https://www.gametracker.com/search/cs/"
DEFAULT_PAGES = 4
DEFAULT_IPP = 50
DEFAULT_OUTPUT = "servers.json"
REQUEST_TIMEOUT = 20

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
    "Accept-Language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7",
    "Referer": "https://www.gametracker.com/search/cs/",
    "DNT": "1",
}

# Replacement of common Latin lookalikes in Cyrillic words
HOMOGLYPHS = str.maketrans({
    "a": "а",
    "e": "е",
    "o": "о",
    "p": "р",
    "c": "с",
    "x": "х",
    "k": "к",
    "m": "м",
    "t": "т",
})

# Regex rules for auto_tags extraction (checked against both lowercased original and normalized text)
TAG_RULES: Dict[str, List[str]] = {
    "public": [
        r"\bpublic\b", r"\bpub\b", r"паблик", r"(?<!\w)паб(?!\w)", r"\bclassic\b",
        r"классик", r"18\+", r"21\+", r"30\+", r"олдскул", r"мясо", r"мясной",
        r"народный", r"вечерний", r"душевный", r"уютный",
    ],
    "classic": [
        r"\bclassic\b", r"классик", r"классика", r"\boldschool\b", r"олдскул",
        r"без\s*модов", r"\bno\s*mods\b", r"\bpure\b", r"\bclean\b",
    ],
    "dust_only": [
        r"dust2?\s*only", r"only\s*dust2?", r"only\s*d2", r"d2\s*only",
        r"24/7\s*dust", r"только\s*даст", r"только\s*dust", r"только\s*д2",
        r"только\s*де\s*даст", r"онли\s*даст", r"онли\s*д2",
    ],
    "de_dust2": [r"\bde_dust2\b", r"\bdust2\b", r"даст2", r"даст\s*2"],
    "inferno": [r"\bde_inferno\b", r"\binferno\b", r"инферно"],
    "nuke": [r"\bde_nuke\b", r"\bnuke\b", r"нюк"],
    "mirage": [r"\bde_mirage\b", r"\bmirage\b", r"мираж"],
    "train": [r"\bde_train\b", r"\btrain\b", r"трейн"],
    "fy_maps": [r"\$2000\$", r"\bfy_pool_day\b", r"\bpool_day\b", r"(?<!\w)fy_"],
    "zombie": [
        r"\bzombie\b", r"\bzombi\b", r"зомби", r"зомбак", r"зомбаки", r"зомбо",
        r"(?<!\w)зм(?!\w)", r"\bzm\b", r"\bplague\b", r"\bbiohazard\b",
        r"немезида", r"\bnemesis\b", r"выживший", r"\bsurvivor\b", r"мутант",
        r"заражение", r"инфекция", r"апокалипсис", r"\bundead\b", r"нежить",
        r"\bumbrella\b", r"амбрелла", r"resident\s*evil", r"обитель\s*зла",
        r"\bcso\b", r"(?<!\w)zm_", r"(?<!\w)ze_",
    ],
    "zm_escape": [r"\bescape\b", r"побег", r"беги", r"(?<!\w)ze_"],
    "csdm": [
        r"\bcsdm\b", r"ксдм", r"(?<!\w)дм(?!\w)", r"\bdm\b", r"\bdeathmatch\b",
        r"дезматч", r"пушки\s*и\s*лазеры", r"\bsentry\b", r"разминка",
        r"\bwarmup\b", r"\bffa\b", r"\brespawn\b",
    ],
    "aim": [
        r"\baim\b", r"аим", r"аимка", r"(?<!\w)хс(?!\w)", r"\bhs\s*only\b",
        r"\bheadshot\b", r"только\s*в\s*голову", r"онли\s*хс", r"(?<!\w)aim_",
    ],
    "awp": [
        r"\bawp\b", r"авп", r"авпшка", r"снайпер", r"\bsniper\b",
        r"\bindia\b", r"\bawp_india\b", r"(?<!\w)awp_",
    ],
    "knife": [
        r"\bknife\b", r"найф", r"ножи", r"ножевой", r"на\s*ножах",
        r"\b1hp\b", r"\b35hp\b", r"35хп", r"(?<!\w)35hp_", r"(?<!\w)1hp_", r"(?<!\w)ka_",
    ],
    "deathrun": [
        r"\bdeathrun\b", r"\bdeath\s*run\b", r"\bdr\b", r"детран", r"дезран",
        r"ловушки", r"кнопка", r"(?<!\w)deathrun_",
    ],
    "surf": [r"\bsurf\b", r"серф", r"сёрф", r"рампы", r"(?<!\w)surf_"],
    "kz": [
        r"\bkz\b", r"\bkreedz\b", r"(?<!\w)кз(?!\w)", r"кридз", r"паркур",
        r"прыжки", r"\bjump\b", r"\bclimbing\b", r"\blj\b",
        r"(?<!\w)kz_", r"(?<!\w)bkz_", r"(?<!\w)lj_",
    ],
    "bhop": [
        r"\bbhop\b", r"\bb-hop\b", r"бхоп", r"банихоп", r"распрыжка",
        r"\bautobhop\b", r"(?<!\w)bhop_",
    ],
    "hns": [
        r"\bhns\b", r"\bhide\s*n\s*seek\b", r"хнс", r"прятки",
        r"догонялки", r"\bblockmaker\b", r"(?<!\w)hns_",
    ],
    "jail": [
        r"\bjail\b", r"\bjailbreak\b", r"\bjb\b", r"джайл", r"тюрьма",
        r"зек", r"саймон", r"охрана", r"(?<!\w)jail_", r"(?<!\w)jb_",
    ],
    "warcraft": [
        r"\bwarcraft\b", r"\bwc3\b", r"\bwar3\b", r"варкрафт", r"вар3",
        r"вк3", r"расы", r"уровни",
    ],
    "gungame": [
        r"\bgungame\b", r"\bgun\s*game\b", r"\bgg\b", r"ган\s*гейм",
        r"гангейм", r"(?<!\w)гг(?!\w)", r"гонка\s*вооружений", r"(?<!\w)gg_",
    ],
    "mix": [
        r"\bmix\b", r"микс", r"миксы", r"\bcw\b", r"(?<!\w)кв(?!\w)",
        r"5x5", r"5х5", r"\bfastcup\b", r"фасткап", r"турнир", r"\beac\b", r"\bclanwar\b",
    ],
    "basebuilder": [
        r"\bbasebuilder\b", r"\bbb\b", r"база", r"строитель",
        r"стройбаза", r"(?<!\w)bb_",
    ],
    "free_vip": [
        r"\bfree\s*vip\b", r"\bvip\s*free\b", r"бесплатный\s*вип",
        r"бесплатная\s*випка", r"вип\s*бесплатно", r"випка\s*бесплатно",
        r"\bvip\s*test\b", r"вип\s*тест", r"халявный\s*вип",
    ],
    "vip": [r"\bvip\b", r"вип", r"випка", r"\bgold\b", r"голд"],
    "parachute": [r"\bparachute\b", r"парашют", r"парашут"],
    "skins": [
        r"\bskins\b", r"скины", r"\bcsgo\b", r"cs:go", r"\bcs2\b",
        r"ксго", r"кс2", r"азимов", r"\basiimov\b", r"перчатки",
    ],
    "1000fps": [
        r"1000\s*fps", r"1000\s*фпс", r"\brehlds\b", r"рехлдс", r"\bregamedll\b",
    ],
    "no_bots": [
        r"\bno\s*bots\b", r"\bnobots\b", r"без\s*ботов", r"\bno\s*fake\b", r"без\s*фейков",
    ],
    "girls_vip": [r"\bgirls\b", r"девушки", r"девушкам"],
    "double_jump": [r"\bdouble\s*jump\b", r"мультипрыжок", r"двойной\s*прыжок"],
    "damager": [r"\bdamager\b", r"дамагер", r"показ\s*урона", r"\bурон\b"],
    "rs": [r"\bresetscore\b", r"обнуление", r"ресет"],
}

# Sub-tags that require `zombie` tag to be present
ZM_SUB_RULES: Dict[str, List[str]] = {
    "zm_plague": [
        r"\bplague\b", r"\bzp\b", r"4\.3", r"5\.0", r"чума",
        r"пушки", r"лазер", r"\blasers\b", r"\bjetpack\b", r"джетпак", r"мины", r"базука",
    ],
    "zm_bio": [r"\bbiohazard\b", r"\bbio\b", r"биохазард", r"био"],
}

COMPILED_TAG_RULES = {
    tag: [re.compile(pat, re.IGNORECASE) for pat in patterns]
    for tag, patterns in TAG_RULES.items()
}
COMPILED_ZM_SUB_RULES = {
    tag: [re.compile(pat, re.IGNORECASE) for pat in patterns]
    for tag, patterns in ZM_SUB_RULES.items()
}


def normalize_text(text: str) -> str:
    """Lowercase text and replace common Latin homoglyphs with Cyrillic letters."""
    return text.lower().translate(HOMOGLYPHS)


def extract_auto_tags(name: str, map_name: str) -> List[str]:
    """Extract mode and feature tags from server name and map."""
    raw_combined = f"{name} {map_name}".lower()
    norm_combined = normalize_text(raw_combined)
    tags: Set[str] = set()

    for tag, patterns in COMPILED_TAG_RULES.items():
        for pat in patterns:
            if pat.search(raw_combined) or pat.search(norm_combined):
                tags.add(tag)
                break

    if "zm_escape" in tags:
        tags.add("zombie")

    if "zombie" in tags:
        for sub_tag, patterns in COMPILED_ZM_SUB_RULES.items():
            for pat in patterns:
                if pat.search(raw_combined) or pat.search(norm_combined):
                    tags.add(sub_tag)
                    break

    if "free_vip" in tags:
        tags.add("vip")

    return sorted(tags)


def is_captcha_or_blocked(html: str) -> bool:
    """Detect common anti-bot / captcha / empty responses."""
    if not html or len(html.strip()) < 500:
        return True
    lower = html.lower()
    markers = (
        "cf-challenge",
        "g-recaptcha",
        "h-captcha",
        "verify you are human",
        "access denied",
        "attention required! | cloudflare",
    )
    return any(m in lower for m in markers)


def parse_country(cell: Any) -> str:
    """Extract 2-letter country code from GameTracker country cell."""
    if not cell:
        return "UN"
    link = cell.find("a")
    if link:
        href = link.get("href") or ""
        m = re.search(r"/search/cs/([A-Z]{2})/", href, re.IGNORECASE)
        if m:
            return m.group(1).upper()
        m = re.search(r"c_country=([A-Z]{2})", href, re.IGNORECASE)
        if m:
            return m.group(1).upper()
    img = cell.find("img")
    if img:
        for attr in ("alt", "title"):
            val = (img.get(attr) or "").strip()
            if len(val) == 2 and val.isalpha():
                return val.upper()
        src = img.get("src") or ""
        m = re.search(r"/([a-z]{2})\.(?:gif|png)$", src, re.IGNORECASE)
        if m:
            return m.group(1).upper()
    text = cell.get_text(strip=True).upper()
    if len(text) == 2 and text.isalpha():
        return text
    return "UN"


def parse_players(cell: Any) -> Tuple[int, int]:
    """Parse '24/32' into (24, 32)."""
    if not cell:
        return 0, 0
    text = cell.get_text(" ", strip=True)
    m = re.search(r"(\d+)\s*/\s*(\d+)", text)
    if m:
        return int(m.group(1)), int(m.group(2))
    return 0, 0


def parse_ip_port(cell: Any) -> str:
    """Extract IP:Port from GameTracker cell."""
    if not cell:
        return ""
    ip_span = cell.select_one("span.ip")
    port_span = cell.select_one("span.port")
    if ip_span and port_span:
        candidate = f"{ip_span.get_text(strip=True)}{port_span.get_text(strip=True)}"
        m = re.search(r"\b(\d{1,3}(?:\.\d{1,3}){3}:\d{2,5})\b", candidate)
        if m:
            return m.group(1)
    text = re.sub(r"\s+", "", cell.get_text("", strip=True))
    m = re.search(r"(\d{1,3}(?:\.\d{1,3}){3}:\d{2,5})", text)
    if m:
        return m.group(1)
    return ""


def parse_page(html: str) -> List[Dict[str, Any]]:
    """Parse one GameTracker search result page into server dicts."""
    soup = BeautifulSoup(html, "html.parser")
    table = soup.select_one("table.table_lst.table_lst_srs")
    if not table:
        table = soup.select_one("table.table_lst")
    if not table:
        return []

    servers: List[Dict[str, Any]] = []
    for row in table.select("tr"):
        cols = row.find_all("td", recursive=False)
        if len(cols) < 8:
            continue

        rank_text = cols[0].get_text(strip=True).rstrip(".")
        if not rank_text.isdigit():
            continue
        rank = int(rank_text)

        name_link = cols[2].find("a")
        name = name_link.get_text(strip=True) if name_link else cols[2].get_text(strip=True)
        if not name:
            continue

        players, max_players = parse_players(cols[3])
        country = parse_country(cols[5])
        ip_port = parse_ip_port(cols[6])
        if not ip_port:
            continue

        map_name = cols[7].get_text(strip=True) or "unknown"

        servers.append({
            "ip": ip_port,
            "name": name,
            "name_norm": normalize_text(name),
            "map": map_name,
            "players": players,
            "max_players": max_players,
            "country": country,
            "rank": rank,
            "auto_tags": extract_auto_tags(name, map_name),
        })

    return servers


EU_COUNTRIES = {
    "AL", "AD", "AT", "BE", "BG", "BA", "BY", "CH", "CY", "CZ", "DE", "DK",
    "EE", "ES", "FI", "FR", "GB", "GR", "HR", "HU", "IE", "IS", "IT", "LT",
    "LU", "LV", "MD", "ME", "MK", "MT", "NL", "NO", "PL", "PT", "RO", "RS",
    "RU", "SE", "SI", "SK", "UA", "UK",
}


def expand_countries(countries: Optional[List[str]]) -> Optional[Set[str]]:
    """Expand country filter list, supporting 'EU' alias."""
    if not countries:
        return None
    expanded: Set[str] = set()
    for code in countries:
        if code == "EU":
            expanded.update(EU_COUNTRIES)
        else:
            expanded.add(code)
    return expanded


def scrape_gametracker(
    pages: int = DEFAULT_PAGES,
    countries: Optional[List[str]] = None,
    ipp: int = DEFAULT_IPP,
) -> Tuple[List[Dict[str, Any]], bool]:
    """Fetch and parse multiple pages from GameTracker. Returns (servers, ok)."""
    session = requests.Session()
    session.headers.update(HEADERS)

    all_servers: List[Dict[str, Any]] = []
    seen_ips: Set[str] = set()
    allowed_countries = expand_countries(countries)
    single_country = (
        countries[0]
        if countries and len(countries) == 1 and countries[0] != "EU"
        else ""
    )
    target_url = f"{BASE_URL}{single_country}/" if single_country else BASE_URL

    for page in range(1, pages + 1):
        params: Dict[str, Any] = {"searchipp": ipp, "searchpge": page}

        try:
            resp = session.get(target_url, params=params, timeout=REQUEST_TIMEOUT)
            resp.raise_for_status()
        except requests.RequestException as exc:
            print(f"[WARN] Request failed on page {page}: {exc}", file=sys.stderr)
            return all_servers, False

        if is_captcha_or_blocked(resp.text):
            print(f"[WARN] Captcha or blocked response on page {page}.", file=sys.stderr)
            return all_servers, False

        page_servers = parse_page(resp.text)
        if not page_servers:
            print(f"[WARN] No servers parsed on page {page}.", file=sys.stderr)
            if page == 1:
                return [], False
            break

        for srv in page_servers:
            if allowed_countries and srv["country"] not in allowed_countries:
                continue
            if srv["ip"] not in seen_ips:
                seen_ips.add(srv["ip"])
                all_servers.append(srv)

        if page < pages:
            time.sleep(random.uniform(1.0, 2.0))

    return all_servers, len(all_servers) > 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Scrape CS 1.6 servers from GameTracker.")
    parser.add_argument(
        "--pages",
        type=int,
        default=int(os.environ.get("GT_PAGES", DEFAULT_PAGES)),
        help="Number of search pages to scrape (default: 4)",
    )
    parser.add_argument(
        "--countries",
        type=str,
        default=os.environ.get("GT_COUNTRIES", ""),
        help="Comma-separated country codes, e.g. RU,UA,KZ (empty = all world)",
    )
    parser.add_argument(
        "--output",
        type=str,
        default=os.environ.get("GT_OUTPUT", DEFAULT_OUTPUT),
        help="Output JSON file path (default: servers.json)",
    )
    args = parser.parse_args()

    countries = [c.strip().upper() for c in args.countries.split(",") if c.strip()]
    servers, ok = scrape_gametracker(pages=args.pages, countries=countries or None)

    if not ok or not servers:
        if os.path.exists(args.output) and os.path.getsize(args.output) > 0:
            print(
                f"[INFO] Keeping existing {args.output} due to scrape failure/empty result.",
                file=sys.stderr,
            )
            return 0
        print("[ERROR] Scrape failed and no existing servers.json to preserve.", file=sys.stderr)
        return 1

    payload = {
        "updated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": "gametracker.com",
        "count": len(servers),
        "servers": servers,
    }

    tmp_path = f"{args.output}.tmp"
    with open(tmp_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2)
    os.replace(tmp_path, args.output)
    print(f"[OK] Saved {len(servers)} servers to {args.output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
