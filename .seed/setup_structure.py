"""Set up Sankalp Self Study Library's physical structure and pricing.

Replaces the tenant-provisioning defaults with the real layout:
  Main Hall        80 seats  (ANY, fan)      — the bulk of the library
  Ladies Hall      35 seats  (LADIES, AC)
  AC Reading Room  20 seats  (ANY, AC)       — premium
                  ---
                  135 seats
"""

import json
import os
import urllib.request

SEED_DIR = os.path.dirname(os.path.abspath(__file__))
BASE = "http://localhost:8080"
TOKEN = open("/tmp/sankalp_token").read().strip()


def call(method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Authorization", "Bearer " + TOKEN)
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req) as r:
            raw = r.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        print(f"  !! {method} {path} -> {e.code}: {e.read().decode()[:200]}")
        raise


# --- 1. clear the seeded sample room + plans -------------------------------
for p in call("GET", "/api/plans"):
    call("DELETE", f"/api/plans/{p['id']}")
for r in call("GET", "/api/rooms"):
    call("DELETE", f"/api/rooms/{r['id']}")
print("cleared seeded rooms + plans")

# --- 2. shifts --------------------------------------------------------------
# The seeder already made Morning / Evening / Full Day; reuse them by name.
shifts = {s["name"]: s["id"] for s in call("GET", "/api/shifts")}
print("shifts:", {k: v[-6:] for k, v in shifts.items()})


def grid(rows, cols, aisle_col=None):
    """Layout grid; an optional walkway column keeps the big hall realistic."""
    return [
        ["AISLE" if c == aisle_col else "SEAT" for c in range(cols)]
        for _ in range(rows)
    ]


# --- 3. rooms ---------------------------------------------------------------
rooms_spec = [
    dict(
        name="Main Hall",
        genderPolicy="ANY",
        ac=False,
        allocationMode="DEDICATED",
        rows=10,
        cols=9,
        layout=grid(10, 9, aisle_col=4),          # 10 x 8 = 80 seats
        amenities=["Wi-Fi", "Drinking Water", "Personal Locker", "CCTV", "Power Socket"],
    ),
    dict(
        name="Ladies Hall",
        genderPolicy="LADIES",
        ac=True,
        allocationMode="DEDICATED",
        rows=7,
        cols=5,
        layout=grid(7, 5),                        # 35 seats
        amenities=["Wi-Fi", "AC", "Drinking Water", "Personal Locker", "CCTV", "Separate Washroom"],
    ),
    dict(
        name="AC Reading Room",
        genderPolicy="ANY",
        ac=True,
        allocationMode="DEDICATED",
        rows=4,
        cols=5,
        layout=grid(4, 5),                        # 20 seats
        amenities=["Wi-Fi", "AC", "Drinking Water", "Personal Locker", "CCTV", "Power Socket", "Reading Lamp"],
    ),
]

rooms = {}
for spec in rooms_spec:
    r = call("POST", "/api/rooms", spec)
    rooms[spec["name"]] = r["id"]
    seats = call("GET", f"/api/rooms/{r['id']}/seats")
    print(f"  {spec['name']:<16} -> {len(seats)} seats")

# --- 4. plans ---------------------------------------------------------------
# Bhavnagar market rates: single shift ~Rs.400-700, full day ~Rs.700-1200.
# Quarterly carries a modest discount, which is how these libraries actually sell.
P = []
def plan(name, room, shift, days, price, joining=100, deposit=200, discount=0):
    P.append(dict(name=name, roomId=rooms[room], shiftId=shifts[shift],
                  allocationMode="DEDICATED", durationDays=days, price=price,
                  joiningFee=joining, securityDeposit=deposit,
                  securityDepositRefundable=True, lateFeePerDay=0,
                  discountPercent=discount))

# Main Hall (fan, standard)
plan("Main Hall — Full Day (Monthly)",   "Main Hall", "Full Day", 30,  700)
plan("Main Hall — Morning (Monthly)",    "Main Hall", "Morning",  30,  450)
plan("Main Hall — Evening (Monthly)",    "Main Hall", "Evening",  30,  450)
plan("Main Hall — Full Day (Quarterly)", "Main Hall", "Full Day", 90, 1950, discount=7)

# Ladies Hall (AC)
plan("Ladies Hall — Full Day (Monthly)",   "Ladies Hall", "Full Day", 30,  850)
plan("Ladies Hall — Morning (Monthly)",    "Ladies Hall", "Morning",  30,  550)
plan("Ladies Hall — Full Day (Quarterly)", "Ladies Hall", "Full Day", 90, 2400, discount=6)

# AC Reading Room (premium)
plan("AC Reading Room — Full Day (Monthly)",   "AC Reading Room", "Full Day", 30, 1200)
plan("AC Reading Room — Full Day (Quarterly)", "AC Reading Room", "Full Day", 90, 3400, discount=6)

created = {}
for spec in P:
    pl = call("POST", "/api/plans", spec)
    created[spec["name"]] = pl["id"]
    print(f"  plan: {spec['name']:<42} Rs.{spec['price']}/{spec['durationDays']}d")

# --- 5. hand the ids to the data generator ---------------------------------
out = dict(rooms=rooms, shifts=shifts, plans=created)
json.dump(out, open(os.path.join(SEED_DIR, "ids.json"), "w"), indent=1)
print("\nwrote .seed/ids.json")
