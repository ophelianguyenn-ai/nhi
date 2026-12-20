"""Gather current daily cards. Keep sync-only text out of the public manifest."""
import hashlib
import json
import re
import unicodedata
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from urllib.request import urlopen

from generate_selected_voices import ROOT, collect


def spoken(text):
    value = unicodedata.normalize('NFC', text)
    for _ in range(8):
        new = re.sub(r'\([^()]*\)|（[^（）]*）|\[[^\[\]]*\]|【[^【】]*】|\{[^{}]*\}', ' ', value)
        if new == value:
            break
        value = new
    return re.sub(r'\s+', ' ', re.sub(r'\s+([,.!?;:。！？])', r'\1', value)).strip()


def key(lang, text):
    return lang + '|' + spoken(text)


def token(k):
    return hashlib.sha256(('nhi-index-v1|' + k).encode()).hexdigest()


def read_sync():
    # Same read-only paths as the calendar. No scores, history or study notes.
    html = (ROOT / 'index.html').read_text(encoding='utf8')
    match = re.search(r"var SYNC_PRESET = \{ url: '(https://[a-z0-9.-]+\.firebasedatabase\.app)', code: '([a-zA-Z0-9_-]+)'", html)
    if not match:
        raise ValueError('Sync preset unavailable')
    url, code = match.groups()

    def read(path):
        with urlopen(f'{url}/sync/{code}/{path}.json', timeout=35) as response:
            result = json.load(response) or {}
            if not isinstance(result, dict):
                raise ValueError('Unexpected sync data')
            return result
    with ThreadPoolExecutor(max_workers=4) as pool:
        return list(pool.map(read, ('X', 'L/added', 'L/ed', 'L/del')))


def rows(value):
    if isinstance(value, dict):
        return [value[str(i)] for i in sorted(int(i) for i in value if i.isdigit())]
    return value if isinstance(value, list) else []


def gather(sync):
    extra, added, edits, deleted = sync
    built = json.loads((ROOT / 'lessons.json').read_text(encoding='utf8'))['lessons']
    lessons = {l['id']: l for l in built}
    lessons.update({l.get('id') or i:l for i,l in extra.items() if isinstance(l,dict)
                    and not i.startswith('_') and re.fullmatch(r'\d{4}-\d\d-\d\d',str(l.get('date')))})
    cards = {}
    for lesson in lessons.values():
        for item in rows(lesson.get('items')):
            r = rows(item)
            if len(r) >= 5 and r[0]:
                cards.setdefault(str(r[0]), (lesson['date'], r[3], r[4]))
    for i, record in added.items():
        val = record.get('v') or {}
        if isinstance(val, dict) and val.get('lesson') in lessons:
            cards[i] = (lessons[val['lesson']]['date'], val.get('vi'), val.get('ko'))
    by_date = defaultdict(list)
    for i, (date, vi, ko) in cards.items():
        if deleted.get(i, {}).get('v'):
            continue
        edit = edits.get(i, {}).get('v') or {}
        if isinstance(edit, dict):
            vi, ko = edit.get('vi') or vi, edit.get('ko') or ko
        if all(isinstance(t,str) and t.strip() and len(t)<=5000 for t in (vi, ko)):
            by_date[date].append((key('vi', vi),key('ko', ko)))
    public = {key(lang, phrase): lang+'|'+phrase for lang,phrase in collect('auto')}
    ordered = dict.fromkeys(k for d in sorted(by_date, reverse=True)
                            for pair in by_date[d] for k in pair)
    return by_date, public, list(dict.fromkeys([*ordered, *public]))


def seal(mp3, k):
    # Hide the text and raw MP3 of sync-only cards in public artifacts.
    # A learner with the same text can derive the key. This isn't access control.
    import os
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    nonce = os.urandom(12)
    secret = hashlib.sha256(('nhi-clip-v1|' + k).encode()).digest()
    return nonce + AESGCM(secret).encrypt(nonce, mp3, None)
