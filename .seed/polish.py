"""Second pass over the generated history — the details that make it look like
a library someone actually runs, rather than a clean simulation:

  * a handful of seats out of service (broken chair, dead socket)
  * students who paused for a wedding or an exam trip
  * mid-term cancellations with a pro-rata refund
  * security deposits returned when a student finally leaves
  * enquiries from the public page, some converted
  * achievers who cleared their exam, with consent recorded
  * the library's own public profile and billing details
"""

import json
import os
import random
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone

from bson import ObjectId, Int64
from pymongo import MongoClient

SEED_DIR = os.path.dirname(os.path.abspath(__file__))
random.seed(4242)
IST = timezone(timedelta(hours=5, minutes=30))
TODAY = date(2026, 7, 27)

db = MongoClient("mongodb://root:changeme@localhost:27018/?authSource=admin")["libraryapp_core"]
T = str(db.tenants.find_one({"slug": "sankalplibrary"})["_id"])
ids = json.load(open(os.path.join(SEED_DIR, "ids.json")))
ROOMS = ids["rooms"]
ROOM_NAME = {v: k for k, v in ROOMS.items()}


def as_dt(d, h=12, m=0):
    return datetime(d.year, d.month, d.day, h, m, tzinfo=IST).astimezone(timezone.utc).replace(tzinfo=None)


def as_date_only(d):
    return datetime(d.year, d.month, d.day, 0, 0, tzinfo=IST).astimezone(timezone.utc).replace(tzinfo=None)


def base(created):
    return {"tenantId": T, "version": Int64(0), "createdAt": created, "updatedAt": created}


members = {str(m["_id"]): m for m in db.members.find({"tenantId": T})}
receipt = int(max(p["receiptNumber"] for p in db.payments.find({"tenantId": T}, {"receiptNumber": 1})))


def next_receipt():
    global receipt
    receipt += 1
    return f"{receipt:06d}"


# ---------------------------------------------------------------------------
# 1. Mid-term cancellations — a few students left before their plan ran out and
#    got the unused days back plus their deposit.
# ---------------------------------------------------------------------------
active_subs = list(db.subscriptions.find({"tenantId": T, "status": "ACTIVE"}))
random.shuffle(active_subs)
cancelled = 0
# take two from the AC room so it is not sitting at a suspicious 100%
ac_actives = [s for s in active_subs if ROOM_NAME[s["roomId"]] == "AC Reading Room"]
picks = ac_actives[:2] + [s for s in active_subs if s not in ac_actives[:2]][:3]

for sub in picks:
    start = sub["startDate"].date() + timedelta(days=0)
    # cancel somewhere in the middle of the term, but not in the future
    span = (TODAY - start).days
    if span < 4:
        continue
    cancel_on = start + timedelta(days=random.randint(3, max(4, span - 1)))
    if cancel_on >= TODAY:
        cancel_on = TODAY - timedelta(days=random.randint(1, 5))
    used = (cancel_on - start).days
    unused = max(0, sub["durationDays"] - used)
    pro_rata = int(int(sub["price"]) * unused / sub["durationDays"]) // 10 * 10
    refund = pro_rata + int(sub["securityDeposit"])

    db.subscriptions.update_one({"_id": sub["_id"]}, {"$set": {
        "status": "CANCELLED", "refundAmount": str(refund),
        "updatedAt": as_dt(cancel_on, 17), "version": Int64(2)}})
    db.seat_allocations.update_one({"tenantId": T, "subscriptionId": str(sub["_id"])}, {"$set": {
        "status": "RELEASED", "updatedAt": as_dt(cancel_on, 17), "version": Int64(2)}})
    if refund > 0:
        db.payments.insert_one({
            "_id": ObjectId(), "memberId": sub["memberId"], "subscriptionId": str(sub["_id"]),
            "amount": str(refund), "mode": "CASH", "reference": None,
            "recordedFor": cancel_on.isoformat(), "receiptNumber": next_receipt(),
            "type": "REFUND", "note": f"Cancellation refund ({unused} unused days + deposit)",
            "backdated": False, **base(as_dt(cancel_on, 17)),
            "_class": "com.libraryapp.billing.internal.Payment"})
    cancelled += 1
print(f"cancellations with refund: {cancelled}")

# ---------------------------------------------------------------------------
# 2. Paused subscriptions — students away for a wedding / exam centre trip.
#    A pause keeps the seat, so the allocation stays ACTIVE.
# ---------------------------------------------------------------------------
still_active = list(db.subscriptions.find({"tenantId": T, "status": "ACTIVE"}))
random.shuffle(still_active)
paused = 0
for sub in still_active[:4]:
    paused_on = TODAY - timedelta(days=random.randint(2, 12))
    db.subscriptions.update_one({"_id": sub["_id"]}, {"$set": {
        "status": "PAUSED", "pausedOn": as_date_only(paused_on),
        "updatedAt": as_dt(paused_on, 11), "version": Int64(1)}})
    paused += 1
print(f"paused subscriptions: {paused}")

# ---------------------------------------------------------------------------
# 3. Security deposits returned to students who have left for good.
# ---------------------------------------------------------------------------
active_member_ids = {s["memberId"] for s in db.subscriptions.find(
    {"tenantId": T, "status": {"$in": ["ACTIVE", "PAUSED"]}}, {"memberId": 1})}
paid_deposit = {}
for s in db.subscriptions.find({"tenantId": T}):
    if int(s.get("securityDeposit", 0)) > 0:
        paid_deposit[s["memberId"]] = (str(s["_id"]), int(s["securityDeposit"]))

departed = [m for m in paid_deposit if m not in active_member_ids]
refunded = 0
for mid in departed:
    if random.random() > 0.72:      # not everyone comes back to collect it
        continue
    sub_id, amount = paid_deposit[mid]
    last = db.subscriptions.find({"tenantId": T, "memberId": mid}).sort("endDate", -1).limit(1)
    last = list(last)[0]
    when = last["endDate"].date() + timedelta(days=random.randint(0, 9))
    if when > TODAY:
        continue
    db.payments.insert_one({
        "_id": ObjectId(), "memberId": mid, "subscriptionId": sub_id,
        "amount": str(amount), "mode": "CASH", "reference": None,
        "recordedFor": when.isoformat(), "receiptNumber": next_receipt(),
        "type": "REFUND", "note": "Security deposit returned", "backdated": False,
        **base(as_dt(when, 18)), "_class": "com.libraryapp.billing.internal.Payment"})
    refunded += 1
print(f"deposit refunds: {refunded}")

# ---------------------------------------------------------------------------
# 4. Seats out of service — only ever on a seat nobody is sitting in.
# ---------------------------------------------------------------------------
held = {a["seatId"] for a in db.seat_allocations.find({"tenantId": T, "status": "ACTIVE"}, {"seatId": 1})}
free = [s for s in db.seats.find({"tenantId": T}) if str(s["_id"]) not in held]
random.shuffle(free)
maint = free[:5]
inact = free[5:7]
for s in maint:
    db.seats.update_one({"_id": s["_id"]}, {"$set": {"status": "MAINTENANCE", "updatedAt": as_dt(TODAY - timedelta(days=random.randint(1, 20)))}})
for s in inact:
    db.seats.update_one({"_id": s["_id"]}, {"$set": {"status": "INACTIVE", "updatedAt": as_dt(TODAY - timedelta(days=random.randint(20, 90)))}})
print(f"seats set MAINTENANCE: {len(maint)}   INACTIVE: {len(inact)}")

# ---------------------------------------------------------------------------
# 5. Enquiries from the public page.
# ---------------------------------------------------------------------------
db.leads.delete_many({"tenantId": T})
ENQUIRIES = [
    ("Do you have a seat free in the ladies hall for morning shift?", "NEW"),
    ("What are the monthly charges for full day?", "CONVERTED"),
    ("Is there any discount for 3 months together?", "CONVERTED"),
    ("Can I visit and see the library before joining?", "CONTACTED"),
    ("Do you provide locker facility?", "CONVERTED"),
    ("Is the AC room available? What is the fee?", "CONTACTED"),
    ("I am preparing for Talati exam, is night study allowed?", "NEW"),
    ("Do you have parking facility for two wheeler?", "CONVERTED"),
    ("Please share the timing details.", "LOST"),
    ("Any seat available in main hall evening batch?", "NEW"),
    ("Is Wi-Fi available for students?", "CONVERTED"),
    ("Can I pay fees monthly by UPI?", "CONTACTED"),
    ("Do you have separate seating for girls?", "CONVERTED"),
    ("What documents are required to join?", "LOST"),
]
NAMES = ["Nikunj Vora", "Payal Rathod", "Mehul Zala", "Sneha Gohil", "Ravi Chudasama",
         "Dhara Makwana", "Ankit Solanki", "Jinal Dave", "Bhavik Pandya", "Krupa Joshi",
         "Sagar Vaghela", "Hetal Trivedi", "Manish Baraiya", "Nisha Parmar"]
lead_docs = []
for i, ((msg, status), nm) in enumerate(zip(ENQUIRIES, NAMES)):
    when = TODAY - timedelta(days=random.randint(1, 150))
    lead_docs.append({
        "_id": ObjectId(), "name": nm,
        "mobile": random.choice(["9825", "9426", "8511", "7359"]) + f"{random.randint(0, 999999):06d}",
        "email": "", "message": msg, "source": "public-page", "status": status,
        **base(as_dt(when, random.randint(9, 21))),
        "_class": "com.libraryapp.marketing.internal.Lead"})
db.leads.insert_many(lead_docs)
print(f"leads: {len(lead_docs)}")

# ---------------------------------------------------------------------------
# 6. Achievers — real members from the roll who cleared their exam and agreed
#    to be shown. Consent is timestamped, as the app requires before publishing.
# ---------------------------------------------------------------------------
db.success_stories.delete_many({"tenantId": T})
consenting = [m for m in members.values()
              if m["customFields"].get("photoConsent")
              and m["createdAt"].date() < date(2025, 12, 1)]
random.shuffle(consenting)

RESULTS = [
    ("GPSC", "Class 3 — Deputy Section Officer", 2026,
     "I studied here for eleven months straight. The morning shift discipline is what got me through."),
    ("Talati / Junior Clerk", "Selected — Bhavnagar district", 2026,
     "Quiet hall, no distractions, and the owner knows every student by name. That mattered."),
    ("Bank PO / IBPS", "IBPS PO — Bank of Baroda", 2025,
     "The evening batch suited my college timings perfectly. Cleared PO in my second attempt."),
    ("Police Constable / PSI", "PSI — Gujarat Police", 2026,
     "Affordable fees and a proper study atmosphere. I could not have prepared at home."),
    ("SSC CGL", "SSC CGL — Tier 2 cleared", 2026,
     "The AC reading room during summer was worth every rupee. Fully focused study."),
    ("GSSSB", "Selected — Junior Assistant", 2025,
     "Started here with zero preparation. The consistency of coming daily changed everything."),
]
stories = []
for i, (exam, rank, year, testimonial) in enumerate(RESULTS):
    match = next((m for m in consenting if m["customFields"].get("targetExam") == exam), None)
    if match is None:
        match = consenting[i]
    consenting.remove(match)
    when = as_dt(TODAY - timedelta(days=random.randint(20, 220)))
    stories.append({
        "_id": ObjectId(), "memberId": str(match["_id"]), "name": match["fullName"],
        "exam": exam, "rank": rank, "year": year, "testimonial": testimonial,
        "category": exam, "featured": i < 3, "ordering": i + 1, "published": True,
        "consentAt": when, "consentName": match["fullName"],
        **base(when), "_class": "com.libraryapp.marketing.internal.SuccessStory"})
db.success_stories.insert_many(stories)
print(f"success stories: {len(stories)}  ({[s['name'] for s in stories]})")

# ---------------------------------------------------------------------------
# 7. Public profile + billing identity.
# ---------------------------------------------------------------------------
db.public_profiles.replace_one({"_id": ObjectId(T)}, {
    "_id": ObjectId(T),
    "tagline": "Shanti thi vaancho, safalta melvo — study in peace, succeed",
    "about": ("Sankalp Self Study Library is a 135-seat study hall on Waghawadi Road, Bhavnagar, "
              "built for students preparing for GPSC, Talati, Bank, SSC and Police recruitment "
              "exams. We provide a fixed personal desk, a locker, and a genuinely silent hall — "
              "open from 6 in the morning to 11 at night, every day. A separate air-conditioned "
              "hall for girl students and a premium AC reading room are also available."),
    "amenities": ["Fixed Personal Desk", "Personal Locker", "Separate Ladies Hall (AC)",
                  "AC Reading Room", "High-Speed Wi-Fi", "RO Drinking Water", "CCTV Surveillance",
                  "Power Backup", "Two-Wheeler Parking", "Newspaper & Magazines",
                  "Reading Lamp at Every Desk"],
    "timings": "6:00 AM to 11:00 PM — all seven days",
    "address": "2nd Floor, Shreeji Complex, Waghawadi Road, Nr. Ghogha Circle, Bhavnagar, Gujarat - 364002",
    "phone": "9825042318",
    "email": "info@sankalplibrary.in",
    "mapsUrl": "https://maps.google.com/?q=Waghawadi+Road+Bhavnagar+Gujarat",
    "_class": "com.libraryapp.marketing.internal.PublicProfile",
}, upsert=True)

db.billing_profiles.replace_one({"_id": ObjectId(T)}, {
    "_id": ObjectId(T),
    "legalName": "Sankalp Self Study Library",
    "libCode": "SSL",
    "gstin": "24AABCS1429B1ZQ",
    "address": "2nd Floor, Shreeji Complex, Waghawadi Road, Bhavnagar, Gujarat - 364002",
    "_class": "com.libraryapp.billing.internal.BillingProfile",
}, upsert=True)
print("public profile + billing profile written")
