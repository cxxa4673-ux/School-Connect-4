#!/usr/bin/env python3
"""Download deduplicated image URLs into a resumable cache, without changing banks.

Input is a JSON array of HTTPS URLs; output is a JSON result manifest. Requires
network access to the original host. Failures are retained, not called dead
unless a final HTTP response actually reports 403/404/410. Run on an authorized
host; only explicitly allowed CDN hosts and their redirects are accepted.
"""
import argparse
import concurrent.futures
import hashlib
import json
import os
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from migrate_lib import magic

HOSTS={'app-content.cdn.examgoal.net','imagex.cdn.examgoal.net','neetcare-image.cdn.examgoal.net','gateclass.cdn.examgoal.net','gateclass.static.cdn.examgoal.net'}
MAX_BYTES=20*1024*1024

def allowed(url):
    u=urllib.parse.urlsplit(url)
    try: return u.scheme=='https' and u.hostname in HOSTS and not u.username and not u.password and u.port in (None,443)
    except ValueError: return False

class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        if not allowed(newurl): raise ValueError('redirect outside CDN allowlist')
        return super().redirect_request(req,fp,code,msg,headers,newurl)

def atomic(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    fd,name=tempfile.mkstemp(dir=path.parent,prefix='.download-')
    try:
        with os.fdopen(fd,'wb') as f:f.write(data)
        os.replace(name,path)
    finally:
        if os.path.exists(name):os.unlink(name)

def download(url,cache,timeout=30,retries=4):
    if not allowed(url): return {'url':url,'status':'rejected','error':'host is not allowed'}
    key=hashlib.sha256(url.encode()).hexdigest(); metadata=cache/(key+'.json')
    if metadata.exists():
        try:
            record=json.loads(metadata.read_text()); p=cache/record['file']; data=p.read_bytes()
            if record['url']==url and hashlib.sha256(data).hexdigest()==record['sha256'] and magic(data)==record['extension']:
                return dict(record,status='cached')
        except (OSError,ValueError,KeyError,TypeError,json.JSONDecodeError): pass
    requested=url.replace('/fly/@width/','/fly/750/')
    error=''; status=None
    for attempt in range(retries+1):
        try:
            opener=urllib.request.build_opener(SafeRedirect())
            req=urllib.request.Request(requested,headers={'User-Agent':'SchoolConnect-PYQ-Image-Archive/1.0'})
            with opener.open(req,timeout=timeout) as response:
                if not allowed(response.geturl()):raise ValueError('unexpected final host')
                data=response.read(MAX_BYTES+1)
            if len(data)>MAX_BYTES:raise ValueError('image exceeds byte limit')
            ext=magic(data); filename=key+'.'+ext
            record={'url':url,'requestedUrl':requested,'file':filename,'extension':ext,'sha256':hashlib.sha256(data).hexdigest(),'size':len(data)}
            atomic(cache/filename,data);atomic(metadata,(json.dumps(record,ensure_ascii=False,indent=2)+'\n').encode())
            return dict(record,status='downloaded')
        except (OSError,ValueError,urllib.error.URLError) as exc:
            status=exc.code if isinstance(exc,urllib.error.HTTPError) else None
            error=str(exc)
            if attempt<retries:time.sleep(min(2**attempt,16))
    return {'url':url,'requestedUrl':requested,'status':'http_error' if status else 'unresolved','httpStatus':status,'error':error,'attempts':retries+1}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('urls',type=Path);parser.add_argument('cache',type=Path);parser.add_argument('manifest',type=Path)
    parser.add_argument('--workers',type=int,default=6)
    a=parser.parse_args()
    if not 1<=a.workers<=8:parser.error('workers must be between 1 and 8')
    urls=json.loads(a.urls.read_text(encoding='utf-8'))
    if not isinstance(urls,list) or any(not isinstance(u,str) for u in urls):parser.error('expected JSON array of URL strings')
    urls=sorted(set(urls));a.cache.mkdir(parents=True,exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=a.workers) as pool:
        results=list(pool.map(lambda u:download(u,a.cache),urls))
    atomic(a.manifest,(json.dumps({'results':results},ensure_ascii=False,indent=2)+'\n').encode())
    counts={s:sum(r['status']==s for r in results) for s in sorted({r['status'] for r in results})}
    print(json.dumps({'uniqueUrls':len(urls),'counts':counts}))
    if any(r['status'] not in ('downloaded','cached') for r in results):raise SystemExit(1)
if __name__=='__main__':main()
