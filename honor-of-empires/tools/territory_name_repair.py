#!/usr/bin/env python3
"""HOE-MAP-BETA-01: territory names that match the land they cover.

The map's outlines are good, but some names were attached to the wrong outline: "Singapore", "Johor Bahru" and
"Malacca" sat on Borneo, "Launceston" held Sydney, Melbourne and Canberra, "Pyrénées-Atlantiques" was French
Guiana. The audit (tools/territory_name_audit.py) compares every name with Natural Earth 1:10m populated places and
admin-1 regions; a name is flagged when its real place lies 8+ map units (about 1.6 degrees) outside the outline.
Each flagged territory takes the best-known real city inside its outline (same country first), so ids, borders,
owners and capitals are untouched: only the display names change.

Also renamed, for the historical formations in the work order: Scotland's Lowlands (Edinburgh, Glasgow) and the
Italian provinces holding Milan, Turin and Venice.

Town sites whose name is built from the old territory name ("Singapore Landing") follow the new name.
Idempotent: names already changed are skipped.  Usage: python3 tools/territory_name_repair.py
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / 'web' / 'src'
MAP_JS = ROOT / 'data' / 'map_data.js'
SITES_JS = ROOT / 'data' / 'town_sites.js'

# id: (old name, new name)
RENAME = {
    '6': ('Resistencia', 'Las Lomitas'),
    '9': ('Chaco', 'Tucumán'),
    '13': ('Comodoro Rivadavia', 'Neuquén'),
    '14': ('Trelew', 'Mar del Plata'),
    '19': ('Bariloche', 'Santa Rosa'),
    '30': ('Puerto Madryn', 'San Luis'),
    '33': ('Singapore', 'Kudat'),
    '34': ('Johor Bahru', 'Sandakan'),
    '35': ('Malacca', 'Miri'),
    '66': ('Kashmir', 'Thimphu'),
    '67': ('Allahabad', 'Cuttack'),
    '96': ('Madurai', 'Visakhapatnam'),
    '118': ('Bikaner', 'Ratlam'),
    '122': ('Raipur', 'Bilaspur'),
    '123': ('Gwalior', 'Raipur'),
    '125': ('Goa', 'Chandrapur'),
    '135': ('Thimphu', 'Chamdo'),
    '145': ('Baotou', 'Ulanqab'),
    '155': ('Qiqihar', 'Nenjiang'),
    '160': ('Anshan', 'Qinhuangdao'),
    '164': ('Sanya', 'Haiphong'),
    '197': ('Zhuzhou', 'Fengjie'),
    '198': ('Liuzhou', 'Zhijiang'),
    '211': ('Anyang', 'Zhoukou'),
    '255': ('Caxias do Sul', 'Bagé'),
    '277': ('Ciudad del Este', 'Bauru'),
    '300': ('Imperatriz', 'Caxias'),
    '340': ('Brazzaville', 'Impfondo'),
    '341': ('Kinshasa', 'Ouésso'),
    '343': ('Butare', 'Buta'),
    '345': ('Matadi', 'Lukolela'),
    '348': ('Katanga', 'Kikwit'),
    '349': ('Kisangani', 'Isiro'),
    '350': ('Kananga', 'Kisangani'),
    '354': ('Lubumbashi', 'Kamina'),
    '355': ('Mbuji-Mayi', 'Kananga'),
    '356': ('Kolwezi', 'Mbuji-Mayi'),
    '386': ('Durban', 'Johannesburg'),
    '387': ('Bloemfontein', 'Klerksdorp'),
    '388': ('Port Elizabeth', 'Bloemfontein'),
    '392': ('George', 'Springbok'),
    '438': ('Aldan', 'Chita'),
    '465': ('Klyuchi', 'Magadan'),
    '488': ('Ust-Kamchatsk', 'Ust-Nera'),
    '549': ('Mezen', 'Cheboksary'),
    '565': ('Malmo', 'Luleå'),
    '643': ('Ndola', 'Kasama'),
    '664': ('Keren', 'Assab'),
    '690': ('Pyrénées-Atlantiques', 'Kourou'),
    '785': ('Cotonou', 'Parakou'),
    '976': ('Bobo-Dioulasso', 'Kaya'),
    '1070': ('Juneau', 'Nunivak'),
    '1072': ('Seward', 'Unalaska'),
    '1132': ('Leticia', 'Mitú'),
    '1134': ('Barquisimeto', 'Ciudad Guayana'),
    '1166': ('Pekanbaru', 'Malacca'),
    '1188': ('Multan', 'Waziristan'),
    '1216': ('Rundu', 'Menongue'),
    '1219': ('Saurimo', 'Mbanza-Congo'),
    '1220': ('Menongue', 'Chitato'),
    '1221': ('Lubango', 'Dundo'),
    '1282': ('Kalgoorlie', 'Perth'),
    '1285': ('Launceston', 'Sydney'),
    '1288': ('Perth', 'Karratha'),
    '1290': ('Sale', 'Ceduna'),
    '1296': ('Alice Springs', 'Tennant Creek'),
    '1297': ('Katherine', 'Darwin'),
    '1298': ('Tennant Creek', 'Katherine'),
    '1307': ('Broken Hill', 'Townsville'),
    '1309': ('Toowoomba', 'Rockhampton'),
    '1312': ('Sydney', 'Brisbane'),
    '1315': ('Melbourne', 'Broken Hill'),
    '1326': ('Daru', 'Mendi'),
    '1351': ('Niigata', 'Morioka'),
    '1382': ('Tartu', 'Saaremaa'),
    '1383': ('Chatham Islands', 'Invercargill'),
    '1384': ('Southland', 'Christchurch'),
    '1406': ('Udine', 'Venice'),
    '1429': ('Aosta', 'Turin'),
    '1453': ('Trento', 'Milan'),
    '1462': ('Aberdeen', 'Edinburgh'),
}


def main():
    src = MAP_JS.read_text(encoding='utf-8')
    m = re.search(r'^export const TERRITORIES = (\[.*\]);', src, re.M)
    T = json.loads(m.group(1))
    by = {t['id']: t for t in T}
    done = 0
    for tid, (old, new) in RENAME.items():
        t = by[tid]
        if t['name'] == new:
            continue
        if t['name'] != old:
            sys.exit(f'{tid}: expected {old!r}, found {t["name"]!r}')
        t['name'] = new; done += 1
    MAP_JS.write_text(src[:m.start(1)] + json.dumps(T, ensure_ascii=True, separators=(',', ':')) + src[m.end(1):], encoding='utf-8')
    s = SITES_JS.read_text(encoding='utf-8')
    m = re.search(r'^export const TOWN_SITES = (\{.*\});', s, re.M)
    S = json.loads(m.group(1))
    sites = 0
    for tid, (old, new) in RENAME.items():
        for site in S.get(tid, []):
            if site['n'].startswith(old + ' '):
                site['n'] = new + site['n'][len(old):]; sites += 1
    SITES_JS.write_text(s[:m.start(1)] + json.dumps(S, ensure_ascii=False, separators=(',', ':')) + s[m.end(1):], encoding='utf-8')
    print(json.dumps({'renamed': done, 'town_sites_renamed': sites, 'table': len(RENAME)}))


if __name__ == '__main__':
    main()
