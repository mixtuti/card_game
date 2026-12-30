"""HTTP通信を実際に発生させ、短いコード・参加上限・宛先分離・退出を検証。"""
import sys, threading, urllib.request, urllib.error, json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from lan_server import Handler,ThreadingHTTPServer,PROTOCOL,ROOMS,SIZES
server=ThreadingHTTPServer(("127.0.0.1",0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_address[1]}/"
def req(op,body=None,expect=200):
    r=urllib.request.Request(url+"api/lan/"+op,data=json.dumps(body).encode() if body is not None else None,headers={"Content-Type":"application/json"})
    try:response=urllib.request.urlopen(r,timeout=5)
    except urllib.error.HTTPError as e:response=e
    with response:
        assert response.status==expect,(op,response.status,response.read())
        return json.load(response)
def auth(m):return {k:m[k] for k in ("code","token")}
try:
    assert req("info")["protocol"]==PROTOCOL
    for game,size in SIZES.items():
        host=req("create",{"game":game,"protocol":PROTOCOL})
        assert len(host["code"])==6 and host["code"].isalnum()
        guests=[req("join",{"code":host["code"].lower(),"protocol":PROTOCOL}) for _ in range(size-1)]
        req("join",{"code":host["code"],"protocol":PROTOCOL},400)
        for g in guests:assert g["game"]==game
        for g in guests:req("send",{**auth(g),"to":0,"message":{"type":"hello","name":g["id"]}})
        messages=req("poll",auth(host))["messages"]
        assert [m["from"] for m in messages if m.get("message")]==[g["id"] for g in guests]
        req("send",{**auth(guests[0]),"to":guests[-1]["id"],"message":{"type":"state"}},400)
        req("start",{**auth(host),"members":[0,*[g["id"] for g in guests]]})
        req("join",{"code":host["code"],"protocol":PROTOCOL},400)
        req("poll",{"code":host["code"],"token":"forged"},400)
        for g in guests:req("send",{**auth(host),"to":g["id"],"message":{"type":"state","seat":g["id"],"hand":[g["id"]]}})
        for g in guests:
            items=req("poll",auth(g))["messages"]
            assert len(items)==1 and items[0]["message"]["hand"]==[g["id"]]
        req("leave",auth(guests[-1]))
        assert req("poll",auth(host))["messages"][-1]["system"]=="left"
        req("leave",auth(host))
        req("poll",auth(guests[0]),400)
        print(game,size,"HTTP room participants + private relay OK")
    assert not ROOMS
finally:
    server.shutdown()
    server.server_close()
