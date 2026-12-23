#!/usr/bin/env python3
"""Multi-source CS 1.6 server scraper with strict 7-country filter, deduplication, optional A2S, and auto-tagging."""

import argparse
import concurrent.futures
import html
import json
import math
import os
import random
import re
import statistics
import sys
import threading
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Set, Tuple

import requests
from bs4 import BeautifulSoup

try:
    import a2s  # type: ignore
    HAS_A2S = True
except ImportError:
    HAS_A2S = False

ALLOWED_COUNTRIES = ["RU", "BY", "KZ", "UA", "UZ", "KG", "TJ"]
ALLOWED_COUNTRY_SET = set(ALLOWED_COUNTRIES)

COUNTRY_NAME_TO_CODE: Dict[str, str] = {
    "ru": "RU", "rus": "RU", "russia": "RU", "russian federation": "RU", "россия": "RU", "рф": "RU",
    "by": "BY", "blr": "BY", "belarus": "BY", "беларусь": "BY", "белоруссия": "BY",
    "kz": "KZ", "kaz": "KZ", "kazakhstan": "KZ", "казахстан": "KZ",
    "ua": "UA", "ukr": "UA", "ukraine": "UA", "украина": "UA",
    "uz": "UZ", "uzb": "UZ", "uzbekistan": "UZ", "узбекистан": "UZ",
    "kg": "KG", "kgz": "KG", "kyrgyzstan": "KG", "киргизия": "KG", "кыргызстан": "KG",
    "tj": "TJ", "tjk": "TJ", "tajikistan": "TJ", "таджикистан": "TJ",
}

DEFAULT_OUTPUT = "servers.json"
REQUEST_TIMEOUT = 15

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
    "Accept-Language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7",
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
        r"заражени", r"инфекци", r"апокалипсис", r"\bundead\b", r"нежить",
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
        r"\bkz\b", r"\bkreedz\b", r"\bkzm\b", r"(?<!\w)кз(?!\w)", r"кзм", r"кридз", r"паркур",
        r"прыжки", r"\bjump\b", r"\bclimbing\b", r"\blj\b",
        r"(?<!\w)kz_", r"(?<!\w)kzlu_", r"(?<!\w)kzro_", r"(?<!\w)bkz_", r"(?<!\w)lj_",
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

IP_PORT_RE = re.compile(r"\b(\d{1,3}(?:\.\d{1,3}){3}:\d{2,5})\b")


def normalize_text(text: str) -> str:
    """Lowercase text and replace common Latin homoglyphs with Cyrillic letters."""
    return text.lower().translate(HOMOGLYPHS)


def normalize_country(raw: str) -> str:
    """Normalize country name or code to 2-letter ISO code if in whitelist."""
    cleaned = re.sub(r"[^a-zа-яё\s]", " ", (raw or "").lower()).strip()
    if cleaned in COUNTRY_NAME_TO_CODE:
        return COUNTRY_NAME_TO_CODE[cleaned]
    for key, code in COUNTRY_NAME_TO_CODE.items():
        if len(key) > 2 and key in cleaned:
            return code
    upper = (raw or "").strip().upper()
    if upper in ALLOWED_COUNTRY_SET:
        return upper
    return ""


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

    special_mods = {
        "zombie", "zm_plague", "zm_escape", "zm_bio", "jail", "warcraft",
        "csdm", "gungame", "deathrun", "surf", "hns", "basebuilder",
        "kz", "bhop", "awp", "knife", "mix",
    }
    if tags & special_mods:
        tags.discard("classic")

    return sorted(tags)


def is_captcha_or_blocked(html: str) -> bool:
    """Detect anti-bot / captcha / empty responses."""
    if not html or len(html.strip()) < 500:
        return True
    lower = html.lower()
    markers = (
        "cf-challenge",
        "g-recaptcha",
        "h-captcha",
        "verify you are human",
        "attention required! | cloudflare",
    )
    return any(m in lower for m in markers)


def polite_pause() -> None:
    """Sleep 1-2 seconds between requests."""
    time.sleep(random.uniform(1.0, 2.0))


def build_server_record(
    ip_port: str,
    name: str,
    map_name: str,
    players: int,
    max_players: int,
    country: str,
    rank: int,
    source: str,
) -> Dict[str, Any]:
    """Create standardized server dict."""
    clean_name = re.sub(r"\s+", " ", name).strip()
    clean_map = (map_name or "unknown").strip()
    return {
        "ip": ip_port.strip(),
        "name": clean_name,
        "name_norm": normalize_text(clean_name),
        "map": clean_map,
        "players": max(0, int(players)),
        "max_players": max(0, int(max_players)),
        "country": country,
        "rank": int(rank) if rank else 9999,
        "auto_tags": extract_auto_tags(clean_name, clean_map),
        "source": source,
    }


def merge_server(servers_by_ip: Dict[str, Dict[str, Any]], incoming: Dict[str, Any]) -> None:
    """Strictly deduplicate by IP:PORT, merging tags, sources, and freshest fields."""
    key = incoming["ip"]
    if key not in servers_by_ip:
        servers_by_ip[key] = incoming
        return

    existing = servers_by_ip[key]

    # Merge sources
    sources = {s.strip() for s in existing["source"].split(",") if s.strip()}
    sources.update(s.strip() for s in incoming["source"].split(",") if s.strip())
    existing["source"] = ", ".join(sorted(sources))

    # Merge tags
    existing["auto_tags"] = sorted(set(existing["auto_tags"]) | set(incoming["auto_tags"]))

    # Keep more informative name
    generic_names = {"counter-strike 1.6", "cs 1.6", "unknown", ""}
    inc_name = incoming["name"]
    cur_name = existing["name"]
    if cur_name.lower() in generic_names or (
        inc_name.lower() not in generic_names and len(inc_name) > len(cur_name)
    ):
        existing["name"] = inc_name
        existing["name_norm"] = incoming["name_norm"]

    # Keep non-empty map
    if existing["map"] in ("", "unknown") and incoming["map"] not in ("", "unknown"):
        existing["map"] = incoming["map"]

    # Keep fresher/higher non-zero player counts
    if incoming["max_players"] > 0 and (
        existing["max_players"] == 0 or incoming["players"] > existing["players"]
    ):
        existing["players"] = incoming["players"]
        existing["max_players"] = incoming["max_players"]
    if incoming.get("gm_id") and not existing.get("gm_id"):
        existing["gm_id"] = incoming["gm_id"]

    # Keep better rank
    if incoming["rank"] < existing["rank"]:
        existing["rank"] = incoming["rank"]


# ---------------------------------------------------------------------------
# Source 1: TSARVAR
# ---------------------------------------------------------------------------

def scrape_tsarvar(session: requests.Session, max_pages: int = 20) -> List[Dict[str, Any]]:
    """Scrape TSARVAR CS 1.6 servers and filter strictly by ALLOWED_COUNTRIES."""
    results: List[Dict[str, Any]] = []
    for page in range(1, max_pages + 1):
        url = (
            "https://tsarvar.com/ru/servers/counter-strike-1.6"
            if page == 1
            else f"https://tsarvar.com/ru/servers/counter-strike-1.6?page={page}"
        )
        try:
            resp = session.get(url, timeout=REQUEST_TIMEOUT)
            if resp.status_code != 200 or is_captcha_or_blocked(resp.text):
                print(f"[TSARVAR] Skip p{page}: status={resp.status_code}", file=sys.stderr)
                break

            soup = BeautifulSoup(resp.text, "html.parser")
            items = soup.select("li.srvLs-i")
            if not items:
                break

            for idx, item in enumerate(items, start=1):
                geo_el = item.select_one(".srvLs-iGeo")
                geo_text = geo_el.get_text(strip=True) if geo_el else ""
                geo_title = (geo_el.get("title") or "") if geo_el else ""
                country = normalize_country(geo_text) or normalize_country(geo_title)
                if country not in ALLOWED_COUNTRY_SET:
                    continue

                m_ip = IP_PORT_RE.search(item.get_text(" ", strip=True))
                if not m_ip:
                    continue

                name_el = item.select_one(".srvLs-iName")
                name = name_el.get_text(" ", strip=True) if name_el else ""
                if not name:
                    continue

                map_el = item.select_one(".srvLs-iMap")
                map_name = map_el.get_text(strip=True) if map_el else "unknown"

                cur_el = item.select_one(".srvLs-iPlCur")
                max_el = item.select_one(".srvLs-iPlMax")
                if cur_el and max_el:
                    players = int(re.sub(r"\D", "", cur_el.get_text()) or 0)
                    max_players = int(re.sub(r"\D", "", max_el.get_text()) or 0)
                else:
                    players, max_players = 0, 0

                results.append(build_server_record(
                    ip_port=m_ip.group(1),
                    name=name,
                    map_name=map_name,
                    players=players,
                    max_players=max_players,
                    country=country,
                    rank=(page - 1) * 50 + idx,
                    source="tsarvar",
                ))
        except Exception as exc:
            print(f"[TSARVAR] Error p{page}: {exc}", file=sys.stderr)
            break

        if page < max_pages:
            polite_pause()

    print(f"[TSARVAR] Collected {len(results)} rows", file=sys.stderr)
    return results


# ---------------------------------------------------------------------------
# Source 2: GS4u
# ---------------------------------------------------------------------------

def scrape_gs4u(session: requests.Session, max_pages: int = 18) -> List[Dict[str, Any]]:
    """Scrape GS4u CS 1.6 servers and filter strictly by ALLOWED_COUNTRIES."""
    results: List[Dict[str, Any]] = []
    for page in range(1, max_pages + 1):
        url = f"https://www.gs4u.net/ru/cs16/page-{page}"
        try:
            resp = session.get(url, timeout=REQUEST_TIMEOUT)
            if resp.status_code != 200 or is_captcha_or_blocked(resp.text):
                print(f"[GS4u] Skip p{page}: status={resp.status_code}", file=sys.stderr)
                break

            soup = BeautifulSoup(resp.text, "html.parser")
            rows = soup.select("tr.hover-parent")
            if not rows:
                break

            for idx, row in enumerate(rows, start=1):
                country_el = row.select_one("td.contryname span[title], td.contryname img[alt]")
                country_raw = (country_el.get("title") or country_el.get("alt") or "") if country_el else ""
                country = normalize_country(country_raw)
                if country not in ALLOWED_COUNTRY_SET:
                    continue

                ip_td = row.select_one("td.ipport")
                m_ip = IP_PORT_RE.search(ip_td.get_text(" ", strip=True) if ip_td else "")
                if not m_ip:
                    continue

                name_el = row.select_one("td.servername a[href*='server'], td.servername .gs4u-servername-content a, td.servername")
                name = name_el.get_text(" ", strip=True) if name_el else ""
                if not name:
                    continue

                pl_el = row.select_one("td.players")
                m_pl = re.search(r"(\d+)\s*/\s*(\d+)", pl_el.get_text(" ", strip=True) if pl_el else "")
                players, max_players = (int(m_pl.group(1)), int(m_pl.group(2))) if m_pl else (0, 0)

                map_el = row.select_one("td.mapname")
                map_name = map_el.get_text(strip=True) if map_el else "unknown"

                rank_el = row.select_one("td.rating")
                rank_text = re.sub(r"\D", "", rank_el.get_text() if rank_el else "")
                rank = int(rank_text) if rank_text else (page - 1) * 50 + idx

                results.append(build_server_record(
                    ip_port=m_ip.group(1),
                    name=name,
                    map_name=map_name,
                    players=players,
                    max_players=max_players,
                    country=country,
                    rank=rank,
                    source="gs4u",
                ))
        except Exception as exc:
            print(f"[GS4u] Error p{page}: {exc}", file=sys.stderr)
            break

        if page < max_pages:
            polite_pause()

    print(f"[GS4u] Collected {len(results)} rows", file=sys.stderr)
    return results


# ---------------------------------------------------------------------------
# Source 3: Monitoring-CS
# ---------------------------------------------------------------------------

def scrape_monitoring_cs(session: requests.Session, max_pages: int = 5) -> List[Dict[str, Any]]:
    """Scrape monitoring-cs.ru and filter strictly by ALLOWED_COUNTRIES."""
    results: List[Dict[str, Any]] = []
    for page in range(1, max_pages + 1):
        url = "https://monitoring-cs.ru/" if page == 1 else f"https://monitoring-cs.ru/page/{page}/"
        try:
            resp = session.get(url, timeout=REQUEST_TIMEOUT)
            if resp.status_code != 200 or is_captcha_or_blocked(resp.text):
                print(f"[Monitoring-CS] Skip p{page}: status={resp.status_code}", file=sys.stderr)
                break

            soup = BeautifulSoup(resp.text, "html.parser")
            rows = soup.select("tr.on")
            if not rows:
                break

            for idx, row in enumerate(rows, start=1):
                flag_el = row.select_one("img.flag")
                flag_raw = ""
                if flag_el:
                    flag_raw = flag_el.get("alt") or flag_el.get("title") or ""
                    if not flag_raw:
                        cls = " ".join(flag_el.get("class") or [])
                        m_cls = re.search(r"flag[_-]([a-z]{2})\b", cls, re.IGNORECASE)
                        if m_cls:
                            flag_raw = m_cls.group(1)
                country = normalize_country(flag_raw)
                if country not in ALLOWED_COUNTRY_SET:
                    continue

                m_ip = IP_PORT_RE.search(row.get_text(" ", strip=True))
                if not m_ip:
                    continue

                title_el = row.select_one("a.server_title")
                name = title_el.get_text(" ", strip=True) if title_el else ""
                name = IP_PORT_RE.sub("", name).strip()
                if not name or re.search(r"(\bv34\b|cs:s|\bcss\b|counter-strike:\s*source)", name, re.IGNORECASE):
                    continue

                cols = row.find_all("td", recursive=False)
                players, max_players = 0, 0
                if len(cols) >= 4:
                    m_pl = re.search(r"(\d+)\s*/\s*(\d+)", cols[3].get_text(" ", strip=True))
                    if m_pl:
                        players, max_players = int(m_pl.group(1)), int(m_pl.group(2))

                results.append(build_server_record(
                    ip_port=m_ip.group(1),
                    name=name,
                    map_name="unknown",
                    players=players,
                    max_players=max_players,
                    country=country,
                    rank=(page - 1) * 50 + idx,
                    source="monitoring-cs",
                ))
        except Exception as exc:
            print(f"[Monitoring-CS] Error p{page}: {exc}", file=sys.stderr)
            break

        if page < max_pages:
            polite_pause()

    print(f"[Monitoring-CS] Collected {len(results)} rows", file=sys.stderr)
    return results


# ---------------------------------------------------------------------------
# Source 5: Servera-CS16
# ---------------------------------------------------------------------------

def scrape_servera_cs16(session: requests.Session, max_pages: int = 4) -> List[Dict[str, Any]]:
    """Scrape Servera-CS16.ru CS 1.6 servers and filter strictly by ALLOWED_COUNTRIES."""
    results: List[Dict[str, Any]] = []
    for page in range(1, max_pages + 1):
        url = "https://servera-cs16.ru/" if page == 1 else f"https://servera-cs16.ru/page/{page}"
        try:
            resp = session.get(url, timeout=REQUEST_TIMEOUT)
            if resp.status_code != 200 or is_captcha_or_blocked(resp.text):
                print(f"[Servera-CS16] Skip p{page}: status={resp.status_code}", file=sys.stderr)
                break

            soup = BeautifulSoup(resp.text, "html.parser")
            rows = soup.select("tr.serv")
            if not rows:
                break

            for idx, row in enumerate(rows, start=1):
                loc_img = row.select_one("td.tab_location img")
                country = normalize_country((loc_img.get("title") or loc_img.get("alt") or "ru") if loc_img else "ru")
                if country not in ALLOWED_COUNTRY_SET:
                    continue

                ip_el = row.select_one("td.tab_ipport")
                m_ip = IP_PORT_RE.search(ip_el.get_text(" ", strip=True) if ip_el else row.get_text(" ", strip=True))
                if not m_ip:
                    continue

                name_el = row.select_one("td.tab_name a")
                name = name_el.get_text(" ", strip=True) if name_el else ""
                if not name or re.search(r"(\bv34\b|cs:s|\bcss\b|counter-strike:\s*source)", name, re.IGNORECASE):
                    continue

                map_el = row.select_one("td.tab_map")
                map_name = map_el.get_text(" ", strip=True) if map_el else "unknown"

                pl_el = row.select_one("td.tab_players")
                players, max_players = 0, 0
                if pl_el:
                    m_pl = re.search(r"(\d+)\s*/\s*(\d+)", pl_el.get_text(" ", strip=True))
                    if m_pl:
                        players, max_players = int(m_pl.group(1)), int(m_pl.group(2))

                rec = build_server_record(
                    ip_port=m_ip.group(1),
                    name=name,
                    map_name=map_name or "unknown",
                    players=players,
                    max_players=max_players,
                    country=country,
                    rank=(page - 1) * 100 + idx,
                    source="servera-cs16",
                )
                href = str(name_el.get("href") or "").strip() if name_el else ""
                if href:
                    rec["_servera_url"] = href
                results.append(rec)
        except Exception as exc:
            print(f"[Servera-CS16] Error p{page}: {exc}", file=sys.stderr)
            break

        if page < max_pages:
            polite_pause()

    print(f"[Servera-CS16] Collected {len(results)} rows", file=sys.stderr)
    return results


# ---------------------------------------------------------------------------
# Optional UDP A2S_INFO / A2S_PLAYER live verification
# ---------------------------------------------------------------------------


def decode_goldsrc(raw: Any) -> str:
    """Decode GoldSrc bytes safely (UTF-8 -> CP1251 -> Latin-1)."""
    if raw is None:
        return ""
    if isinstance(raw, str):
        text = raw
    else:
        text = ""
        for enc in ("utf-8", "cp1251", "latin-1"):
            try:
                text = raw.decode(enc)
                break
            except UnicodeDecodeError:
                continue
        if not text:
            text = raw.decode("utf-8", errors="replace")
    cleaned = "".join(ch for ch in text if ch >= " " or ch == "\t")
    return cleaned.strip()


HLTV_RE = re.compile(
    r"\b(hltv|gotv|demo|dem|rec|record|recorder|tv|spec|spectator|stats|bot_tv|auto\s*demo|pov)\b",
    re.IGNORECASE,
)


def is_hltv_player(p: Dict[str, Any]) -> bool:
    """Return True if player looks like an HLTV/demo spectator bot."""
    name = str(p.get("name", ""))
    score = int(p.get("score", 0) or 0)
    return bool(HLTV_RE.search(name)) and score == 0


GEN_WRAPPER_RE = re.compile(r"^xXx_.+_xXx$", re.IGNORECASE)
GEN_TAG_PREFIX_RE = re.compile(
    r"^(?:-=[A-Za-z0-9]{2,4}=-|\[(?:DD2|RUS|18|UA|ZP|PRO|SIB|MSK|TOP|BY|KZ|NSK|SPB|WAR|VIP|CCCP)\]|(?:NSK|MSK|BY|SIB|DD2|UA|RUS|PRO|TOP|KZ|SPB|WAR|VIP|CCCP)\|)(.+)$",
    re.IGNORECASE,
)
LEET_MIX_RE = re.compile(r"(?:[013457][A-Za-z]|[A-Za-z][013457][A-Za-z])")
GEN_WORDS = {
    "shadow", "5h4d0w", "strelok", "57r3l0k", "bratan", "legend", "l3g3nd",
    "sanek", "54n3k", "kefir", "k3f1r", "storm", "570rm", "wolf", "w0lf",
    "sniper", "joker", "j0k3r", "rebel", "killer", "k1ll3r", "komar", "lexa",
    "banzai", "frost", "fr057", "tolyan", "pro", "pr0", "drago", "dr4g0",
    "falcon", "hunter", "bandit", "b4nd17", "vovan", "nomad", "viper", "v1p3r",
    "sokol", "tank", "t4nk", "neo", "n30", "maxim", "boss", "phantom", "hawk",
    "h4wk", "vasya", "v45y4", "rush", "ru5h", "noob", "n00b", "gansta", "crow",
    "reaper", "r34p3r", "medved", "zaika", "z41k4", "slayer", "den", "titan",
    "t174n", "smoke", "anton", "pirat", "dimon", "maniac", "ghost", "cobra",
    "beast", "king", "blade", "tiger", "sasha", "pasha", "dima", "roma",
    "oleg", "igor", "vlad", "artem", "misha", "kolya", "vitya", "serega",
}


def is_generated_bot_nick(name: str) -> bool:
    """Detect bot nicknames from CS 1.6 nick generators (e.g. xXx_54N3K_xXx)."""
    s = str(name or "").strip()
    if not s or len(s) > 28:
        return False
    if GEN_WRAPPER_RE.match(s):
        return True
    m = GEN_TAG_PREFIX_RE.match(s)
    if m:
        core = re.sub(r"\d+$", "", m.group(1)).lower()
        if core in GEN_WORDS or LEET_MIX_RE.search(m.group(1)):
            return True
    if " " not in s and len(s) <= 16 and LEET_MIX_RE.search(s):
        core = re.sub(r"\d+$", "", s).lower()
        if core in GEN_WORDS or len(re.findall(r"[013457]", s)) >= 2:
            return True
    m2 = re.match(r"^([A-Za-z0-9]+?)(\d{2,3})$", s)
    if m2 and m2.group(1).lower() in GEN_WORDS:
        return True
    return False


def classify_bots(
    info_players: int,
    info_bots: int,
    max_players: int,
    players: List[Dict[str, Any]],
    actual_players_count: int,
    min_bots: int = 3,
) -> Tuple[Optional[str], Optional[str]]:
    """Classify server bot presence into ('fake' | 'possible' | 'demo' | None, bot_note)."""
    n = actual_players_count
    if max_players > 32:
        return "fake", f"Спуфинг слотов GoldSrc: {max_players} > 32"
    if max_players > 0 and info_players > max_players:
        return "fake", f"Спуфинг A2S_INFO: онлайн {info_players} больше слотов {max_players}"

    # 1. Check 100% fake / heavy bot padding (never flag score=0 alone!)
    if info_players >= 6 and n > 0:
        diff = info_players - info_bots - n
        if diff >= 5:
            return "fake", f"Спуфинг A2S_INFO: заявлено {info_players}, в списке {n}"

    if info_bots >= 8 or (info_bots >= 5 and (info_players - info_bots) <= 1):
        return "fake", f"Сервер заполнен ботами ({info_bots} из {info_players})"

    non_hltv = [p for p in players if not is_hltv_player(p)]
    m = len(non_hltv)

    if any(
        (int(p.get("score", 0) or 0) >= 300 and float(p.get("duration", 0) or 0) < 1800.0)
        or (int(p.get("score", 0) or 0) >= 150 and float(p.get("duration", 0) or 0) < 300.0)
        for p in non_hltv
    ):
        return "fake", "Аномальная статистика: 300+ фрагов менее чем за 30 мин"

    bot_prefixed = [
        p for p in non_hltv if str(p.get("name", "")).lstrip().upper().startswith("[BOT]")
    ]
    bot_prefix_count = len(bot_prefixed)
    if bot_prefix_count >= 5 or (m > 0 and bot_prefix_count * 2 >= m and bot_prefix_count >= 2):
        return "fake", f"Игроков с префиксом [BOT]: {bot_prefix_count} из {m}"

    gen_nicks = [str(p.get("name", "")).strip() for p in non_hltv if is_generated_bot_nick(p.get("name", ""))]
    gen_nick_count = len(gen_nicks)
    if gen_nick_count >= 5 and m > 0 and (gen_nick_count / m) >= 0.80:
        sample = ", ".join(gen_nicks[:3])
        return "fake", f"Генератор ников ({gen_nick_count} из {m}): {sample}"

    if bot_prefix_count >= min_bots:
        sample = ", ".join(str(p.get("name", "")).strip() for p in bot_prefixed[:3])
        return "possible", f"Префикс [BOT] ({bot_prefix_count}): {sample}"
    if gen_nick_count >= min_bots:
        sample = ", ".join(gen_nicks[:3])
        return "possible", f"Подозрительные ники ({gen_nick_count}): {sample}"

    if m >= 6:
        scores = [int(p.get("score", 0) or 0) for p in non_hltv]
        durations = [max(0.0, float(p.get("duration", 0.0) or 0.0)) for p in non_hltv]
        names = [
            str(p.get("name", "")).strip()
            for p in non_hltv
            if str(p.get("name", "")).strip() not in ("", "Connecting...")
        ]
        max_dur = max(durations)
        min_dur = min(durations)
        dur_spread = max_dur - min_dur
        dur_std = statistics.pstdev(durations) if m > 1 else 0.0
        unique_scores = len(set(scores))
        dup_count = len(names) - len(set(names))

        if max_dur == 0.0:
            return "fake", f"У всех {m} игроков нулевое время в игре"
        if dup_count >= 3:
            return "fake", f"Дублирующиеся ники ({dup_count} совпадений)"
        if max_dur >= 180.0 and dur_std < 15.0 and dur_spread < 45.0 and unique_scores <= 2:
            return "fake", f"Массовый вход: {m} игроков с одним таймингом и 0 фрагов"
        if min_dur > 3600.0 and dur_std < 30.0 and m >= 8:
            return "fake", f"Залипший онлайн: {m} игроков более 1 часа подряд"

    # 2. Check possible playing bots
    if m >= 6:
        nonzero_durs = sorted(int(d) for d in durations if d >= 30.0)
        if len(nonzero_durs) >= 6:
            diffs = [nonzero_durs[i + 1] - nonzero_durs[i] for i in range(len(nonzero_durs) - 1)]
            quantized = sum(1 for d in diffs if d > 0 and d % 60 == 0)
            if diffs and quantized >= len(diffs) * 0.75:
                return "possible", "Ровный шаг времени входа (возможен плагин FakeFull)"

    if info_bots >= min_bots:
        return "possible", f"Играющих ботов в A2S_INFO: {info_bots}"
    if info_players >= 6 and n > 0 and (info_players - info_bots - n) >= min_bots:
        return "possible", f"Расхождение списка игроков: {info_players} vs {n}"

    # 3. Check legit HLTV / Demo spectator bots
    hltv_players = [p for p in players if is_hltv_player(p)]
    if hltv_players:
        nicks = ", ".join(p["name"] for p in hltv_players[:2])
        return "demo", f"Демо-бот (HLTV) в наблюдателях: {nicks}"
    if 1 <= info_bots <= 2:
        return "demo", f"Служебный бот в A2S_INFO ({info_bots} — вероятно HLTV/демо)"

    return None, None


def detect_has_hltv(info_bots: int, players: List[Dict[str, Any]]) -> bool:
    """Return True whenever an HLTV/demo spectator bot is present, regardless of other flags."""
    if any(is_hltv_player(p) for p in players):
        return True
    return 1 <= info_bots <= 2


def parse_timeleft_seconds(raw: Any) -> Optional[int]:
    """Parse amx_timeleft / mp_timeleft values like '18:20', '1:05:10', or '1100' into seconds."""
    s = str(raw or "").strip()
    if not s:
        return None
    if ":" in s:
        parts = s.split(":")
        try:
            nums = [int(float(p)) for p in parts]
        except ValueError:
            return None
        if len(nums) == 2:
            return max(0, nums[0] * 60 + nums[1])
        if len(nums) == 3:
            return max(0, nums[0] * 3600 + nums[1] * 60 + nums[2])
        return None
    try:
        return max(0, int(float(s)))
    except ValueError:
        return None


def inspect_a2s_rules(
    addr: Tuple[str, int], timeout: float = 0.7, min_bots: int = 3
) -> Tuple[Optional[int], Optional[str], Optional[str], Optional[str]]:
    """Query A2S_RULES once to compute map elapsed seconds, bot/redirect CVARs, and sv_contact."""
    if not HAS_A2S:
        return None, None, None, None
    try:
        rules = a2s.rules(addr, timeout=timeout)
    except Exception:
        return None, None, None, None
    if not isinstance(rules, dict):
        return None, None, None, None
    lower_rules = {str(k).lower(): v for k, v in rules.items()}
    sv_contact = str(lower_rules.get("sv_contact") or "").strip() or None

    # Map elapsed calculation
    elapsed_sec: Optional[int] = None
    try:
        timelimit_min = float(lower_rules.get("mp_timelimit") or 0)
    except (TypeError, ValueError):
        timelimit_min = 0.0
    if 0 < timelimit_min <= 300:
        timelimit_sec = int(timelimit_min * 60)
        raw_left = lower_rules.get("amx_timeleft") or lower_rules.get("mp_timeleft")
        if raw_left is not None:
            left_sec = parse_timeleft_seconds(raw_left)
            if left_sec is not None and 0 <= left_sec <= timelimit_sec:
                elapsed_sec = timelimit_sec - left_sec

    # Bot / redirect plugin CVAR detection
    plugin_status: Optional[str] = None
    plugin_note: Optional[str] = None
    for rk in ("redirect_server", "amx_redirect_ip", "sv_redirect", "xredirect_server"):
        rv = str(lower_rules.get(rk) or "").strip()
        if rv and rv not in ("0", "none", "off", "false"):
            return elapsed_sec, "fake", f"Редирект-плагин в A2S_RULES ({rk})", sv_contact

    for bk in (
        "yapb_quota", "pb_minbots", "pb_maxbots", "bot_quota",
        "zb_quota", "rc_bot_quota", "ff_players", "amx_fake_players",
        "fake_players", "fakefull_players",
    ):
        raw_b = lower_rules.get(bk)
        if raw_b is None:
            continue
        try:
            bval = int(float(str(raw_b).strip()))
        except (TypeError, ValueError):
            bval = 0
        if bval >= 5:
            plugin_status = "fake"
            plugin_note = f"Бот-плагин в A2S_RULES ({bk}={bval})"
            break
        if min_bots <= bval <= 4 and not plugin_status:
            plugin_status = "possible"
            plugin_note = f"Бот-плагин в A2S_RULES ({bk}={bval})"

    return elapsed_sec, plugin_status, plugin_note, sv_contact


def fetch_players_safe(addr: Tuple[str, int], timeout: float = 1.0, retries: int = 0) -> Optional[List[Any]]:
    """Query A2S_PLAYER with retries. Returns None on error/timeout."""
    for attempt in range(retries + 1):
        try:
            return a2s.players(addr, timeout=timeout, encoding=None)
        except Exception:
            if attempt < retries:
                time.sleep(0.15 * (attempt + 1))
                continue
            return None
    return None


def _probe_single_a2s(srv: Dict[str, Any], prev_cache: Dict[str, Dict[str, Any]]) -> None:
    """Query A2S_INFO and A2S_PLAYER with anti-flap fallback."""
    if not HAS_A2S:
        return
    ip, port_str = srv["ip"].split(":", 1)
    addr = (ip, int(port_str))

    try:
        info = a2s.info(addr, timeout=0.9, encoding=None)
        protocol = getattr(info, "protocol", None)
        app_id = getattr(info, "app_id", None)
        game_desc = decode_goldsrc(getattr(info, "game", b"")).lower() if getattr(info, "game", None) else ""
        if (
            (protocol is not None and int(protocol) not in (47, 48))
            or (app_id is not None and int(app_id) == 240)
            or "source" in game_desc
        ):
            srv["_not_cs16"] = True
            return
        if getattr(info, "map_name", None):
            m = decode_goldsrc(info.map_name)
            if m:
                srv["map"] = m
        if getattr(info, "player_count", None) is not None and getattr(info, "max_players", None):
            srv["players"] = int(info.player_count)
            srv["max_players"] = int(info.max_players)
        if getattr(info, "server_name", None):
            n = re.sub(r"\s+", " ", decode_goldsrc(info.server_name)).strip()
            if n:
                srv["name"] = n
                srv["name_norm"] = normalize_text(n)
        srv["auto_tags"] = extract_auto_tags(srv["name"], srv["map"])

        # Compute exact map start time via A2S_RULES when map changed or not yet recorded
        if srv.get("players", 0) > 0:
            old_srv_chk = prev_cache.get(srv["ip"])
            old_m = str(old_srv_chk.get("map") or "").strip().lower() if old_srv_chk else ""
            cur_m = str(srv.get("map") or "").strip().lower()
            need_rules = (
                not old_srv_chk
                or not old_srv_chk.get("map_changed_at")
                or (old_m not in ("", "unknown") and cur_m not in ("", "unknown") and old_m != cur_m)
            )
            if need_rules:
                _h_msk = (datetime.now(timezone.utc) + timedelta(hours=3)).hour
                _min_bots = 4 if (_h_msk >= 23 or _h_msk < 8) else 3
                elapsed_sec, r_status, r_note, sv_contact = inspect_a2s_rules(addr, timeout=0.7, min_bots=_min_bots)
                if elapsed_sec is not None and elapsed_sec >= 0:
                    srv["_rules_map_changed_at"] = (
                        datetime.now(timezone.utc) - timedelta(seconds=elapsed_sec)
                    ).strftime("%Y-%m-%dT%H:%M:%SZ")
                if r_status:
                    srv["_rules_bot_status"] = r_status
                    srv["_rules_bot_note"] = r_note
                if sv_contact:
                    srv["_sv_contact"] = sv_contact

        info_bots = int(getattr(info, "bot_count", 0) or 0)
        plist: List[Dict[str, Any]] = []
        actual_players_count = 0
        players_ok = False

        if srv["players"] > 0:
            raw_players = fetch_players_safe(addr, timeout=0.9, retries=0)
            if raw_players is not None:
                players_ok = True
                actual_players_count = len(raw_players)
                for p in raw_players:
                    pname = decode_goldsrc(getattr(p, "name", b"")) or "Connecting..."
                    dur = getattr(p, "duration", 0.0)
                    dur_sec = int(max(0.0, dur)) if isinstance(dur, (int, float)) and math.isfinite(dur) else 0
                    plist.append({
                        "name": pname[:32],
                        "score": int(getattr(p, "score", 0) or 0),
                        "duration": dur_sec,
                    })
                if plist:
                    srv["players_list"] = plist
            else:
                # Anti-flap: reuse recent players_list if A2S_PLAYER temporarily timed out
                old = prev_cache.get(srv["ip"])
                if old and old.get("players_list") and int(old.get("players_fail_streak", 0)) < 3:
                    srv["players_list"] = old["players_list"]
                    srv["players_fail_streak"] = int(old.get("players_fail_streak", 0)) + 1
                    if old.get("bot_status"):
                        srv["bot_status"] = old["bot_status"]
                    if old.get("bot_note"):
                        srv["bot_note"] = old["bot_note"]
                    if old.get("fake_bots"):
                        srv["fake_bots"] = True
                    return

        if players_ok or srv["players"] == 0:
            if detect_has_hltv(info_bots, plist):
                srv["has_hltv"] = True
            _h_msk = (datetime.now(timezone.utc) + timedelta(hours=3)).hour
            _min_bots = 4 if (_h_msk >= 23 or _h_msk < 8) else 3
            bot_status, bot_note = classify_bots(
                srv["players"], info_bots, srv["max_players"], plist, actual_players_count, min_bots=_min_bots
            )
            r_b_status = srv.pop("_rules_bot_status", None)
            r_b_note = srv.pop("_rules_bot_note", None)
            if r_b_status == "fake" or (r_b_status == "possible" and bot_status in (None, "demo")):
                bot_status = r_b_status
                bot_note = r_b_note
            if bot_status:
                srv["bot_status"] = bot_status
                if bot_note:
                    srv["bot_note"] = bot_note
                if bot_status == "fake":
                    srv["fake_bots"] = True
        elif srv["players"] >= 15:
            srv["bot_status"] = "fake"
            srv["bot_note"] = f"Скрыт список игроков при онлайне {srv['players']}"
            srv["fake_bots"] = True

        # Hostname jumping & double-query instability check for suspicious servers without players_list
        if srv.get("players", 0) >= 15 and not srv.get("players_list"):
            old_srv = prev_cache.get(srv["ip"])
            old_name = old_srv.get("name_norm") if old_srv else ""
            if old_name and srv.get("name_norm") and old_name != srv["name_norm"]:
                srv["bot_status"] = "fake"
                srv["bot_note"] = "Скачущее название сервера при скрытом списке игроков"
                srv["fake_bots"] = True
            elif srv.get("players", 0) >= 20:
                try:
                    time.sleep(0.6)
                    info2 = a2s.info(addr, timeout=0.7, encoding=None)
                    p2 = int(getattr(info2, "player_count", srv["players"]) or 0)
                    n2 = re.sub(r"\s+", " ", decode_goldsrc(getattr(info2, "server_name", b""))).strip()
                    if abs(p2 - srv["players"]) >= 5 or (n2 and n2 != srv["name"]):
                        srv["bot_status"] = "fake"
                        srv["bot_note"] = "Нестабильный ответ A2S при повторном опросе"
                        srv["fake_bots"] = True
                except Exception:
                    pass
    except Exception:
        pass


def verify_with_a2s(
    servers: List[Dict[str, Any]],
    prev_cache: Dict[str, Dict[str, Any]],
    max_workers: int = 100,
) -> None:
    """Refresh live map/players/bot_status via UDP A2S."""
    if not HAS_A2S or not servers:
        return
    with concurrent.futures.ThreadPoolExecutor(max_workers=max_workers) as pool:
        list(pool.map(lambda s: _probe_single_a2s(s, prev_cache), servers))


def load_custom_servers(path: str = "custom_servers.txt") -> List[Dict[str, Any]]:
    """Load manually submitted servers from custom_servers.txt."""
    if not os.path.exists(path):
        return []
    rows: List[Dict[str, Any]] = []
    try:
        with open(path, "r", encoding="utf-8") as fh:
            for raw_line in fh:
                line = raw_line.split("#", 1)[0].strip()
                if not line:
                    continue
                parts = line.split()
                ip_port = parts[0].strip()
                if ":" not in ip_port:
                    continue
                host, port_s = ip_port.rsplit(":", 1)
                if not host or not port_s.isdigit():
                    continue
                port = int(port_s)
                if not (1 <= port <= 65535):
                    continue
                country = parts[1].upper() if len(parts) > 1 and parts[1].upper() in ALLOWED_COUNTRY_SET else "RU"
                rows.append(
                    build_server_record(
                        ip_port=f"{host}:{port}",
                        name=f"CS 1.6 Server ({host}:{port})",
                        map_name="unknown",
                        players=0,
                        max_players=32,
                        country=country,
                        rank=9999,
                        source="Custom",
                    )
                )
    except Exception as exc:
        print(f"[WARN] Failed to read {path}: {exc}", file=sys.stderr)
    return rows


def scrape_gamemonitoring(session: requests.Session, max_per_country: Optional[int] = None) -> List[Dict[str, Any]]:
    """Fetch online CS 1.6 servers for all 7 CIS countries via open GameMonitoring REST JSON API."""
    rows: List[Dict[str, Any]] = []
    seen: Set[str] = set()
    country_limits = {
        "RU": 800,
        "UA": 200,
        "KZ": 200,
        "BY": 150,
        "UZ": 100,
        "KG": 100,
        "TJ": 100,
    }
    page_limit = 100

    for country, cap in country_limits.items():
        target_cap = max_per_country if max_per_country is not None else cap
        offset = 0
        while offset < target_cap:
            limit = min(page_limit, target_cap - offset)
            try:
                resp = session.get(
                    "https://api.gamemonitoring.net/servers",
                    params={
                        "game": 10,
                        "country": country,
                        "status": 1,
                        "limit": limit,
                        "offset": offset,
                    },
                    timeout=REQUEST_TIMEOUT,
                )
                resp.raise_for_status()
                payload = resp.json()
            except Exception as exc:
                print(f"[WARN] GameMonitoring API error ({country}, offset={offset}): {exc}", file=sys.stderr)
                break

            items = payload.get("response", {}).get("items", [])
            if not isinstance(items, list) or not items:
                break

            for idx, item in enumerate(items, start=1):
                if not isinstance(item, dict):
                    continue
                ip_port = str(item.get("connect") or "").strip()
                if not ip_port and item.get("ip") and item.get("port"):
                    ip_port = f"{item['ip']}:{item['port']}"
                if not ip_port or ":" not in ip_port or ip_port in seen:
                    continue
                item_country = normalize_country(str(item.get("country") or country))
                if item_country not in ALLOWED_COUNTRY_SET:
                    continue

                seen.add(ip_port)
                rec = build_server_record(
                    ip_port=ip_port,
                    name=str(item.get("name") or ip_port),
                    map_name=str(item.get("map") or "unknown"),
                    players=int(item.get("numplayers") or 0),
                    max_players=int(item.get("maxplayers") or 0),
                    country=item_country,
                    rank=offset + idx,
                    source="gamemonitoring",
                )
                if item.get("id"):
                    rec["gm_id"] = item["id"]
                rows.append(rec)

            if len(items) < limit:
                break
            offset += limit
            time.sleep(0.35)

    print(f"[INFO] gamemonitoring: fetched {len(rows)} servers", file=sys.stderr)
    return rows


def parse_gm_description(raw: Any) -> str:
    """Parse GameMonitoring plain text or Editor.js JSON paragraph array into clean text."""
    if not raw:
        return ""
    s = str(raw).strip()
    if not s:
        return ""
    if s.startswith("["):
        try:
            blocks = json.loads(s)
            if isinstance(blocks, list):
                lines: List[str] = []
                for blk in blocks:
                    if not isinstance(blk, dict):
                        continue
                    data = blk.get("data") or {}
                    txt = str(data.get("text") or "")
                    if not txt and isinstance(data.get("items"), list):
                        txt = "\n".join(str(x) for x in data["items"] if x)
                    txt = re.sub(r"<br\s*/?>", "\n", txt, flags=re.IGNORECASE)
                    txt = re.sub(r"<[^>]+>", "", txt)
                    txt = html.unescape(txt).strip()
                    if txt:
                        lines.append(txt)
                s = "\n".join(lines)
        except Exception:
            pass
    s = html.unescape(s.replace("\r\n", "\n").replace("\r", "\n"))
    s = re.sub(r"<br\s*/?>", "\n", s, flags=re.IGNORECASE)
    s = re.sub(r"<[^>]+>", "", s)
    s = re.sub(r"\n{3,}", "\n\n", s).strip()
    return s[:800]


LINK_RE = re.compile(
    r"(?:https?://)?(?:vk\.com/[a-zA-Z0-9_.\-/]+|t\.me/[a-zA-Z0-9_.\-/]+|discord\.(?:gg|com/invite)/[a-zA-Z0-9_\-]+|"
    r"[a-zA-Z0-9](?:[a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?\.(?:ru|su|net|com|org|ua|kz|uz|by|pro|site|online|fun|gg|me|info|club|top|xyz|pw|tv)(?:/[^\s<>\"'\)\]]*)?)",
    re.IGNORECASE,
)
_LINK_BLACKLIST = {"tsarvar.com", "varq.net", "qucs.net", "servera-cs16.ru", "gamemonitoring.net", "gamemonitoring.ru", "valvesoftware.com"}


def extract_server_links(*texts: Optional[str]) -> List[str]:
    """Extract normalized unique website/VK/Telegram/Discord links from server name, sv_contact, or description."""
    out: List[str] = []
    seen: Set[str] = set()
    for raw in texts:
        if not raw:
            continue
        for m in LINK_RE.finditer(str(raw)):
            token = m.group(0).strip().rstrip(".,;:!?)]}\"'")
            if not token or re.match(r"^\d+\.\d+", token):
                continue
            url = token if re.match(r"^https?://", token, re.IGNORECASE) else f"https://{token}"
            host_part = url.split("://", 1)[1].split("/", 1)[0].lower()
            if any(bad in host_part for bad in _LINK_BLACKLIST):
                continue
            if host_part in ("vk.com", "t.me", "discord.gg") and "/" not in url.split("://", 1)[1]:
                continue
            norm = f"https://{host_part}" + ("/" + url.split("://", 1)[1].split("/", 1)[1] if "/" in url.split("://", 1)[1] else "")
            key = norm.lower().rstrip("/")
            if key not in seen:
                seen.add(key)
                out.append(norm)
            if len(out) >= 4:
                return out
    return out


def _merge_links(srv: Dict[str, Any], new_links: List[str]) -> None:
    if not new_links:
        return
    existing: List[str] = list(srv.get("links") or [])
    seen = {u.lower().rstrip("/") for u in existing}
    for u in new_links:
        k = u.lower().rstrip("/")
        if k not in seen:
            seen.add(k)
            existing.append(u)
        if len(existing) >= 4:
            break
    if existing:
        srv["links"] = existing


def enrich_descriptions(servers: List[Dict[str, Any]], prev_cache: Dict[str, Dict[str, Any]], batch_limit: int = 250) -> None:
    """Carry over cached descriptions/links and fetch new ones from GameMonitoring and HTML detail pages."""
    gm_fetch: List[Dict[str, Any]] = []
    html_fetch: List[Dict[str, Any]] = []

    for srv in servers:
        sv_contact = srv.pop("_sv_contact", None)
        old_srv = prev_cache.get(srv["ip"])
        if old_srv:
            if old_srv.get("links"):
                _merge_links(srv, list(old_srv["links"]))
            if old_srv.get("description"):
                srv["description"] = old_srv["description"]
                srv["desc_checked"] = True
            elif old_srv.get("desc_checked"):
                srv["desc_checked"] = True
            if old_srv.get("html_desc_checked"):
                srv["html_desc_checked"] = True

        _merge_links(srv, extract_server_links(srv.get("name"), sv_contact, srv.get("description")))

        if srv.get("bot_status") == "fake":
            srv.pop("_servera_url", None)
            continue

        if srv.get("gm_id") and not srv.get("desc_checked"):
            gm_fetch.append(srv)
        elif not srv.get("description") and not srv.get("html_desc_checked"):
            html_fetch.append(srv)
        else:
            srv.pop("_servera_url", None)

    def _fetch_gm_one(srv: Dict[str, Any]) -> None:
        gid = srv.get("gm_id")
        if not gid:
            return
        try:
            r = requests.get(
                f"https://api.gamemonitoring.net/servers/{gid}",
                headers={"User-Agent": "Mozilla/5.0"},
                timeout=4,
            )
            if r.status_code == 200:
                resp = r.json().get("response") or {}
                desc = parse_gm_description(resp.get("description"))
                if desc:
                    srv["description"] = desc
                _merge_links(srv, extract_server_links(resp.get("sv_contact"), desc))
                srv["desc_checked"] = True
        except Exception:
            pass

    if gm_fetch:
        with concurrent.futures.ThreadPoolExecutor(max_workers=20) as pool:
            list(pool.map(_fetch_gm_one, gm_fetch[:batch_limit]))

    def _fetch_html_one(srv: Dict[str, Any]) -> None:
        s_url = srv.pop("_servera_url", None)
        try:
            if s_url:
                full_url = s_url if s_url.startswith("http") else f"https://servera-cs16.ru{s_url if s_url.startswith('/') else '/' + s_url}"
                r = requests.get(full_url, headers={"User-Agent": "Mozilla/5.0"}, timeout=4)
                if r.status_code == 200 and not is_captcha_or_blocked(r.text):
                    soup = BeautifulSoup(r.text, "html.parser")
                    for el in soup.select("div.descr"):
                        txt = el.get_text(" ", strip=True)
                        if not txt or "Виджет для голосования" in txt:
                            continue
                        txt = re.sub(r"^Описание\s*:\s*", "", txt, flags=re.IGNORECASE).strip()
                        if txt:
                            srv["description"] = txt[:800]
                            _merge_links(srv, extract_server_links(txt))
                            break
                    srv["html_desc_checked"] = True
                    return

            ts_url = f"https://tsarvar.com/ru/servers/counter-strike-1.6/{srv['ip']}"
            r = requests.get(ts_url, headers={"User-Agent": "Mozilla/5.0"}, timeout=4)
            if r.status_code == 200 and not is_captcha_or_blocked(r.text):
                soup = BeautifulSoup(r.text, "html.parser")
                ext_links: List[str] = []
                for a in soup.select(".srvPage-cont a[href]"):
                    href = str(a.get("href") or "").strip()
                    if href.startswith("http"):
                        ext_links.extend(extract_server_links(href))
                _merge_links(srv, ext_links)
                for cont in soup.select(".srvPage-cont"):
                    lbl = cont.select_one(".srvPage-contLabelText")
                    if lbl and "Инфо от админа" in lbl.get_text():
                        body = cont.select_one(".srvPage-contText, .srvPage-info, .srvPage-descr")
                        if body:
                            btxt = body.get_text(" ", strip=True)
                            if btxt and "Ещё никто не получил доступ" not in btxt:
                                srv["description"] = btxt[:800]
                                _merge_links(srv, extract_server_links(btxt))
                        break
                srv["html_desc_checked"] = True
        except Exception:
            pass

    if html_fetch:
        with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
            list(pool.map(_fetch_html_one, html_fetch[:80]))

    for srv in servers:
        srv.pop("_servera_url", None)


def update_hourly_profile(
    srv: Dict[str, Any],
    old_srv: Dict[str, Any],
    now_msk: datetime,
    now_ts: int,
) -> None:
    """Maintain 7-day 24h MSK online profile, prime playable window, and day/night bot transitions."""
    h_msk = now_msk.hour
    old_avg = old_srv.get("hourly_avg")
    if isinstance(old_avg, list) and len(old_avg) == 24:
        hourly_avg = [float(x) for x in old_avg]
    else:
        hourly_avg = [0.0] * 24

    seen_mask = int(old_srv.get("hourly_seen_mask", 0) or 0)
    bot_mask = int(old_srv.get("bot_hours_mask", 0) or 0)
    obs_ticks = min(2016, int(old_srv.get("obs_ticks", 0) or 0) + 1)
    srv["obs_ticks"] = obs_ticks
    srv["obs_days"] = max(1, obs_ticks // 288) if obs_ticks >= 288 else 1

    players = int(srv.get("players", 0) or 0)
    if not (seen_mask & (1 << h_msk)):
        hourly_avg[h_msk] = float(players)
        seen_mask |= (1 << h_msk)
    else:
        hourly_avg[h_msk] = round(hourly_avg[h_msk] * 0.96 + players * 0.04, 1)

    hist = srv.get("history") or []
    sw_hist = srv.get("map_switch_hist") or []
    night_hours = {21, 22, 23, 0, 1, 2, 3, 4, 5, 6, 7}
    is_bot_now = srv.get("bot_status") in ("possible", "fake") or bool(srv.get("fake_bots"))
    night_flat_suspect = (
        h_msk in night_hours
        and len(hist) >= 12
        and 6 <= players <= 24
        and (max(hist[-12:]) - min(hist[-12:])) <= 1
        and sum(sw_hist) == 0
    )

    raw_reasons = old_srv.get("bot_hour_reasons")
    bot_reasons: Dict[str, str] = (
        {str(k): str(v) for k, v in raw_reasons.items() if str(v).strip()}
        if isinstance(raw_reasons, dict)
        else {}
    )

    if is_bot_now or night_flat_suspect:
        bot_mask |= (1 << h_msk)
        reason_txt = (
            str(srv.get("bot_note") or "").strip()
            if is_bot_now
            else f"Ровный онлайн {players}/{srv.get('max_players', 32)} >1 ч без смены карты"
        )
        if reason_txt:
            bot_reasons[str(h_msk)] = reason_txt[:140]
        if h_msk in night_hours:
            if not old_srv.get("night_bots_at") or old_srv.get("night_bots_cleared_at"):
                srv["night_bots_at"] = now_msk.strftime("%H:%M МСК")
            srv["night_bots_ts"] = now_ts
        elif old_srv.get("night_bots_at"):
            old_ts = int(old_srv.get("night_bots_ts", 0) or 0)
            if old_ts > 0 and (now_ts - old_ts) < 48 * 3600:
                srv["night_bots_at"] = old_srv["night_bots_at"]
                srv["night_bots_ts"] = old_ts
    else:
        old_ts = int(old_srv.get("night_bots_ts", 0) or 0)
        if old_ts > 0 and (now_ts - old_ts) < 48 * 3600 and old_srv.get("night_bots_at"):
            srv["night_bots_at"] = old_srv["night_bots_at"]
            srv["night_bots_ts"] = old_ts
            if old_srv.get("night_bots_cleared_at"):
                srv["night_bots_cleared_at"] = old_srv["night_bots_cleared_at"]
            else:
                srv["night_bots_cleared_at"] = now_msk.strftime("%H:%M МСК")
        elif old_ts > 0 and (now_ts - old_ts) >= 48 * 3600:
            bot_mask = 0
            bot_reasons = {}

    srv["hourly_avg"] = hourly_avg
    srv["hourly_seen_mask"] = seen_mask
    srv["bot_hours_mask"] = bot_mask
    if bot_reasons:
        srv["bot_hour_reasons"] = bot_reasons

    # Compute exact or hourly bot window (only when bots were actually observed)
    nb_at = str(srv.get("night_bots_at") or "").replace(" МСК", "").strip()
    nb_clr = str(srv.get("night_bots_cleared_at") or "").replace(" МСК", "").strip()
    if nb_at and nb_clr:
        srv["bot_window"] = f"{nb_at}–{nb_clr} МСК"
    elif bot_mask > 0:
        b_start, b_len = 0, 0
        c_start, c_len = 0, 0
        for idx in range(48):
            if (bot_mask & (1 << (idx % 24))) != 0:
                if c_len == 0:
                    c_start = idx
                c_len += 1
                if c_len > b_len and c_len <= 24:
                    b_len = c_len
                    b_start = c_start
            else:
                c_len = 0
        if b_len >= 1:
            srv["bot_window"] = f"{b_start % 24:02d}:00–{(b_start + b_len) % 24:02d}:00 МСК"
    elif nb_at:
        srv["bot_window"] = f"с {nb_at} МСК"

    # Compute longest playable window (avg >= 8 real players, no bots)
    playable = [
        bool((seen_mask & (1 << i)) and hourly_avg[i] >= 8.0 and not (bot_mask & (1 << i)))
        for i in range(24)
    ]
    best_start, best_len = 0, 0
    if all(playable):
        best_start, best_len = 0, 24
    else:
        cur_start, cur_len = 0, 0
        for idx in range(48):
            if playable[idx % 24]:
                if cur_len == 0:
                    cur_start = idx
                cur_len += 1
                if cur_len > best_len and cur_len <= 24:
                    best_len = cur_len
                    best_start = cur_start
            else:
                cur_len = 0

    if best_len >= 1:
        s_h = best_start % 24
        e_h = (best_start + best_len) % 24
        srv["prime_window"] = f"{s_h:02d}:00–{e_h:02d} МСК"

    if srv.get("night_bots_at") and not srv.get("night_bots_cleared_at"):
        srv["stability_tier"] = "night_bots"
    elif best_len >= 4:
        srv["stability_tier"] = "stable"
    elif srv.get("night_bots_at"):
        srv["stability_tier"] = "night_bots"
    elif best_len >= 2:
        peak_h = max(range(24), key=lambda x: hourly_avg[x] if (seen_mask & (1 << x)) else -1.0)
        srv["stability_tier"] = "evening" if peak_h in {17, 18, 19, 20, 21, 22, 23, 0, 1, 2} else "day"
    elif obs_ticks >= 288:
        srv["stability_tier"] = "unstable"

    seen_hours = [h for h in range(24) if (seen_mask & (1 << h))]
    if seen_hours:
        peak_h = max(seen_hours, key=lambda h: hourly_avg[h])
        peak_val = hourly_avg[peak_h]
        if peak_val >= 4.0:
            srv["peak_hour_msk"] = peak_h
        rise_thresh = max(6.0, peak_val * 0.45)
        for h in range(6, 24):
            if (seen_mask & (1 << h)) and hourly_avg[h] >= rise_thresh and not (bot_mask & (1 << h)):
                prev_h = (h - 1) % 24
                if not (seen_mask & (1 << prev_h)) or hourly_avg[prev_h] < rise_thresh:
                    srv["online_rise_at"] = f"~{h:02d}:00 МСК"
                    break


_GENERIC_FRAG_NICKS = {"player", "unnamed", "connecting...", "hltv", "counter-strike", "server"}


def update_weekly_fraggers(
    srv: Dict[str, Any],
    old_srv: Dict[str, Any],
    now_msk: datetime,
) -> None:
    """Track per-map frags and build Monday 08:00 MSK weekly Top-5 fraggers per server."""
    if srv.get("bot_status") == "fake" or srv.get("fake_bots"):
        return

    shifted = now_msk - timedelta(hours=8)
    week_start_msk = (shifted - timedelta(days=shifted.weekday())).replace(
        hour=8, minute=0, second=0, microsecond=0
    )
    week_key = week_start_msk.strftime("%Y-%m-%dT08:00")
    msk_tz = timezone(timedelta(hours=3))
    now_msk_aware = now_msk.replace(tzinfo=msk_tz) if now_msk.tzinfo is None else now_msk.astimezone(msk_tz)
    is_test = now_msk_aware < datetime(2026, 12, 21, 8, 0, 0, tzinfo=msk_tz)
    srv["frag_week"] = week_key
    if is_test:
        srv["frag_is_test"] = True

    same_week = old_srv.get("frag_week") == week_key
    raw_pool = old_srv.get("frag_pool") if same_week and isinstance(old_srv.get("frag_pool"), list) else []
    raw_live = old_srv.get("frag_live") if same_week and isinstance(old_srv.get("frag_live"), dict) else {}

    pool_map: Dict[str, Dict[str, Any]] = {}
    for entry in raw_pool:
        if isinstance(entry, dict) and entry.get("n"):
            pool_map[str(entry["n"])] = {
                "n": str(entry["n"]),
                "f": int(entry.get("f", 0) or 0),
                "m": int(entry.get("m", 0) or 0),
                "bm": str(entry.get("bm") or ""),
                "bf": int(entry.get("bf", 0) or 0),
            }

    def _commit_session(pname: str, pscore: int, pmap: str) -> None:
        if pscore <= 0:
            return
        cur = pool_map.get(pname)
        if not cur:
            pool_map[pname] = {"n": pname, "f": pscore, "m": 1, "bm": pmap, "bf": pscore}
        else:
            cur["f"] += pscore
            cur["m"] += 1
            if pscore > cur["bf"]:
                cur["bf"] = pscore
                cur["bm"] = pmap

    cur_map = str(srv.get("map") or "unknown").strip()
    new_live: Dict[str, List[Any]] = {}
    seen_now: Set[str] = set()

    for p in srv.get("players_list") or []:
        pname = str(p.get("name") or "").strip()
        plower = pname.lower()
        if (
            len(pname) < 2
            or plower in _GENERIC_FRAG_NICKS
            or plower.startswith("[bot]")
            or plower.startswith("bot_")
            or is_generated_bot_nick(pname)
        ):
            continue
        score = int(p.get("score", 0) or 0)
        if score <= 0 or score > 500:
            continue
        seen_now.add(pname)
        prev_entry = raw_live.get(pname)
        if isinstance(prev_entry, list) and len(prev_entry) == 2:
            prev_score = int(prev_entry[0] or 0)
            prev_map = str(prev_entry[1] or "")
            if prev_map == cur_map and score >= prev_score - 1:
                new_live[pname] = [max(prev_score, score), cur_map]
            else:
                _commit_session(pname, prev_score, prev_map or cur_map)
                new_live[pname] = [score, cur_map]
        else:
            new_live[pname] = [score, cur_map]

    for pname, prev_entry in raw_live.items():
        if pname not in seen_now and isinstance(prev_entry, list) and len(prev_entry) == 2:
            _commit_session(str(pname), int(prev_entry[0] or 0), str(prev_entry[1] or cur_map))

    if pool_map:
        committed_sorted = sorted(pool_map.values(), key=lambda x: (-x["f"], -x["bf"]))[:12]
        srv["frag_pool"] = committed_sorted
    if new_live:
        srv["frag_live"] = new_live

    # Combine committed + live current-map frags for immediate leaderboard display
    combined: Dict[str, Dict[str, Any]] = {
        k: dict(v) for k, v in pool_map.items()
    }
    for pname, (lscore, lmap) in new_live.items():
        if pname not in combined:
            combined[pname] = {"n": pname, "f": lscore, "m": 1, "bm": lmap, "bf": lscore}
        else:
            combined[pname]["f"] += lscore
            combined[pname]["m"] += 1
            if lscore > combined[pname]["bf"]:
                combined[pname]["bf"] = lscore
                combined[pname]["bm"] = lmap

    top5 = sorted(combined.values(), key=lambda x: (-x["f"], -x["bf"]))[:5]
    if top5:
        srv["top_fraggers"] = [
            {
                "name": x["n"],
                "frags": x["f"],
                "maps": x["m"],
                "best_map": x["bm"],
                "best_frags": x["bf"],
            }
            for x in top5
        ]


def compute_avg_session_min(srv: Dict[str, Any]) -> Optional[int]:
    """Compute median session duration in minutes for live non-bot players."""
    pl = srv.get("players_list") or []
    durs: List[int] = []
    for p in pl:
        pname = str(p.get("name") or "").strip()
        plower = pname.lower()
        if (
            not pname
            or plower in _GENERIC_FRAG_NICKS
            or plower.startswith("[bot]")
            or plower.startswith("bot_")
            or is_generated_bot_nick(pname)
        ):
            continue
        dur_sec = int(p.get("duration", 0) or 0)
        if 0 < dur_sec <= 86400:
            durs.append(dur_sec)
    if not durs:
        return None
    durs.sort()
    mid = durs[len(durs) // 2]
    return max(1, int(round(mid / 60.0)))


def compute_trust_score(
    srv: Dict[str, Any],
    sw_1h: List[int],
    name_clone_ips: Optional[Set[str]] = None,
    now_msk: Optional[datetime] = None,
) -> Tuple[int, Dict[str, int]]:
    """Compute 0..100 fair Trust Score across 5 factors (no penalty for 1 monitoring or night bots/maps)."""
    if now_msk is None:
        now_msk = datetime.now(timezone(timedelta(hours=3)))
    is_night_msk = now_msk.hour >= 22 or now_msk.hour < 8

    b_status = srv.get("bot_status")
    if b_status == "fake" or srv.get("fake_bots"):
        players_pts = 0
    elif b_status == "possible" and not is_night_msk:
        players_pts = 12
    else:
        players_pts = 25

    avg_sess = compute_avg_session_min(srv)
    if avg_sess is not None:
        srv["avg_session_min"] = avg_sess
        if avg_sess >= 20:
            retention_pts = 20
        elif avg_sess >= 10:
            retention_pts = 15
        elif avg_sess >= 5:
            retention_pts = 11
        else:
            retention_pts = 5
    else:
        retention_pts = 14 if int(srv.get("players", 0) or 0) == 0 else 12

    hist = srv.get("history") or []
    h_avg = srv.get("hourly_avg")
    seen_mask = int(srv.get("hourly_seen_mask", 0) or 0)
    max_slots = int(srv.get("max_players", 32) or 32)
    night_full_anom = False
    if isinstance(h_avg, list) and len(h_avg) == 24:
        for nh in (1, 2, 3, 4, 5):
            if (seen_mask & (1 << nh)) and float(h_avg[nh]) >= max(20, int(round(max_slots * 0.72))):
                night_full_anom = True
                break

    if night_full_anom and not is_night_msk and not srv.get("night_bots_at"):
        rhythm_pts = 0
    elif len(hist) >= 6:
        recent = hist[-24:]
        std_val = statistics.pstdev(recent) if len(recent) > 1 else 0.0
        spread = max(recent) - min(recent)
        if std_val >= 1.2:
            rhythm_pts = 20
        elif spread >= 2:
            rhythm_pts = 17
        else:
            rhythm_pts = 5
    else:
        rhythm_pts = 14

    note = str(srv.get("bot_note") or "").lower()
    is_redirect_or_clone_players = (
        "редирект" in note
        or "одинаковый состав" in note
    )
    try:
        port_num = int(str(srv.get("ip", "")).split(":", 1)[1])
    except (IndexError, ValueError):
        port_num = 27015
    is_name_clone = bool(name_clone_ips and srv.get("ip") in name_clone_ips)

    if is_redirect_or_clone_players:
        antifake_pts = 0
    elif port_num >= 28000 or is_name_clone:
        antifake_pts = 10
    else:
        antifake_pts = 20

    changes_24h = int(srv.get("map_changes_24h", 0) or 0)
    is_only_srv = bool(re.search(r"(only|24/7|онли)", str(srv.get("name", "")), re.IGNORECASE))
    if (sum(sw_1h) >= 6 and not is_night_msk) or str(srv.get("map", "")).lower() in ("", "unknown"):
        maps_pts = 0
    elif changes_24h >= 1:
        maps_pts = 15
    elif is_only_srv:
        maps_pts = 12
    else:
        maps_pts = 8

    factors = {
        "players": players_pts,
        "retention": retention_pts,
        "rhythm": rhythm_pts,
        "antifake": antifake_pts,
        "maps": maps_pts,
    }
    total = players_pts + retention_pts + rhythm_pts + antifake_pts + maps_pts
    if b_status == "fake" or srv.get("fake_bots") or is_redirect_or_clone_players:
        total = min(total, 30)
    return max(0, min(100, int(total))), factors


def main() -> int:
    parser = argparse.ArgumentParser(description="Multi-source CS 1.6 server scraper.")
    parser.add_argument("--output", type=str, default=os.environ.get("OUTPUT_FILE", DEFAULT_OUTPUT))
    parser.add_argument("--no-a2s", action="store_true", help="Disable UDP A2S live check")
    args = parser.parse_args()

    session = requests.Session()
    session.headers.update(HEADERS)

    servers_by_ip: Dict[str, Dict[str, Any]] = {}

    for fn in (scrape_tsarvar, scrape_gs4u, scrape_monitoring_cs, scrape_gamemonitoring, scrape_servera_cs16):
        try:
            rows = fn(session)
            for row in rows:
                if row["country"] in ALLOWED_COUNTRY_SET:
                    merge_server(servers_by_ip, row)
        except Exception as exc:
            print(f"[WARN] Source {fn.__name__} failed unexpectedly: {exc}", file=sys.stderr)

    for row in load_custom_servers():
        merge_server(servers_by_ip, row)

    servers = list(servers_by_ip.values())
    if not servers:
        if os.path.exists(args.output) and os.path.getsize(args.output) > 0:
            print(f"[INFO] All sources failed; keeping existing {args.output}.", file=sys.stderr)
            return 0
        print("[ERROR] All sources returned 0 servers and no existing servers.json found.", file=sys.stderr)
        return 1

    # Load previous servers.json for anti-flap cache and rolling history
    prev_cache: Dict[str, Dict[str, Any]] = {}
    if os.path.exists(args.output):
        try:
            with open(args.output, "r", encoding="utf-8") as old_fh:
                old_data = json.load(old_fh)
            for old_srv in old_data.get("servers", []):
                ip_k = old_srv.get("ip")
                if ip_k:
                    prev_cache[ip_k] = old_srv
        except Exception:
            pass

    # Anti-flap carry-over: keep recently-seen non-fake servers for up to 2 missed cycles (~10-15 min)
    carried_over = 0
    for ip_k, old_srv in prev_cache.items():
        if ip_k in servers_by_ip:
            servers_by_ip[ip_k]["miss_streak"] = 0
            continue
        if (
            not old_srv.get("fake_bots")
            and old_srv.get("bot_status") != "fake"
            and int(old_srv.get("miss_streak", 0) or 0) < 2
            and not re.search(r"(\bv34\b|cs:s|\bcss\b|counter-strike:\s*source)", str(old_srv.get("name", "")), re.IGNORECASE)
        ):
            copy_srv = dict(old_srv)
            copy_srv["miss_streak"] = int(old_srv.get("miss_streak", 0) or 0) + 1
            servers_by_ip[ip_k] = copy_srv
            carried_over += 1
    if carried_over:
        print(f"[INFO] Anti-flap carried over {carried_over} temporarily missing servers", file=sys.stderr)
    servers = list(servers_by_ip.values())

    if not args.no_a2s:
        verify_with_a2s(servers, prev_cache)
        servers = [
            s
            for s in servers
            if not s.get("_not_cs16")
            and not re.search(r"(\bv34\b|cs:s|\bcss\b|counter-strike:\s*source)", s.get("name", ""), re.IGNORECASE)
        ]
        ip_groups: Dict[str, List[Dict[str, Any]]] = {}
        for srv in servers:
            host_ip = srv["ip"].split(":", 1)[0]
            ip_groups.setdefault(host_ip, []).append(srv)
        mirror_farm_ips: Set[str] = set()
        for host_ip, grp in ip_groups.items():
            online_grp = [s for s in grp if s.get("players", 0) > 0]
            if len(online_grp) >= 5:
                fake_high_ports = [
                    s
                    for s in online_grp
                    if s.get("players", 0) >= 15
                    and not s.get("players_list")
                    and (
                        s["ip"] not in prev_cache
                        or not prev_cache[s["ip"]].get("players_list")
                        or int(s.get("players_fail_streak", 0) or 0) >= 1
                    )
                ]
                if len(fake_high_ports) >= 5 and len(fake_high_ports) / len(online_grp) >= 0.75:
                    mirror_farm_ips.add(host_ip)
        if mirror_farm_ips:
            before_cnt = len(servers)
            servers = [s for s in servers if s["ip"].split(":", 1)[0] not in mirror_farm_ips]
            print(
                f"[INFO] Filtered {before_cnt - len(servers)} mirror-farm servers across {len(mirror_farm_ips)} IPs",
                file=sys.stderr,
            )

        # /24 subnet mirror-farm clustering
        subnet_groups: Dict[str, List[Dict[str, Any]]] = {}
        for srv in servers:
            parts = srv["ip"].split(":", 1)[0].split(".")
            if len(parts) == 4:
                subnet_groups.setdefault(".".join(parts[:3]), []).append(srv)
        mirror_subnets: Set[str] = set()
        for sub, grp in subnet_groups.items():
            online_sub = [s for s in grp if s.get("players", 0) > 0]
            if len(online_sub) >= 10:
                fake_high_sub = [
                    s
                    for s in online_sub
                    if s.get("players", 0) >= 15
                    and not s.get("players_list")
                    and (
                        s["ip"] not in prev_cache
                        or not prev_cache[s["ip"]].get("players_list")
                        or int(s.get("players_fail_streak", 0) or 0) >= 1
                    )
                ]
                if len(fake_high_sub) >= 10 and len(fake_high_sub) / len(online_sub) >= 0.75:
                    mirror_subnets.add(sub)
        if mirror_subnets:
            before_cnt = len(servers)
            servers = [
                s
                for s in servers
                if ".".join(s["ip"].split(":", 1)[0].split(".")[:3]) not in mirror_subnets
            ]
            print(
                f"[INFO] Filtered {before_cnt - len(servers)} servers across {len(mirror_subnets)} /24 mirror subnets",
                file=sys.stderr,
            )

        # Remove fake redirect clones on other IPs when a real non-fake original exists
        by_name: Dict[str, List[Dict[str, Any]]] = {}
        for srv in servers:
            nk = srv.get("name_norm") or ""
            if nk and nk not in ("counter-strike 1.6 server", "counter-strike 1.6"):
                by_name.setdefault(nk, []).append(srv)
        fake_clone_ips: Set[str] = set()
        for grp in by_name.values():
            if len(grp) < 2:
                continue
            has_real = any(not s.get("fake_bots") and s.get("bot_status") != "fake" for s in grp)
            if has_real:
                for s in grp:
                    if s.get("bot_status") == "fake" and not s.get("players_list"):
                        fake_clone_ips.add(s["ip"])
        if fake_clone_ips:
            servers = [s for s in servers if s["ip"] not in fake_clone_ips]
            print(
                f"[INFO] Filtered {len(fake_clone_ips)} cross-IP fake clones",
                file=sys.stderr,
            )

    now_msk = datetime.now(timezone(timedelta(hours=3)))
    now_ts = int(time.time())
    for srv in servers:
        old_srv = prev_cache.get(srv["ip"], {})
        old_hist = old_srv.get("history")
        hist = [int(x) for x in old_hist[-287:]] if isinstance(old_hist, list) else []
        hist.append(srv["players"])
        srv["history"] = hist[-288:]

        # Map rotation tracking across 5-minute ticks (exact 288-tick = 24h rolling bitmask)
        old_map = str(old_srv.get("map") or "").strip().lower()
        cur_map = str(srv.get("map") or "").strip().lower()
        changed = 1 if (old_map not in ("", "unknown") and cur_map not in ("", "unknown") and old_map != cur_map) else 0
        old_sw = old_srv.get("map_switch_hist")
        sw_hist = [int(x) for x in old_sw[-11:]] if isinstance(old_sw, list) else []
        sw_hist.append(changed)
        srv["map_switch_hist"] = sw_hist[-12:]
        try:
            old_mask = int(str(old_srv.get("map_24h_mask") or "0"), 16)
        except ValueError:
            old_mask = 0
        new_mask = ((old_mask << 1) | changed) & ((1 << 288) - 1)
        srv["map_24h_mask"] = f"{new_mask:x}"
        srv["map_changes_24h"] = new_mask.bit_count() if hasattr(new_mask, "bit_count") else bin(new_mask).count("1")
        srv["map_obs_ticks"] = min(288, int(old_srv.get("map_obs_ticks", 0) or 0) + 1)
        rules_ts = srv.pop("_rules_map_changed_at", None)
        if rules_ts:
            srv["map_changed_at"] = rules_ts
            srv["map_changed_exact"] = True
            if changed:
                srv["prev_map"] = old_map
            elif old_srv.get("prev_map"):
                srv["prev_map"] = old_srv["prev_map"]
        elif changed:
            srv["map_changed_at"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            srv["map_changed_exact"] = False
            srv["prev_map"] = old_map
        else:
            if old_srv.get("map_changed_at"):
                srv["map_changed_at"] = old_srv["map_changed_at"]
            if "map_changed_exact" in old_srv:
                srv["map_changed_exact"] = bool(old_srv["map_changed_exact"])
            if old_srv.get("prev_map"):
                srv["prev_map"] = old_srv["prev_map"]

        # Rapid map jumping check (>= 6 map switches in 1 hour on non-fast-arena maps, daytime only 08:00-22:00 MSK)
        is_night_now = now_msk.hour >= 22 or now_msk.hour < 8
        if (
            not is_night_now
            and srv.get("bot_status") != "fake"
            and sum(srv["map_switch_hist"]) >= 6
            and not re.search(r"\b(aim|awp|fy_|1v1|gg_|dm)\b", cur_map, re.IGNORECASE)
        ):
            srv["bot_status"] = "fake"
            srv["fake_bots"] = True
            srv["bot_note"] = f"Аномально частая смена карт ({sum(srv['map_switch_hist'])} раз за час)"

        # Frozen high online & 12h diurnal breathing check (24h rolling history)
        if srv.get("bot_status") != "fake":
            if len(hist) >= 144 and min(hist[-144:]) >= 24 and (max(hist[-144:]) - min(hist[-144:])) <= 3:
                srv["bot_status"] = "fake"
                srv["fake_bots"] = True
                srv["bot_note"] = f"Онлайн не падает даже ночью ({srv['players']}/{srv['max_players']} более 12 ч)"
            elif len(hist) >= 72 and min(hist[-72:]) >= 25 and (max(hist[-72:]) - min(hist[-72:])) <= 2:
                srv["bot_status"] = "fake"
                srv["fake_bots"] = True
                srv["bot_note"] = f"Замороженный онлайн {srv['players']}/{srv['max_players']} более 6 ч"
            elif (
                not srv.get("bot_status")
                and len(hist) >= 12
                and min(hist[-12:]) >= 28
                and (max(hist[-12:]) - min(hist[-12:])) <= 1
            ):
                srv["bot_status"] = "possible"
                srv["bot_note"] = f"Статичный высокий онлайн {srv['players']}/{srv['max_players']}"
            elif (
                not srv.get("bot_status")
                and len(hist) >= 6
                and srv.get("players", 0) >= 28
                and (max(hist[-6:]) - min(hist[-6:])) <= 1
            ):
                try:
                    pnum = int(srv["ip"].split(":", 1)[1])
                except (IndexError, ValueError):
                    pnum = 27015
                if pnum >= 28000:
                    srv["bot_status"] = "possible"
                    srv["bot_note"] = f"Высокий порт :{pnum} с ровным онлайном {srv['players']}/{srv['max_players']}"

        update_hourly_profile(srv, old_srv, now_msk, now_ts)
        update_weekly_fraggers(srv, old_srv, now_msk)

    enrich_descriptions(servers, prev_cache, batch_limit=250)

    # Cross-server player-list clone check (same 8+ player nicks on different IPs)
    nick_to_ips: Dict[str, List[Dict[str, Any]]] = {}
    generic_nicks = {"player", "unnamed", "connecting...", "hltv", "counter-strike"}
    for srv in servers:
        pl = srv.get("players_list") or []
        if len(pl) < 8:
            continue
        for p in pl:
            pn = str(p.get("name", "")).strip().lower()
            if len(pn) >= 4 and pn not in generic_nicks:
                nick_to_ips.setdefault(pn, []).append(srv)
    pair_counts: Dict[Tuple[str, str], int] = {}
    for srv_list in nick_to_ips.values():
        if 2 <= len(srv_list) <= 8:
            for i in range(len(srv_list)):
                for j in range(i + 1, len(srv_list)):
                    a, b = srv_list[i]["ip"], srv_list[j]["ip"]
                    if a.split(":")[0] != b.split(":")[0]:
                        key = (a, b) if a < b else (b, a)
                        pair_counts[key] = pair_counts.get(key, 0) + 1
    cloned_ips: Set[str] = set()
    for (a, b), cnt in pair_counts.items():
        if cnt >= 8:
            cloned_ips.add(a)
            cloned_ips.add(b)
    if cloned_ips:
        for srv in servers:
            if srv["ip"] in cloned_ips and srv.get("bot_status") != "fake":
                srv["bot_status"] = "fake"
                srv["fake_bots"] = True
                srv["bot_note"] = "Одинаковый состав игроков на разных IP"

    # Compute name-clone IPs across distinct hosts and finalize 5-factor Trust Score
    by_norm_name: Dict[str, Set[str]] = {}
    for srv in servers:
        nk = str(srv.get("name_norm") or "").strip()
        if len(nk) >= 6 and nk not in ("counter-strike 1.6 server", "counter-strike 1.6"):
            by_norm_name.setdefault(nk, set()).add(srv["ip"])
    name_clone_ips: Set[str] = set()
    for ips_set in by_norm_name.values():
        distinct_hosts = {ip.split(":")[0] for ip in ips_set}
        if len(distinct_hosts) >= 2:
            name_clone_ips.update(ips_set)

    for srv in servers:
        t_score, t_factors = compute_trust_score(srv, srv.get("map_switch_hist") or [], name_clone_ips, now_msk)
        srv["trust_score"] = t_score
        srv["trust_factors"] = t_factors

    # Sort by players desc, then rank asc
    servers.sort(key=lambda s: (-s["players"], s["rank"]))

    payload = {
        "updated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "allowed_countries": ALLOWED_COUNTRIES,
        "count": len(servers),
        "servers": servers,
    }

    tmp_path = f"{args.output}.tmp"
    with open(tmp_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp_path, args.output)
    print(f"[OK] Saved {len(servers)} deduplicated servers to {args.output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
