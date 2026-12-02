"""Fetch attributed astronomy assets and build a local China place directory. No runtime CDN."""
import json
import hashlib
import math
import pathlib
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
DEST = ROOT / "apps/web/public/games/astrology"
DEST.mkdir(parents=True, exist_ok=True)

BASE = "https://www.solarsystemscope.com/textures/download/"
ASSETS = {name+".jpg": BASE+"2k_"+name+".jpg" for name in ["sun", "moon", "mercury", "venus_surface", "mars", "jupiter", "saturn", "uranus", "neptune", "stars_milky_way"]}
ASSETS["earth.jpg"] = BASE+"2k_earth_daymap.jpg"
ASSETS["saturn-ring.png"] = BASE+"2k_saturn_ring_alpha.png"

for name, url in ASSETS.items():
    path = DEST / name
    if not path.exists():
        with urllib.request.urlopen(url, timeout=45) as response:
            path.write_bytes(response.read())
    print(name, path.stat().st_size)

# City Geo supplies Baidu BD-09 coordinates. Convert to approximate WGS84 so
# a commercial map's obfuscation is not treated as an astronomical coordinate.
def wgs84(lng, lat):
    x, y = lng - .0065, lat - .006
    z = math.sqrt(x*x+y*y) - .00002*math.sin(y*math.pi*3000/180)
    theta = math.atan2(y,x) - .000003*math.cos(x*math.pi*3000/180)
    lng, lat = z*math.cos(theta), z*math.sin(theta)
    if not (72 < lng < 138 and .8 < lat < 56):
        return lng, lat
    x, y = lng-105, lat-35
    a = -100+2*x+3*y+.2*y*y+.1*x*y+.2*math.sqrt(abs(x))
    a += (20*math.sin(6*x*math.pi)+20*math.sin(2*x*math.pi))*2/3
    a += (20*math.sin(y*math.pi)+40*math.sin(y*math.pi/3))*2/3
    a += (160*math.sin(y*math.pi/12)+320*math.sin(y*math.pi/30))*2/3
    b = 300+x+2*y+.1*x*x+.1*x*y+.1*math.sqrt(abs(x))
    b += (20*math.sin(6*x*math.pi)+20*math.sin(2*x*math.pi))*2/3
    b += (20*math.sin(x*math.pi)+40*math.sin(x*math.pi/3))*2/3
    b += (150*math.sin(x*math.pi/12)+300*math.sin(x*math.pi/30))*2/3
    rad = lat*math.pi/180
    magic = 1-.006693421622965943*math.sin(rad)**2
    dlat = a*180/((6378245*(1-.006693421622965943))/(magic*math.sqrt(magic))*math.pi)
    dlng = b*180/(6378245/math.sqrt(magic)*math.cos(rad)*math.pi)
    return lng-dlng, lat-dlat

url = "https://raw.githubusercontent.com/88250/city-geo/master/data.json"
with urllib.request.urlopen(url, timeout=45) as response:
    rows = json.load(response)
places = {}
municipalities = {"北京市", "天津市", "上海市", "重庆市"}
for row in rows:
    province, city, area = row["province"], row["city"], row["area"]
    if row["country"] != "中国" or not province:
        continue
    parts = [province]
    if city not in (province, "市辖区", "县", "省直辖县级行政区划", "自治区直辖县级行政区划", ""):
        parts.append(city)
    if area and area not in parts:
        parts.append(area)
    label = " · ".join(parts)
    if not row.get("lng") or not row.get("lat"):
        continue
    lng, lat = wgs84(float(row["lng"]), float(row["lat"]))
    if not (17 < lat < 55 and 73 < lng < 136):
        continue
    zone = "Asia/Shanghai"
    if "香港" in province: zone = "Asia/Hong_Kong"
    elif "澳门" in province: zone = "Asia/Macau"
    elif "台湾" in province: zone = "Asia/Taipei"
    places[label] = dict(label=label, province=province, latitude=round(lat,5), longitude=round(lng,5), timeZone=zone, needsClockChoice="新疆" in province)

# Publicly documented representative points for entries absent in the source.
for label, province, lat, lng, zone in [
    ("香港特别行政区", "香港特别行政区", 22.3193, 114.1694, "Asia/Hong_Kong"),
    ("澳门特别行政区", "澳门特别行政区", 22.1987, 113.5439, "Asia/Macau"),
    ("台湾省 · 台北市", "台湾省", 25.0330, 121.5654, "Asia/Taipei"),
    ("台湾省 · 高雄市", "台湾省", 22.6273, 120.3014, "Asia/Taipei"),
    ("台湾省 · 台中市", "台湾省", 24.1477, 120.6736, "Asia/Taipei"),
]:
    places.setdefault(label, dict(label=label, province=province, latitude=lat, longitude=lng, timeZone=zone, needsClockChoice=False))
result = [dict(id="cn-"+hashlib.sha256(label.encode("utf-8")).hexdigest()[:12], **place) for label, place in sorted(places.items())]
out = ROOT / "apps/server/src/games/astrology/places.json"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
with urllib.request.urlopen("https://raw.githubusercontent.com/88250/city-geo/master/LICENSE", timeout=30) as response:
    (DEST / "CityGeo-LICENSE.txt").write_bytes(response.read())
print("China places", len(result))
