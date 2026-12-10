from django.conf import settings
from django.http import HttpResponse
class Cors:
    def __init__(self, get): self.get = get
    def __call__(self, req):
        r = HttpResponse() if req.method == "OPTIONS" else self.get(req)
        r["Access-Control-Allow-Origin"] = settings.CORS_ORIGINS
        r["Access-Control-Allow-Headers"] = "content-type"
        return r
