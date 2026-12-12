#!/usr/bin/env python3
"""HOE-MAP-BETA-01: territories tagged with the country that really holds their land.

Each outline was compared with Natural Earth 1:10m admin-0 map units (public domain). A territory moves to another
country when at least half its land lies in that country and at most a third in the one it was tagged with (plus
five mixed border cases where the tagged country held none or almost none: Conakry, Malabo/Lagos, Zurich, Tbilisi,
San José; and Thimphu to Bhutan). Where the old name belonged to the old country, the territory takes the best-known
city of its new country inside its outline.

The `country` field labels a territory (art style, culture hints); starting owners come from the dated crosswalk and
roster homelands, which this tool does not touch.  Idempotent.  Usage: python3 tools/territory_country_repair.py
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / 'web' / 'src'
MAP_JS = ROOT / 'data' / 'map_data.js'
SITES_JS = ROOT / 'data' / 'town_sites.js'

# id: (old country, new country, old name, new name)
CHANGES = {
    '32': ('Uruguay', 'Brazil', 'Montevideo', 'Santa Maria'),
    '58': ('Bolivia', 'Brazil', 'Tiwanaku', 'Rio Branco'),
    '59': ('Bolivia', 'Brazil', 'Altiplano', 'Pontes e Lacerda'),
    '66': ('India', 'Bhutan', 'Thimphu', 'Thimphu'),
    '84': ('India', 'Pakistan', 'Thar Desert', 'Thar Desert'),
    '164': ('China', 'Vietnam', 'Haiphong', 'Haiphong'),
    '253': ('Somaliland', 'Djibouti', 'Hargeisa', 'Djibouti'),
    '255': ('Brazil', 'Uruguay', 'Bagé', 'Montevideo'),
    '345': ('Democratic Republic of the Congo', 'Republic of the Congo', 'Lukolela', 'Mossendjo'),
    '383': ('South Africa', 'Mozambique', 'Maputo', 'Maputo'),
    '384': ('South Africa', 'Namibia', 'Stellenbosch', 'Walvis Bay'),
    '389': ('South Africa', 'Zimbabwe', 'Polokwane', 'Bulawayo'),
    '390': ('South Africa', 'Botswana', 'Mahikeng', 'Mahalapye'),
    '415': ('Russia', 'Georgia', 'Tbilisi', 'Tbilisi'),
    '560': ('Czech Republic', 'Slovakia', 'Bratislava', 'Košice'),
    '575': ('Vietnam', 'China', 'Dien Bien Phu', 'Bose'),
    '592': ('Azerbaijan', 'Armenia', 'Ganja', 'Yeghegnadzor'),
    '642': ('Zambia', 'Democratic Republic of the Congo', 'Kitwe', 'Lubumbashi'),
    '643': ('Zambia', 'United Republic of Tanzania', 'Kasama', 'Sumbawanga'),
    '648': ('Liberia', 'Guinea', 'Conakry', 'Conakry'),
    '651': ('Liberia', 'Nigeria', 'Malabo', 'Lagos'),
    '653': ('Liberia', 'Ivory Coast', 'Harper', 'Abidjan'),
    '688': ('France', 'Switzerland', 'Zurich', 'Zurich'),
    '824': ('Bosnia and Herzegovina', 'Croatia', 'Trieste', 'Pula'),
    '826': ('Bosnia and Herzegovina', 'North Macedonia', 'Skopje', 'Skopje'),
    '827': ('Bosnia and Herzegovina', 'Croatia', 'Zagreb', 'Zagreb'),
    '828': ('Bosnia and Herzegovina', 'Albania', 'Tirana', 'Tirana'),
    '865': ('Mozambique', 'Zambia', 'Tete', 'Chipata'),
    '868': ('Mozambique', 'United Republic of Tanzania', 'Lake Malawi', 'Songea'),
    '896': ('Romania', 'Moldova', 'Chisinau', 'Chisinau'),
    '1113': ('Mexico', 'Costa Rica', 'San Jose', 'San Jose'),
    '1138': ('Indonesia', 'Malaysia', 'Tarakan', 'Kota Kinabalu'),
    '1144': ('Indonesia', 'Papua New Guinea', 'Wamena', 'Goroka'),
    '1147': ('Indonesia', 'Papua New Guinea', 'Tual', 'Port Moresby'),
    '1166': ('Indonesia', 'Malaysia', 'Malacca', 'Malacca'),
    '1202': ('Yemen', 'Oman', 'Mukalla', 'Sur'),
    '1217': ('Angola', 'Republic of the Congo', 'Cabinda', 'Niari'),
    '1219': ('Angola', 'Democratic Republic of the Congo', 'Mbanza-Congo', 'Kinshasa'),
    '1220': ('Angola', 'Democratic Republic of the Congo', 'Chitato', 'Tshikapa'),
    '1305': ('Australia', 'Papua New Guinea', 'Outback', 'Daru'),
    '1375': ('Equatorial Guinea', 'Cameroon', 'Bioko Norte', 'Edéa'),
    '1329': ('Papua New Guinea', 'Papua New Guinea', 'Port Moresby', 'Lae'),   # Port Moresby itself lies in 1147
}


def main():
    src = MAP_JS.read_text(encoding='utf-8')
    m = re.search(r'^export const TERRITORIES = (\[.*\]);', src, re.M)
    T = json.loads(m.group(1))
    by = {t['id']: t for t in T}
    moved = renamed = 0
    for tid, (oc, nc, on, nn) in CHANGES.items():
        t = by[tid]
        if (t['country'], t['name']) == (nc, nn):
            continue
        if (t['country'], t['name']) != (oc, on):
            sys.exit(f'{tid}: expected {oc}/{on}, found {t["country"]}/{t["name"]}')
        moved += oc != nc; renamed += on != nn
        t['country'], t['name'] = nc, nn
    MAP_JS.write_text(src[:m.start(1)] + json.dumps(T, ensure_ascii=True, separators=(',', ':')) + src[m.end(1):], encoding='utf-8')
    s = SITES_JS.read_text(encoding='utf-8')
    m = re.search(r'^export const TOWN_SITES = (\{.*\});', s, re.M)
    S = json.loads(m.group(1))
    for tid, (_, _, on, nn) in CHANGES.items():
        for site in S.get(tid, []):
            if on != nn and site['n'].startswith(on + ' '):
                site['n'] = nn + site['n'][len(on):]
    SITES_JS.write_text(s[:m.start(1)] + json.dumps(S, ensure_ascii=False, separators=(',', ':')) + s[m.end(1):], encoding='utf-8')
    print(json.dumps({'country_changed': moved, 'renamed': renamed}))


if __name__ == '__main__':
    main()
