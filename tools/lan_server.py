#!/usr/bin/env python3
"""鹿人店のLAN部屋サーバー。外部サービスなし、標準ライブラリのみ。
ゲーム判定はホストのブラウザ。サーバーは部屋管理と宛先別メッセージ転送のみ担当。
"""
import argparse, json, secrets, string, threading, time, socket, ipaddress
from collections import deque
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, unquote

ROOT = Path(__file__).resolve().parent.parent
SIZES = {"poker":4,"df":5,"seven":5,"bridge":4,"snack":5,"sweets":5,"blackjack":5}
ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
PROTOCOL = 11
ROOMS = {}
LOCK = threading.RLock()
TTL = 90
MAX_BODY = 256*1024

def event(room, seat, message):
    member = room["members"].get(seat)
    if member:
        if len(member["queue"]) >= 256:
            # キューが詰まる場合は古い投影を捨て、次回の状態再取得を使う。
            member["queue"].popleft()
        member["queue"].append(message)

def clean(now):
    for code, room in list(ROOMS.items()):
        members = room["members"]
        if 0 not in members or now-members[0]["last"]>TTL:
            del ROOMS[code]
            continue
        for seat, m in list(members.items()):
            if seat and now-m["last"]>TTL:
                del members[seat]
                event(room,0,{"system":"left","from":seat})

def member():
    return {"token":secrets.token_urlsafe(24),"queue":deque(),"last":time.monotonic()}

def auth(data):
    room=ROOMS.get(data.get("code"))
    if not room: raise ValueError("部屋が見つかりません。")
    token=data.get("token")
    if not isinstance(token,str): raise ValueError("接続情報がありません。")
    for seat,m in room["members"].items():
        if secrets.compare_digest(m["token"],token):
            m["last"]=time.monotonic()
            return room,seat,m
    raise ValueError("接続が終了しました。")

def handle(command,data):
    with LOCK:
        clean(time.monotonic())
        if command=="create":
            game=data.get("game")
            if game not in SIZES or data.get("protocol")!=PROTOCOL: raise ValueError("ゲームまたはバージョンが不正です。")
            if len(ROOMS)>=64: raise ValueError("部屋がいっぱいです。")
            while True:
                code="".join(secrets.choice(ALPHABET) for _ in range(6))
                if code not in ROOMS:break
            host=member()
            ROOMS[code]={"game":game,"members":{0:host},"next":1,"started":False}
            return {"code":code,"token":host["token"],"id":0,"game":game}
        if command=="join":
            code=str(data.get("code","")).strip().upper()
            room=ROOMS.get(code)
            if data.get("protocol")!=PROTOCOL: raise ValueError("バージョンが違います。")
            if not room or room["started"]:raise ValueError("参加可能な部屋が見つかりません。")
            if len(room["members"])>=SIZES[room["game"]]:raise ValueError("満席です。")
            seat=room["next"];room["next"]+=1;m=member();room["members"][seat]=m
            event(room,0,{"system":"joined","from":seat})
            return {"code":code,"token":m["token"],"id":seat,"game":room["game"]}
        room,seat,m=auth(data)
        if command=="poll":
            messages=list(m["queue"]);m["queue"].clear()
            return {"messages":messages,"members":list(room["members"]),"started":room["started"]}
        if command=="send":
            target=data.get("to")
            msg=data.get("message")
            if type(target) is not int or target==seat or not isinstance(msg,dict) or not isinstance(msg.get("type"),str):raise ValueError("通信データが不正です。")
            if seat!=0 and target!=0:raise ValueError("ゲスト間の直接通信は不可です。")
            if target not in room["members"]:return {"delivered":False}
            event(room,target,{"from":seat,"message":msg})
            return {"delivered":True}
        if command=="start":
            if seat!=0 or room["started"]:raise ValueError("開始できません。")
            expected=data.get("members")
            if not isinstance(expected,list) or any(type(i) is not int for i in expected) or set(expected)!=set(room["members"]) or len(expected)<2:raise ValueError("参加者が変更されました。もう一度開始してください。")
            room["started"]=True
            return {"started":True}
        if command=="leave":
            if seat==0:del ROOMS[data["code"]]
            else:
                del room["members"][seat]
                event(room,0,{"system":"left","from":seat})
            return {"left":True}
        raise ValueError("不明な操作です。")

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT),**kwargs)
    def log_message(self,fmt,*args):
        # 部屋コード・トークン・手札をログに残さない
        if not self.path.startswith("/api/"):super().log_message(fmt,*args)
    def json(self,value,status=200):
        raw=json.dumps(value,ensure_ascii=False,separators=(",",":")).encode()
        self.send_response(status);self.send_header("Content-Type","application/json; charset=utf-8");self.send_header("Cache-Control","no-store");self.send_header("Content-Length",str(len(raw)));self.end_headers();self.wfile.write(raw)
    def do_GET(self):
        p=urlsplit(self.path).path
        if p=="/api/lan/info":return self.json({"protocol":PROTOCOL,"service":"deer-shop-lan"})
        # 配布サイトに必要なHTML/CSS/JS/画像/音声のみ。ディレクトリ一覧や開発ファイルを公開しない。
        rel=unquote(p).lstrip("/") or "index.html"
        path=(ROOT/rel).resolve()
        if not path.is_relative_to(ROOT) or not path.is_file() or ("/" in rel and not rel.startswith(("assets/","css/","js/"))) or path.suffix.lower() not in {".html",".css",".js",".png",".jpg",".jpeg",".webp",".svg",".mp3",".ogg",".wav",".json",".ico"}:
            return self.send_error(404)
        super().do_GET()
    def do_POST(self):
        p=urlsplit(self.path).path
        if not p.startswith("/api/lan/"):return self.send_error(404)
        # ブラウザの他サイトからのリクエストと単純フォーム投稿を拒否。
        origin=self.headers.get("Origin")
        if origin and origin not in ("http://"+self.headers.get("Host",""),"https://"+self.headers.get("Host","")):return self.json({"error":"別サイトからの接続は不可です。"},403)
        if not self.headers.get("Content-Type","").startswith("application/json"):return self.json({"error":"JSONのみ受け付けます。"},415)
        try:
            n=int(self.headers.get("Content-Length","0"))
            if not 0<n<=MAX_BODY:raise ValueError("通信データが大きすぎます。")
            data=json.loads(self.rfile.read(n))
            if not isinstance(data,dict):raise ValueError("通信データが不正です。")
            self.json(handle(p.split("/")[-1],data))
        except (ValueError,TypeError,KeyError) as e:
            self.json({"error":str(e)[:200]},400)
        except (BrokenPipeError,ConnectionResetError):pass
    def end_headers(self):
        self.send_header("X-Content-Type-Options","nosniff")
        super().end_headers()

def main():
    parser=argparse.ArgumentParser(description="鹿人店のLAN部屋サーバー")
    parser.add_argument("--port",type=int,default=8765)
    parser.add_argument("--bind",default="0.0.0.0")
    args=parser.parse_args()
    http=ThreadingHTTPServer((args.bind,args.port),Handler)
    print("鹿人店 LAN · 起動中（終了は Ctrl+C）")
    print(f"ホスト: http://localhost:{args.port}/lan.html")
    ips=set()
    try:
        with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as s:
            s.connect(("192.0.2.1",80));ips.add(s.getsockname()[0])
    except OSError:pass
    try: ips.update(socket.gethostbyname_ex(socket.gethostname())[2])
    except OSError:pass
    for ip in sorted(ips):
        if not ipaddress.ip_address(ip).is_loopback:print(f"参加:   http://{ip}:{args.port}/lan.html")
    print("同じWi-Fi内で使用。インターネットへのポート開放は不要です。",flush=True)
    try:http.serve_forever()
    except KeyboardInterrupt:pass
    finally:http.server_close()

if __name__=="__main__":main()
