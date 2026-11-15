import importlib.util
import json
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest.mock import patch

spec=importlib.util.spec_from_file_location('download_images',Path(__file__).with_name('download_images.py'))
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
URL='https://app-content.cdn.examgoal.net/fly/@width/image/test.png'
PNG=b'\x89PNG\r\n\x1a\nexample'

class Response:
    def __enter__(self):return self
    def __exit__(self,*args):pass
    def geturl(self):return URL
    def read(self,n):return PNG

class DownloaderTests(unittest.TestCase):
    def test_cache_validated_and_reused(self):
        with tempfile.TemporaryDirectory() as d:
            cache=Path(d)
            with patch.object(mod.urllib.request,'build_opener') as opener:
                opener.return_value.open.return_value=Response()
                first=mod.download(URL,cache);second=mod.download(URL,cache)
                self.assertEqual(first['status'],'downloaded');self.assertEqual(second['status'],'cached')
                self.assertEqual(opener.return_value.open.call_count,1)
                (cache/first['file']).write_bytes(b'broken')
                self.assertEqual(mod.download(URL,cache)['status'],'downloaded')
                self.assertEqual(opener.return_value.open.call_count,2)
    def test_retries_and_does_not_treat_network_errors_as_dead(self):
        with tempfile.TemporaryDirectory() as d, patch.object(mod.urllib.request,'build_opener') as opener, patch.object(mod.time,'sleep'):
            opener.return_value.open.side_effect=urllib.error.URLError('connection failure')
            r=mod.download(URL,Path(d));self.assertEqual(r['status'],'unresolved');self.assertEqual(r['attempts'],5)
            self.assertEqual(opener.return_value.open.call_count,5)
    def test_rejects_untrusted_url(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(mod.download('https://evil.example/a.png',Path(d))['status'],'rejected')

if __name__=='__main__':unittest.main()
