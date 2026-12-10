import base64, hashlib, hmac, secrets, time
from django.conf import settings
from django.core.cache import cache
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

@csrf_exempt
@require_POST
def create_session(req):
    sid, token = secrets.token_urlsafe(9), secrets.token_urlsafe(32)
    cache.set("sess:" + sid, {"token": token}, settings.SESSION_TTL)
    return JsonResponse({"id": sid, "token": token, "ttl": settings.SESSION_TTL})

def ice(req):
    servers = [{"urls": settings.STUN_URL}]
    if settings.TURN_URL and settings.TURN_SECRET:
        user = str(int(time.time()) + 3600)
        cred = base64.b64encode(hmac.new(settings.TURN_SECRET.encode(), user.encode(), hashlib.sha1).digest()).decode()
        servers.append({"urls": settings.TURN_URL, "username": user, "credential": cred})
    return JsonResponse({"iceServers": servers})
