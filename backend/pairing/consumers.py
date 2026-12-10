import secrets
from urllib.parse import parse_qs
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from django.core.cache import cache

class Signal(AsyncJsonWebsocketConsumer):
    """Relays SDP/ICE only. Never sees file data."""
    async def connect(self):
        self.sid = self.scope["url_route"]["kwargs"]["sid"]
        q = parse_qs(self.scope["query_string"].decode())
        sess = cache.get("sess:" + self.sid)
        self.role = q.get("role", ["r"])[0]
        if not sess or (self.role == "s" and not secrets.compare_digest(q.get("token", [""])[0], sess["token"])):
            await self.close(code=4403); return
        self.pid = secrets.token_hex(4)
        self.rid = "".join(c for c in q.get("rid", [""])[0] if c.isalnum() or c == "-")[:40]
        self.me, self.sender_grp = f"p_{self.sid}_{self.pid}", f"sender_{self.sid}"
        await self.channel_layer.group_add(self.me, self.channel_name)
        if self.role == "s":
            await self.channel_layer.group_add(self.sender_grp, self.channel_name)
        await self.accept()
        if self.role != "s":
            await self.channel_layer.group_send(self.sender_grp, {"type": "relay", "payload": {"type": "joined", "from": self.pid, "rid": self.rid}})

    async def receive_json(self, m):
        if m.get("type") == "paired" and self.role == "s":
            # Sender approved a receiver: the session no longer expires while the sender stays connected.
            sess = cache.get("sess:" + self.sid)
            if sess: cache.set("sess:" + self.sid, sess, None)
            return
        if m.get("type") not in ("offer", "answer", "ice") or len(str(m)) > 20000: return
        to = self.sender_grp if m.get("to") == "sender" else f"p_{self.sid}_{m.get('to')}"
        await self.channel_layer.group_send(to, {"type": "relay", "payload": {"type": m["type"], "data": m.get("data"), "from": self.pid}})

    async def relay(self, e): await self.send_json(e["payload"])

    async def disconnect(self, code):
        if hasattr(self, "me"):
            await self.channel_layer.group_discard(self.me, self.channel_name)
            if self.role == "s":
                await self.channel_layer.group_discard(self.sender_grp, self.channel_name)
                cache.touch("sess:" + self.sid, 600)   # sender gone: allow a 10-minute grace period, then expire
            else: await self.channel_layer.group_send(self.sender_grp, {"type": "relay", "payload": {"type": "left", "from": self.pid}})
