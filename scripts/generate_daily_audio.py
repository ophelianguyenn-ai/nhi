"""Fill missing lesson recordings, including the web calendar, without changing progress."""
import asyncio
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import generate_selected_voices as engine
from daily_sync import gather, key, read_sync, seal, token

ROOT = engine.ROOT
INDEX = ROOT / 'audio' / 'calendar-v1.json'


def read_limit(lang, default):
    n = int(os.getenv(f'NHI_{lang.upper()}_DAILY_LIMIT', default))
    if not 1 <= n <= 500:
        raise ValueError('Batch size must be 1 to 500')
    return n


def valid(row):
    return (isinstance(row, dict) and isinstance(row.get('src'), str)
            and row['src'].startswith('audio/') and '..' not in row['src']
            and (ROOT / row['src']).is_file() and (ROOT / row['src']).stat().st_size > 500
            and row.get('end', 0) > row.get('start', 0))


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')


async def main():
    dry = os.getenv('NHI_AUDIO_DRY_RUN') == 'true'
    limits = {'ko':read_limit('ko',200), 'vi':read_limit('vi',100)}
    if os.getenv('GITHUB_EVENT_NAME') == 'push':
        # Catch up on historical InJoon clips without raising the paid FPT cap.
        limits['ko'] = 500
    try:
        sync = read_sync()
        print('Calendar sync read OK')
    except Exception as exc:
        print('::warning::Could not read calendar: '+type(exc).__name__+'; checking built-ins only.')
        sync = ({},{},{},{})
    scoped = os.getenv('GITHUB_EVENT_NAME') == 'push' and subprocess.check_output(
        ['git','log','-1','--format=%s'],text=True).strip() == 'Fill 23 December lesson voices, batch 6'
    if scoped:
        import hashlib
        from daily_sync import rows
        def normalized(s):
            import re, unicodedata
            return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD',s.lower()).replace('đ','d'))
        lesson = sync[0]['daily-2026-12-23-u9rkso627']
        items = [rows(row) for row in rows(lesson['items'])]
        assert lesson['date']=='2026-12-23' and len(items)==194
        assert len({(r[1],r[2]) for r in items})==1 and items[0][1]=='s'
        digest = hashlib.sha256('\n'.join(normalized(r[3]) for r in items).encode()).hexdigest()
        print('Document sequence matches:',digest=='d5f8db8747452176a4f87a1c67fff082977024c1fdf8317e90641acc0963f384',flush=True)
        read_added = sync[1]
        sync = ({lesson['id']:lesson},{},sync[2],sync[3])
    dates, public, order = gather(sync)
    if scoped:
        day = lesson['date']
        dates = {day:dates[day]}
        print('Live original cards',len(dates[day]),flush=True)
        assert 0 < len(dates[day]) <= 194
        added = {i:r for i,r in read_added.items() if (r.get('v') or {}).get('lesson')==lesson['id']}
        print('Additional cards',len(added),flush=True)
        if added:
            with_added, _, _ = gather((sync[0],added,sync[2],sync[3]))
            dates = {day:with_added[day]}
        order = list(dict.fromkeys(k for pair in dates[day] for k in pair))
    manifest = json.loads(engine.MANIFEST.read_text(encoding='utf8'))
    private = json.loads(INDEX.read_text()) if INDEX.exists() else {}
    have = {}
    for name, entry in manifest.items():
        if name.startswith(('vi|','ko|')) and valid(entry):
            k = key(name[:2],name[3:])
            if k not in have or engine.current_entry(entry,name[:2]):
                have[k] = entry
    for k in order:
        if k not in have and valid(private.get(token(k))):
            have[k] = private[token(k)]
    def report(stage):
        print(stage, 'dates', len(dates), 'live cards', sum(map(len,dates.values())),flush=True)
        for d in sorted(dates,reverse=True):
            pairs = dates[d]
            counts = [sum(k not in have for k in col) for col in zip(*pairs)]
            if any(counts) or d >= '2026-12-11':
                print(f'{d}: cards={len(pairs)} missing vi={counts[0]} ko={counts[1]}',flush=True)
    report('Before')
    todo = [k for k in order if k[3:] and k not in have]
    legacy = [k for k in order if k in have and not engine.current_entry(have[k], k[:2])]
    print('Unique missing',len(todo),'voice upgrades',len(legacy),flush=True)
    if dry or not (todo or legacy):
        return
    if any(k not in public for k in todo+legacy):
        try:
            from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        except ImportError:
            subprocess.run([sys.executable,'-m','pip','install','cryptography>=44,<51'],check=True)
    counts = {'vi':0,'ko':0}
    fpt = os.getenv('FPT_MARKETPLACE_API_KEY','')
    async def generate(lang):
        queue = [k for k in todo+legacy if k.startswith(lang+'|')][:limits[lang]]
        if lang=='vi' and not fpt and queue:
            print('::warning::Ban Mai key unavailable')
            return
        failed = 0
        async def worker():
            nonlocal failed
            while queue and failed<3:
                k = queue.pop(0)
                phrase = k[3:]
                try:
                    with tempfile.TemporaryDirectory() as tmp:
                        raw = Path(tmp)/'voice.mp3'
                        duration = await asyncio.wait_for(engine._generate(lang,phrase,raw,fpt if lang=='vi' else ''),150)
                        if k in public:
                            dest = engine.target_path(lang,phrase)
                            data = raw.read_bytes()
                        else:
                            dest = ROOT/'audio'/'calendar'/engine.VOICE_DIR[lang]/(token(k)+'.bin')
                            data = seal(raw.read_bytes(),k)
                        dest.parent.mkdir(parents=True,exist_ok=True)
                        dest.write_bytes(data)
                    row = dict(src=dest.relative_to(ROOT).as_posix(),start=0,end=duration,
                               provider=engine.PROVIDER[lang],voice=engine.VOICE[lang])
                    if k in public:
                        manifest[public[k]] = row
                    else:
                        private[token(k)] = row
                    have[k] = row
                    counts[lang] += 1
                    if counts[lang]%25==0:
                        print(lang,counts[lang],'verified',flush=True)
                except Exception as exc:
                    failed += 1
                    code = getattr(exc,'code',None) or getattr(exc,'status',None)
                    print(f'::warning::{lang} {type(exc).__name__} {code or ""}',flush=True)
                    if lang=='vi' and code in (401,403,429):
                        print('::warning::Ban Mai paused until next batch. Check FPT permissions and quota.')
                        return
                await asyncio.sleep(.35)
        await asyncio.gather(*(worker() for _ in range(3 if lang=='ko' else 1)))
    await asyncio.gather(generate('ko'),generate('vi'))
    if sum(counts.values()):
        write(engine.MANIFEST,manifest)
        if private:
            write(INDEX,private)
    print('Verified updates',counts,flush=True)
    report('After')
    remaining = sum(k not in have for k in todo)
    if remaining:
        print('::warning::Still missing '+str(remaining)+' unique clips. Retry on next daily run.')
        if not sum(counts.values()):
            raise SystemExit('No progress. Check provider warnings above.')


if __name__ == '__main__':
    asyncio.run(main())
