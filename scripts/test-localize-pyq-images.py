#!/usr/bin/env python3
"""Offline checks for the image localizer's safety and rewrite logic."""
import importlib.util
from pathlib import Path
from urllib.error import HTTPError

p = Path(__file__).with_name('localize-pyq-images.py')
spec = importlib.util.spec_from_file_location('localize_pyq_images', p)
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
u = 'https://app-content.cdn.examgoal.net/fly/@width/image/abc.png?format=png'
obj = {'questionText': 'See ![fig](' + u + ')', 'options': ['one', u], 'explanation': 'unrelated'}
local = '/question-assets/test/img_123.png'
result = m.rewrite(obj, {u: local})
assert result['questionText'] == 'See ![fig](' + local + ')'
assert result['options'] == ['one', local]
assert obj['options'][1] == u
assert m.image_extension(b'\x89PNG\r\n\x1a\nxxx') == '.png'
assert m.image_extension(b'RIFFxxxxWEBPxxxx') == '.webp'
try: m.image_extension(b'<html>not an image</html>')
except ValueError: pass
else: raise AssertionError('HTML was accepted as an image')
assert m.safe_url(u)
assert not m.safe_url('https://example.com/fake.png')
try: m.SafeRedirect().redirect_request(None, None, 302, '', {}, 'https://example.com/fake.png')
except HTTPError: pass
else: raise AssertionError('unsafe redirect accepted')
# Exercise bounded parallel downloads, including a failed URL, without network.
import json
import sys
import tempfile
from unittest.mock import patch
with tempfile.TemporaryDirectory(dir=m.ROOT / 'data/question-banks') as tmp:
    folder = Path(tmp)
    bank = folder / 'bank.json'
    assets = m.ROOT / 'public/question-assets' / folder.name
    urls = [f'https://app-content.cdn.examgoal.net/image/test-{i}.png' for i in range(5)]
    bank.write_text(json.dumps({'questions': [{'questionText': ' '.join(urls)}]}))
    def fake_fetch(url, timeout):
        if 'test-0' in url: raise OSError('unavailable')
        return b'\x89PNG\r\n\x1a\nvalid', '.png'
    try:
        with patch.object(m, 'fetch', side_effect=fake_fetch), patch.object(sys, 'argv', ['localize', str(bank), '--limit', '2', '--attempts', '4', '--workers', '20', '--delay', '0']):
            m.main()
        result = json.loads(bank.read_text())['questions'][0]['questionText']
        assert urls[0] in result and urls[3] in result and urls[4] in result
        assert urls[1] not in result and urls[2] not in result
        assert len(list(assets.iterdir())) == 2
    finally:
        import shutil
        shutil.rmtree(assets, ignore_errors=True)
print('Localizer offline checks passed')
