#!/usr/bin/env python3
"""Local preview server with a same-origin relay for user-configured LAN gateways.

The native apps use their own network bridges. This server supplies the same
feature to the local browser preview when the gateway does not allow CORS.
"""
import argparse, ipaddress, json, urllib.request, urllib.error
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):return None

def local_host(host):
    h=(host or '').lower()
    if h=='localhost' or h.endswith(('.localhost','.local')):return True
    try:
        a=ipaddress.ip_address(h)
        return any(a in ipaddress.ip_network(n) for n in (['127.0.0.0/8','10.0.0.0/8','172.16.0.0/12','192.168.0.0/16','169.254.0.0/16'] if a.version==4 else ['::1/128','fc00::/7','fe80::/10']))
    except ValueError:return False

class Server(SimpleHTTPRequestHandler):
    def valid_origin(self):
        hosts={f'127.0.0.1:{self.server.server_port}',f'localhost:{self.server.server_port}'}
        return self.headers.get('Host') in hosts and self.headers.get('Origin',f'http://{self.headers.get("Host")}') in {f'http://{h}' for h in hosts}
    def send_bytes(self,status,data,kind='application/json'):
        self.send_response(status);self.send_header('Content-Type',kind);self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(data)
    def do_GET(self):
        if not self.valid_origin():self.send_error(403);return
        if self.path=='/api/local-gateway':self.send_bytes(200,b'{"localGateway":true,"schema":1}');return
        super().do_GET()
    def do_POST(self):
        if self.path!='/api/local-gateway' or not self.valid_origin():self.send_error(403);return
        try:
            length=int(self.headers.get('Content-Length','0'))
            if not 0<length<=8388608:raise ValueError('请求大小不正确')
            request=json.loads(self.rfile.read(length));base=request['baseUrl'];url=urlsplit(base)
            if url.scheme not in ('http','https')or not local_host(url.hostname)or url.username or url.password or url.query or url.fragment:raise ValueError('预览中转仅支持本机或局域网地址')
            op=request.get('op');suffix='/models' if op=='models' else '/images/generations' if request.get('protocol')=='images' else '/responses' if request.get('protocol')=='responses' else '/chat/completions'
            if op not in ('models','request'):raise ValueError('未知请求')
            headers={'Accept':'application/json, text/event-stream'};key=request.get('key','')
            if key:
                if '\r' in key or '\n' in key:raise ValueError('密钥格式无效')
                headers['Authorization']='Bearer '+key
            data=None if op=='models' else json.dumps(request['body']).encode()
            if data is not None:headers['Content-Type']='application/json'
            req=urllib.request.Request(base.rstrip('/')+suffix,data=data,headers=headers,method='GET' if op=='models' else 'POST')
            opener=urllib.request.build_opener(NoRedirect,urllib.request.ProxyHandler({}))
            with opener.open(req,timeout=25 if op=='models' else 240) as response:
                limit=33554432 if request.get('protocol')=='images' else 8388608
                data=response.read(limit+1)
                if len(data)>limit:raise ValueError('服务响应过大')
                self.send_bytes(response.status,data,response.headers.get('Content-Type','application/json'))
        except urllib.error.HTTPError as e:self.send_bytes(e.code,json.dumps({'error':f'模型服务 HTTP {e.code}'},ensure_ascii=False).encode())
        except (ValueError,KeyError):self.send_bytes(400,b'{"error":"Invalid local gateway request"}')
        except Exception:self.send_bytes(502,b'{"error":"Local gateway unreachable"}')

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=8797);parser.add_argument('--directory',default=str(Path(__file__).resolve().parents[1]));args=parser.parse_args()
    ThreadingHTTPServer(('127.0.0.1',args.port),lambda *a,**kw:Server(*a,directory=args.directory,**kw)).serve_forever()
