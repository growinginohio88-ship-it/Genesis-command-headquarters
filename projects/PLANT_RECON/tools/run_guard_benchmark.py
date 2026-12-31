#!/usr/bin/env python3
"""Run the real installed recognizer on a fresh, offline Android emulator.
Host prerequisites: Python 3.9+, JDK 17, Android SDK 36, Gradle dependencies,
ADB on PATH (or --adb), one disposable running emulator, no Plant Recon installed.
Never installs on a physical device; never uninstalls anything or changes network settings.
"""
import argparse
import csv
import hashlib
import os
from pathlib import Path
import re
import subprocess
import sys
from collections import Counter

ROOT = Path(__file__).resolve().parents[1]
PKG = 'com.genesisentertainment.plantrecon'
TEST = PKG + '.test'
CLASS = PKG + '.recognition.GuardCatalogPhotoBenchmark'
FIELDS = ('stratum','truth','top','accepted','modelAlarm','direct','related','possible','critical','action','ms')


def run(cmd, *, cwd=None):
    print('+', subprocess.list2cmdline([str(c) for c in cmd]), flush=True)
    result = subprocess.run([str(c) for c in cmd], cwd=cwd, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, text=True, errors='replace')
    if result.returncode:
        raise RuntimeError(f'Command failed ({result.returncode}): {result.stdout[-4000:]}')
    return result.stdout


def digest(path):
    with path.open('rb') as f:
        h = hashlib.sha256()
        for block in iter(lambda: f.read(1024*1024), b''):
            h.update(block)
        return h.hexdigest()


def expected_cases(path):
    expected = {}
    for line in path.read_text(encoding='utf-8').splitlines():
        file, taxon, stratum, *_unused, sha = line.split('\t')
        if Path(file).name != file or file in expected or digest(path.parent / file) != sha:
            raise ValueError(f'Invalid, duplicate or changed benchmark photo: {file}')
        expected[file] = (taxon, stratum)
    if len(expected) != 234:
        raise ValueError(f'Expected 234 cases, found {len(expected)}')
    return expected


def parse_observations(log, expected):
    rows = {}
    for line in log.splitlines():
        m = re.search(r'\bCASE (\S+) (.+)$', line)
        if not m:
            continue
        file, payload = m.groups()
        pairs = [v.split('=', 1) for v in payload.split()]
        fields = dict(pairs)
        if len(pairs) != len(FIELDS) or set(fields) != set(FIELDS) or file not in expected or file in rows:
            raise ValueError(f'Unknown, duplicate or malformed case: {file}')
        if (fields['truth'], fields['stratum']) != expected[file]:
            raise ValueError(f'Case truth/stratum mismatch: {file}')
        if any(fields[k] not in ('true','false') for k in FIELDS[3:9]) or not fields['ms'].isdigit():
            raise ValueError(f'Invalid result value: {file}')
        rows[file] = {'file': file, **fields}
    if set(rows) != set(expected):
        raise ValueError(f'Incomplete benchmark: {len(rows)}/{len(expected)} cases')
    return list(rows.values())


def summarize(rows):
    result = {}
    for r in rows:
        c = result.setdefault(r['stratum'], Counter())
        c['cases'] += 1
        c['top1_correct'] += r['top'] == r['truth']
        c['no_match'] += r['top'] == 'null'
        for k in FIELDS[3:9]:
            c[k] += r[k] == 'true'
        c['correct_accepted'] += r['top'] == r['truth'] and r['accepted'] == 'true'
    return result


def one_apk(folder):
    choices = list(folder.rglob('*.apk'))
    if len(choices) != 1:
        raise RuntimeError(f'Expected exactly one APK in {folder}; found {len(choices)}')
    return choices[0]


def ensure_emulator(adb):
    devices = run([adb,'devices']).splitlines()[1:]
    serials = [line.split()[0] for line in devices if len(line.split()) >= 2]
    if len(serials) != 1 or not re.fullmatch(r'emulator-\d+', serials[0]):
        raise RuntimeError('Exactly one disposable Android emulator and no other connected devices required.')
    base = [adb,'-s',serials[0]]
    if run(base+['shell','getprop','ro.kernel.qemu']).strip() != '1':
        raise RuntimeError('Refusing non-emulator target.')
    packages = run(base+['shell','pm','list','packages']).splitlines()
    if any(f'package:{p}' in packages for p in (PKG,TEST)):
        raise RuntimeError('Plant Recon already exists on target. Use a fresh emulator; no uninstall or overwrite performed.')
    if run(base+['shell','settings','get','global','airplane_mode_on']).strip() != '1' or run(base+['shell','settings','get','global','wifi_on']).strip() != '0':
        raise RuntimeError('Enable airplane mode and turn off Wi-Fi on the disposable emulator before testing.')
    return base


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--adb',default='adb')
    p.add_argument('--out',type=Path,default=ROOT/'guard-benchmark-results')
    args=p.parse_args()
    out=args.out.resolve();out.mkdir(parents=True,exist_ok=False)
    expected=expected_cases(ROOT/'android/app/src/androidTest/assets/guard-catalog-cases/cases.tsv')
    base=ensure_emulator(args.adb)
    assets=ROOT/'release-assets'
    for line in (assets/'SHA256SUMS.txt').read_text().splitlines():
        sha, file=line.split(maxsplit=1)
        if digest(assets/file.strip().lstrip('*')) != sha:
            raise RuntimeError(f'Asset checksum mismatch: {file}')
    gradle=ROOT/'android'/('gradlew.bat' if os.name=='nt' else 'gradlew')
    cmd=[str(gradle),'-PplantReconProductionAds=false','-PplantReconTestBuild=true',f'-PphotoIdAssets={assets}', ':engine:test',':app:testReleaseUnitTest',':app:assembleRelease',':app:assembleReleaseAndroidTest']
    if os.name=='nt':
        # Execute the trusted Gradle batch wrapper from its directory, avoiding PATH lookup.
        cmd=['cmd.exe','/d','/c',subprocess.list2cmdline(cmd)]
    (out/'build.txt').write_text(run(cmd,cwd=ROOT/'android'),encoding='utf-8')
    main_apk=one_apk(ROOT/'android/app/build/outputs/apk/release')
    test_apk=one_apk(ROOT/'android/app/build/outputs/apk/androidTest/release')
    # Recheck after potentially lengthy build. Refuse if target changed or gained an installation.
    if ensure_emulator(args.adb) != base:
        raise RuntimeError('Emulator target changed during build.')
    for apk in (main_apk,test_apk):
        (out/'apk-sha256.txt').open('a',encoding='utf-8').write(f'{digest(apk)}  {apk.name}\n')
        installed=run(base+['install',str(apk)])  # no -r; never replace an existing installation
        if 'Success' not in installed.splitlines():
            raise RuntimeError(f'APK install did not report success: {installed}')
    run(base+['logcat','-c'])
    instrument=run(base+['shell','am','instrument','-w','-r','-e','class',CLASS,TEST+'/androidx.test.runner.AndroidJUnitRunner'])
    (out/'instrumentation.txt').write_text(instrument,encoding='utf-8')
    log=run(base+['logcat','-d','-s','GuardCatalogBench:I'])
    (out/'observations.txt').write_text(log,encoding='utf-8')
    if not re.search(r'OK \(1 test\)',instrument) or 'FAILURES!!!' in instrument:
        raise RuntimeError('Instrumentation did not report success; inspect saved evidence.')
    rows=parse_observations(log,expected)
    with (out/'cases.csv').open('w',newline='',encoding='utf-8') as f:
        writer=csv.DictWriter(f,fieldnames=['file',*FIELDS]);writer.writeheader();writer.writerows(rows)
    summary=summarize(rows)
    keys=['cases','top1_correct','no_match','accepted','correct_accepted','modelAlarm','direct','related','possible','critical']
    with (out/'summary.csv').open('w',newline='',encoding='utf-8') as f:
        writer=csv.writer(f);writer.writerow(['stratum',*keys]);writer.writerows([s,*[c[k] for k in keys]] for s,c in sorted(summary.items()))
    print(f'Collected all {len(rows)} diagnostic cases. Not an independent safety validation. Results: {out}')

if __name__=='__main__':
    try: main()
    except (RuntimeError,ValueError,OSError) as e:
        print(f'BLOCKED: {e}',file=sys.stderr);sys.exit(1)
