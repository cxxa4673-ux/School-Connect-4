#!/usr/bin/env python3
"""Download available ExamGOAL images and replace their question-bank URLs.

Run from the repository root on a machine with access to the source CDN:
    python scripts/localize-pyq-images.py data/question-banks/mht-cet-pyq/mht-cet-pyq.json --limit 100
Only successful downloads are linked locally. The tool validates image format,
limits response size and rejects redirects outside the fixed host allowlist.
Back up or commit the bank before running it. Source material and images may
be copyrighted; verify permission before redistributing them.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import os
import re
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HOSTS = {'app-content.cdn.examgoal.net', 'imagex.cdn.examgoal.net',
         'neetcare-image.cdn.examgoal.net', 'gateclass.cdn.examgoal.net',
         'gateclass.static.cdn.examgoal.net'}
URL_RE = re.compile(r'https://(?:app-content|imagex|neetcare-image|gateclass(?:\.static)?)\.cdn\.examgoal\.net/[^\s)"<>\\]+')
MAX_BYTES = 8 * 1024 * 1024


def safe_url(url):
    u = urllib.parse.urlsplit(url)
    return u.scheme == 'https' and u.hostname in HOSTS and not u.username and not u.password and u.port in (None, 443)


class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not safe_url(newurl):
            raise urllib.error.HTTPError(newurl, code, 'Redirect outside allowed CDN hosts', headers, fp)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def image_extension(data):
    if data.startswith(b'\x89PNG\r\n\x1a\n'): return '.png'
    if data.startswith(b'\xff\xd8\xff'): return '.jpg'
    if data[:4] == b'RIFF' and data[8:12] == b'WEBP': return '.webp'
    if data.startswith((b'GIF87a', b'GIF89a')): return '.gif'
    raise ValueError('response is not a supported raster image')


def fetch(url, timeout):
    if not safe_url(url): raise ValueError('URL outside allowed CDN hosts')
    # @width is a source placeholder, not a valid concrete image width.
    requested = url.replace('/fly/@width/', '/fly/750/')
    if urllib.parse.urlsplit(requested).hostname == 'app-content.cdn.examgoal.net':
        requested = requested.replace('cdn.examgoal.net/image/', 'cdn.examgoal.net/fly/750/image/')
    opener = urllib.request.build_opener(SafeRedirect())
    req = urllib.request.Request(requested, headers={'User-Agent': 'SchoolConnect-PYQ-Image-Archive/1.0'})
    with opener.open(req, timeout=timeout) as response:
        if not safe_url(response.geturl()): raise ValueError('unexpected final host')
        if response.headers.get('Content-Length') and int(response.headers['Content-Length']) > MAX_BYTES:
            raise ValueError('image exceeds size limit')
        data = response.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES: raise ValueError('image exceeds size limit')
    return data, image_extension(data)


def strings(obj):
    if isinstance(obj, str): yield obj
    elif isinstance(obj, list):
        for v in obj: yield from strings(v)
    elif isinstance(obj, dict):
        for v in obj.values(): yield from strings(v)


def rewrite(obj, replacements):
    if isinstance(obj, str): return URL_RE.sub(lambda m: replacements.get(m.group(0), m.group(0)), obj)
    if isinstance(obj, list): return [rewrite(v, replacements) for v in obj]
    if isinstance(obj, dict): return {k: rewrite(v, replacements) for k, v in obj.items()}
    return obj


def atomic_write(path, data):
    fd, tmp = tempfile.mkstemp(prefix='.pyq-', dir=path.parent)
    try:
        with os.fdopen(fd, 'wb') as f: f.write(data)
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp): os.unlink(tmp)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('bank', help='Question bank JSON inside data/question-banks')
    parser.add_argument('--limit', type=int, default=100, help='maximum successful downloads')
    parser.add_argument('--attempts', type=int, default=200, help='maximum attempted URLs')
    parser.add_argument('--timeout', type=int, default=15)
    parser.add_argument('--delay', type=float, default=0.2, help='pause between request batches')
    parser.add_argument('--workers', type=int, default=1, help='parallel requests (1 to 20)')
    args = parser.parse_args()
    if args.limit < 1 or args.attempts < 1 or args.timeout < 1 or args.delay < 0 or not 1 <= args.workers <= 20: parser.error('invalid limits')
    bank = (ROOT / args.bank).resolve()
    allowed = (ROOT / 'data/question-banks').resolve()
    if not bank.is_relative_to(allowed) or bank.suffix != '.json' or bank.name == 'manifest.json': parser.error('bank must be a question bank JSON under data/question-banks')
    data = json.loads(bank.read_text(encoding='utf-8'))
    if not isinstance(data, dict) or not isinstance(data.get('questions'), list): parser.error('invalid bank shape')
    urls = sorted({m.group(0) for s in strings(data['questions']) for m in URL_RE.finditer(s)})
    asset_dir = ROOT / 'public/question-assets' / bank.parent.name
    asset_dir.mkdir(parents=True, exist_ok=True)
    replacements = {}; failures = []; attempts = 0
    # Use bounded waves and reduce concurrency if the CDN rate-limits us.
    # File writes and JSON rewrites stay serialized; failed URLs stay remote.
    workers = args.workers
    with ThreadPoolExecutor(max_workers=args.workers) as executor:
        while attempts < len(urls) and attempts < args.attempts and len(replacements) < args.limit:
            size = min(workers, len(urls) - attempts, args.attempts - attempts, args.limit - len(replacements))
            rate_limited = False
            batch = urls[attempts:attempts + size]
            attempts += size
            futures = [(url, executor.submit(fetch, url, args.timeout)) for url in batch]
            for url, future in futures:
                try:
                    img, ext = future.result()
                    name = 'img_' + hashlib.sha256(url.encode('utf-8')).hexdigest()[:24] + ext
                    path = asset_dir / name
                    if path.exists() and path.read_bytes() != img: raise ValueError('existing asset differs')
                    if not path.exists(): atomic_write(path, img)
                    replacements[url] = f'/question-assets/{bank.parent.name}/{name}'
                except (OSError, ValueError, urllib.error.URLError) as exc:
                    failures.append((url, str(exc)))
                    if isinstance(exc, urllib.error.HTTPError) and exc.code == 429:
                        rate_limited = True
            if rate_limited:
                workers = max(1, workers // 2)
                print(f'CDN rate limit detected; reducing concurrency to {workers} and pausing.', file=__import__('sys').stderr)
                time.sleep(15)
            elif args.delay: time.sleep(args.delay)
    if replacements:
        data['questions'] = rewrite(data['questions'], replacements)
        atomic_write(bank, (json.dumps(data, ensure_ascii=False, indent=2) + '\n').encode('utf-8'))
    print(f'URLs found: {len(urls)}; downloaded: {len(replacements)}; failed: {len(failures)}; still remote: {len(urls)-len(replacements)}')
    for url, err in failures: print(f'FAILED {url}: {err}', file=__import__('sys').stderr)
    # Fail when no progress is possible so CI does not report an empty success.
    if urls and not replacements: raise SystemExit(1)

if __name__ == '__main__': main()
