"""Generate 18 months of realistic day-by-day operating history for
Sankalp Self Study Library, Bhavnagar.

The simulation walks one day at a time from 2025-02-01 to today, and at each
step does what the library owner would actually have done that day:

  * enrol walk-ins (seasonal — busy after board exams, quiet over Diwali)
  * seat each member in a room their gender + budget allows
  * take renewal money when a subscription runs out, or release the seat
    if the student has moved on
  * collect payments (sometimes partial, leaving a genuine due)
  * pay the monthly bills — rent, power, salary, water, internet

Nothing is inflated: occupancy peaks around 90%, the first months run at a
loss while the hall fills up, and roughly one member in eight is behind on
payment at any time.

Written straight to Mongo so historical dates land exactly where they belong.
"""

import random
import sys
from datetime import datetime, date, timedelta, timezone

from bson import ObjectId, Int64
from pymongo import MongoClient

sys.path.insert(0, "/Users/harmit-khimani/Desktop/reading-library-saas/.seed")
import photos  # noqa: E402
import json

SEED = 20260727
random.seed(SEED)

MONGO = "mongodb://root:changeme@localhost:27017/?authSource=admin"
TENANT = None  # filled in from ids.json / tenants collection
START = date(2025, 2, 1)
TODAY = date(2026, 7, 27)
IST = timezone(timedelta(hours=5, minutes=30))

ids = json.load(open("/Users/harmit-khimani/Desktop/reading-library-saas/.seed/ids.json"))
ROOMS, SHIFTS, PLANS = ids["rooms"], ids["shifts"], ids["plans"]

client = MongoClient(MONGO)
db = client["libraryapp_core"]
TENANT = str(db.tenants.find_one({"slug": "sankalp-library"})["_id"])
OWNER_ID = str(db.users.find_one({"tenantId": TENANT})["_id"])

# ---------------------------------------------------------------- helpers ---


def as_dt(d: date, hour=10, minute=30) -> datetime:
    """A wall-clock IST moment on day `d`, stored as UTC (how Spring writes it)."""
    return datetime(d.year, d.month, d.day, hour, minute, tzinfo=IST).astimezone(timezone.utc).replace(tzinfo=None)


def as_date_only(d: date) -> datetime:
    """A LocalDate as Spring persists it: IST midnight expressed in UTC."""
    return datetime(d.year, d.month, d.day, 0, 0, tzinfo=IST).astimezone(timezone.utc).replace(tzinfo=None)


def base(created: datetime):
    return {"tenantId": TENANT, "version": Int64(0), "createdAt": created, "updatedAt": created}


def money(x) -> str:
    return str(int(round(x)))


# ------------------------------------------------------------- name pools ---

M_FIRST = """Jay Harsh Meet Dhruv Parth Yash Nirav Rutvik Vivek Kishan Bhavik Chirag Divyesh Hardik
Jignesh Karan Manish Nikunj Pratik Raj Sagar Tejas Umang Vishal Ankit Bhargav Darshan Gaurav Hemal
Jaydeep Krunal Maulik Nilesh Piyush Ronak Sandip Tushar Vipul Akash Bhavesh Dhaval Kaushal Mihir
Nishant Prashant Rahul Sahil Smit Vatsal Ravi Ashish Jatin Kunal Milan Nayan Paresh Rakesh Sunil
Tarun Viraj Alpesh Chetan Dipak Hiren Jayesh Ketan Mayur Naresh Pankaj Rajesh Sanjay Vijay""".split()

F_FIRST = """Krupa Riya Nidhi Hetal Jinal Kinjal Mansi Nikita Priya Rutvi Shreya Trupti Urvi Vaishali
Zeel Aarti Bhoomi Dhara Foram Grishma Heena Isha Janvi Khushi Meera Neha Payal Rachana Sneha Twinkle
Vidhi Yesha Ami Bhakti Chandni Dimple Ekta Falguni Gopi Hiral Ishita Jagruti Komal Monika Nirali
Pooja Radhika Sejal Tanvi Avani Bhavna Charmi Darshana Foramben Hina Jyoti Kajal Manisha Nisha
Rekha Shital Vandana Yamini""".split()

SURNAMES = """Gohil Jadeja Vaghela Makwana Rathod Solanki Zala Sarvaiya Chudasama Dave Pandya Mehta
Shah Bhatt Joshi Trivedi Vyas Raval Parmar Chauhan Baraiya Kotadiya Savaliya Vaghani Ladani Hirpara
Dhaduk Kanani Bambhaniya Sutariya Kachhadiya Vora Desai Modi Amin Patel Thakkar Gajera Dobariya
Ramani Sonani Chavda Bhalodiya Jethva Rabari Baldha Karkar Tank Nakum""".split()

EXAMS = (["GPSC"] * 22 + ["Talati / Junior Clerk"] * 16 + ["Bank PO / IBPS"] * 12 +
         ["SSC CGL"] * 10 + ["Police Constable / PSI"] * 10 + ["GSSSB"] * 7 +
         ["UPSC"] * 6 + ["Railway RRB"] * 5 + ["TAT / TET"] * 4 + ["NEET"] * 3 +
         ["JEE"] * 2 + ["CA Inter"] * 2 + ["LLB / Judiciary"] * 1)

AREAS = ["Kalanala", "Waghawadi Road", "Ghogha Circle", "Subhashnagar", "Krishnanagar",
         "Nari Road", "Sardarnagar", "Chitra", "Ruvapari Road", "Vidyanagar", "Talaja Road",
         "Bortalav", "Anand Nagar", "Rupani Circle", "Panwadi", "Diamond Chowk",
         "Shastrinagar", "Kaliyabid", "Sidsar Road", "Adhewada"]

SOCIETIES = ["Shreeji Park", "Ganesh Residency", "Krishna Society", "Sardar Society",
             "Umiya Nagar", "Jalaram Park", "Swaminarayan Society", "Nilkanth Park",
             "Radhe Residency", "Shivam Flats", "Gokul Nagar", "Ambika Society"]

EDUCATION = ["B.A.", "B.Com", "B.Sc", "B.E. (Civil)", "B.E. (Mech)", "BCA", "B.Ed",
             "M.A.", "M.Com", "12th Pass", "B.Sc (Nursing)", "BBA", "Diploma (Civil)"]

SOURCES = ["WALK_IN"] * 40 + ["FRIEND"] * 35 + ["SOCIAL_MEDIA"] * 15 + ["ADVERTISEMENT"] * 7 + ["OTHER"] * 3
MOBILE_PREFIX = ["9825", "9426", "9099", "8511", "7359", "6353", "9737", "8460", "9979", "7043"]

used_mobiles = set()


def new_mobile() -> str:
    while True:
        m = random.choice(MOBILE_PREFIX) + f"{random.randint(0, 999999):06d}"
        if m not in used_mobiles:
            used_mobiles.add(m)
            return m


used_names = set()


def new_name(gender: str):
    for _ in range(200):
        first = random.choice(F_FIRST if gender == "FEMALE" else M_FIRST)
        sur = random.choice(SURNAMES)
        if (first, sur) not in used_names:
            used_names.add((first, sur))
            return first, sur
    return first, sur


# ---------------------------------------------------------- seat inventory ---

seats_by_room = {}
for name, rid in ROOMS.items():
    seats_by_room[name] = [
        {"id": str(s["_id"]), "num": s["seatNumber"]}
        for s in db.seats.find({"tenantId": TENANT, "roomId": rid}).sort("seatNumber", 1)
    ]
print("seat inventory:", {k: len(v) for k, v in seats_by_room.items()})

# (seatId, shiftId) -> subscription id currently holding it
occupied = {}
OVERLAP = {  # which shifts collide, so one seat is never sold twice for the same hours
    SHIFTS["Full Day"]: [SHIFTS["Full Day"], SHIFTS["Morning"], SHIFTS["Evening"]],
    SHIFTS["Morning"]: [SHIFTS["Full Day"], SHIFTS["Morning"]],
    SHIFTS["Evening"]: [SHIFTS["Full Day"], SHIFTS["Evening"]],
}


def find_seat(room_name, shift_id):
    for s in seats_by_room[room_name]:
        if all((s["id"], sh) not in occupied for sh in OVERLAP[shift_id]):
            return s
    return None


# ------------------------------------------------------------------- plans ---
# (plan name, room, shift, price, days) — how members actually pick
PLAN_META = {}
for pname, pid in PLANS.items():
    p = db.plans.find_one({"_id": ObjectId(pid)})
    PLAN_META[pname] = dict(id=pid, room=next(r for r, i in ROOMS.items() if i == p["roomId"]),
                            shift=p["shiftId"], price=int(p["price"]), days=p["durationDays"],
                            joining=int(p["joiningFee"]), deposit=int(p["securityDeposit"]),
                            name=pname)

MALE_CHOICES = (
    [PLAN_META["Main Hall — Full Day (Monthly)"]] * 42 +
    [PLAN_META["Main Hall — Morning (Monthly)"]] * 14 +
    [PLAN_META["Main Hall — Evening (Monthly)"]] * 13 +
    [PLAN_META["Main Hall — Full Day (Quarterly)"]] * 13 +
    [PLAN_META["AC Reading Room — Full Day (Monthly)"]] * 12 +
    [PLAN_META["AC Reading Room — Full Day (Quarterly)"]] * 6
)
FEMALE_CHOICES = (
    [PLAN_META["Ladies Hall — Full Day (Monthly)"]] * 40 +
    [PLAN_META["Ladies Hall — Morning (Monthly)"]] * 15 +
    [PLAN_META["Ladies Hall — Full Day (Quarterly)"]] * 14 +
    [PLAN_META["Main Hall — Full Day (Monthly)"]] * 12 +
    [PLAN_META["AC Reading Room — Full Day (Monthly)"]] * 12 +
    [PLAN_META["Main Hall — Morning (Monthly)"]] * 7
)

# ------------------------------------------------------- growth trajectory ---
# Target ACTIVE members at each month end. Shaped by the real rhythm of exam
# prep in Gujarat: a rush after board exams, a Diwali lull, a new-year surge,
# and churn once GPSC/UPSC prelims are done.
TARGET = {
    (2025, 2): 18, (2025, 3): 26, (2025, 4): 33, (2025, 5): 45, (2025, 6): 58,
    (2025, 7): 66, (2025, 8): 72, (2025, 9): 76, (2025, 10): 71, (2025, 11): 74,
    (2025, 12): 84, (2026, 1): 95, (2026, 2): 103, (2026, 3): 108, (2026, 4): 99,
    (2026, 5): 110, (2026, 6): 119, (2026, 7): 124,
}

# ------------------------------------------------------------------ state ----
members = []          # dicts we will insert
subs_docs = []
alloc_docs = []
pay_docs = []
exp_docs = []

active = {}           # memberId -> dict(sub doc, seat, plan, endDate)
member_seq = 0
receipt_seq = 0
photo_m, photo_f = 0, 0


def month_key(d: date):
    return (d.year, d.month)


def make_member(d: date, gender: str):
    """Enrol a walk-in on day d. Name, photo and hall all follow `gender`."""
    global member_seq, photo_m, photo_f
    first, sur = new_name(gender)
    full = f"{first} {sur}"
    member_seq += 1
    mid = ObjectId()
    age = random.randint(19, 30)
    dob = date(d.year - age, random.randint(1, 12), random.randint(1, 28))
    mobile = new_mobile()
    aadhaar_last4 = f"{random.randint(0, 9999):04d}"
    created = as_dt(d, random.randint(9, 19), random.randint(0, 59))

    if gender == "FEMALE":
        photo_url = photos.WOMEN[photo_f % len(photos.WOMEN)]; photo_f += 1
    else:
        photo_url = photos.MEN[photo_m % len(photos.MEN)]; photo_m += 1

    guardian_first = random.choice(M_FIRST)
    cf = {
        "fullName": full,
        "dob": dob.isoformat(),
        "gender": gender,
        "primaryMobile": mobile,
        "permanentAddress": f"{random.randint(1, 90)}, {random.choice(SOCIETIES)}, {random.choice(AREAS)}, Bhavnagar",
        "guardianName": f"{guardian_first}bhai {sur}",
        "guardianMobile": new_mobile(),
        "idProofType": "AADHAAR",
        "houseRulesAck": True,
        "termsAccepted": True,
        "education": random.choice(EDUCATION),
        "targetExam": random.choice(EXAMS),
        "source": random.choice(SOURCES),
        "marketingConsent": random.random() < 0.72,
        "photoConsent": random.random() < 0.66,
    }
    if random.random() < 0.55:
        cf["email"] = f"{first.lower()}.{sur.lower()}{random.randint(1, 99)}@gmail.com"
    if random.random() < 0.30:
        cf["bloodGroup"] = random.choice(["A+", "B+", "O+", "AB+", "A-", "B-", "O-"])

    doc = {
        "_id": mid,
        "membershipId": f"SSL-{d.year}-{member_seq:05d}",
        "fullName": full,
        "primaryMobile": mobile,
        "customFields": cf,
        "idProofNumberMasked": f"XXXX XXXX {aadhaar_last4}",
        "idProofVerifiedPendingUpload": random.random() < 0.18,
        "erased": False,
        **base(created),
        "_class": "com.libraryapp.membership.internal.Member",
    }
    members.append({"doc": doc, "photo": photo_url, "gender": gender, "joined": d})
    return doc, gender


def open_subscription(member_doc, gender, plan, d: date, seat, first_time: bool):
    """Sell a plan starting on day d and hold the seat."""
    global receipt_seq
    sid = ObjectId()
    end = d + timedelta(days=plan["days"])
    created = as_dt(d, random.randint(9, 19), random.randint(0, 59))
    sub = {
        "_id": sid,
        "memberId": str(member_doc["_id"]),
        "planId": plan["id"],
        "seatId": seat["id"],
        "roomId": ROOMS[plan["room"]],
        "shiftId": plan["shift"],
        "startDate": as_date_only(d),
        "endDate": as_date_only(end),
        "status": "ACTIVE",
        "pausedDays": 0,
        "planName": plan["name"],
        "allocationMode": "DEDICATED",
        "durationDays": plan["days"],
        "price": money(plan["price"]),
        "joiningFee": money(plan["joining"] if first_time else 0),
        "securityDeposit": money(plan["deposit"] if first_time else 0),
        "securityDepositRefundable": True,
        **base(created),
        "_class": "com.libraryapp.membership.internal.Subscription",
    }
    subs_docs.append(sub)
    alloc = {
        "_id": ObjectId(),
        "seatId": seat["id"],
        "shiftId": plan["shift"],
        "roomId": ROOMS[plan["room"]],
        "memberId": str(member_doc["_id"]),
        "subscriptionId": str(sid),
        "status": "ACTIVE",
        **base(created),
        "_class": "com.libraryapp.membership.internal.SeatAllocation",
    }
    alloc_docs.append(alloc)
    occupied[(seat["id"], plan["shift"])] = str(sid)
    return sub, alloc


def take_payment(sub, member_doc, d: date, first_time: bool):
    """Collect money for a subscription — usually in full, sometimes not."""
    global receipt_seq
    due = int(sub["price"]) + int(sub["joiningFee"]) + int(sub["securityDeposit"])
    roll = random.random()
    if roll < 0.80:                       # paid in full on the day
        parts = [(due, d)]
    elif roll < 0.92:                     # part now, rest a week or two later
        first_part = int(due * random.choice([0.5, 0.6, 0.4])) // 10 * 10
        parts = [(first_part, d), (due - first_part, d + timedelta(days=random.randint(6, 20)))]
    else:                                 # still owing — this is the dues list
        parts = [(int(due * random.choice([0.5, 0.6, 0.7])) // 10 * 10, d)]

    mode_roll = random.random()
    mode = "UPI" if mode_roll < 0.55 else "CASH" if mode_roll < 0.94 else ("CARD" if mode_roll < 0.98 else "BANK_TRANSFER")

    for amount, pay_day in parts:
        if pay_day > TODAY or amount <= 0:
            continue
        receipt_seq += 1
        created = as_dt(pay_day, random.randint(9, 20), random.randint(0, 59))
        pay_docs.append({
            "_id": ObjectId(),
            "memberId": str(member_doc["_id"]),
            "subscriptionId": str(sub["_id"]),
            "amount": money(amount),
            "mode": mode,
            "reference": (f"UPI{random.randint(10**11, 10**12 - 1)}" if mode == "UPI" else None),
            "recordedFor": pay_day.isoformat(),
            "receiptNumber": f"{receipt_seq:06d}",
            "type": "PAYMENT",
            "note": ("Joining + first month" if first_time else "Renewal"),
            "backdated": False,
            **base(created),
            "_class": "com.libraryapp.billing.internal.Payment",
        })


def release(member_id, d: date, status):
    """Member's plan ended — free the seat."""
    st = active.pop(member_id)
    sub, alloc = st["sub"], st["alloc"]
    sub["status"] = status
    sub["updatedAt"] = as_dt(d, 20, 0)
    sub["version"] = Int64(1)
    alloc["status"] = "RELEASED"
    alloc["updatedAt"] = as_dt(d, 20, 0)
    alloc["version"] = Int64(1)
    occupied.pop((alloc["seatId"], alloc["shiftId"]), None)


# ------------------------------------------------------------ the day loop ---
print(f"simulating {START} -> {TODAY} ...")
day = START
pending_join = 0.0

while day <= TODAY:
    mk = month_key(day)
    days_in_month = (date(day.year + (day.month == 12), day.month % 12 + 1, 1) - timedelta(days=1)).day

    # 1. renewals / churn for anything ending today
    for mid in [m for m, s in active.items() if s["end"] == day]:
        st = active[mid]
        mem = st["member"]
        tenure_months = (day - st["joined"]).days / 30.0
        # the longer they have stayed, the likelier they stay again; exam months bleed members
        stay = 0.91 - min(0.18, tenure_months * 0.017)
        if day.month in (4, 5):        # after GPSC/UPSC prelims
            stay -= 0.13
        if day.month in (10, 11):      # Diwali / festival break
            stay -= 0.08
        if random.random() < max(0.30, stay):
            plan = st["plan"]
            if random.random() < 0.14:                     # some switch plan on renewal
                plan = random.choice(FEMALE_CHOICES if st["gender"] == "FEMALE" else MALE_CHOICES)
            seat = st["seat"]
            need_new_seat = plan["room"] != st["plan"]["room"] or plan["shift"] != st["plan"]["shift"]
            occupied.pop((st["alloc"]["seatId"], st["alloc"]["shiftId"]), None)
            if need_new_seat:
                cand = find_seat(plan["room"], plan["shift"])
                if cand is None:
                    plan, seat = st["plan"], st["seat"]
                else:
                    seat = cand
            # close the old one
            st["sub"]["status"] = "EXPIRED"
            st["sub"]["updatedAt"] = as_dt(day, 19, 0)
            st["sub"]["version"] = Int64(1)
            st["alloc"]["status"] = "RELEASED"
            st["alloc"]["updatedAt"] = as_dt(day, 19, 0)
            st["alloc"]["version"] = Int64(1)
            sub, alloc = open_subscription(mem, st["gender"], plan, day, seat, first_time=False)
            take_payment(sub, mem, day, first_time=False)
            active[mid] = dict(sub=sub, alloc=alloc, seat=seat, plan=plan, member=mem,
                               gender=st["gender"], end=day + timedelta(days=plan["days"]),
                               joined=st["joined"])
        else:
            release(mid, day, "EXPIRED")

    # 2. new enrolments, paced to hit the month's target
    target_now = TARGET[mk]
    prev_key = (day.year, day.month - 1) if day.month > 1 else (day.year - 1, 12)
    target_prev = TARGET.get(prev_key, 0)
    # spread the month's net growth + expected churn across its days
    net_needed = target_now - len(active)
    days_left = max(1, days_in_month - day.day + 1)
    pending_join += max(0.0, net_needed / days_left) + 0.12   # steady backfill for churn
    if day.weekday() == 6:                                    # Sunday: reception shut
        pending_join *= 0.35

    while pending_join >= 1 and len(active) < 132:
        pending_join -= 1
        gender = "FEMALE" if random.random() < 0.40 else "MALE"
        choices = FEMALE_CHOICES if gender == "FEMALE" else MALE_CHOICES
        plan = seat = None
        for _ in range(14):
            cand_plan = random.choice(choices)
            cand_seat = find_seat(cand_plan["room"], cand_plan["shift"])
            if cand_seat:
                plan, seat = cand_plan, cand_seat
                break
        if plan is None:
            break                                             # genuinely full today
        mem_doc, gender = make_member(day, gender)
        sub, alloc = open_subscription(mem_doc, gender, plan, day, seat, first_time=True)
        take_payment(sub, mem_doc, day, first_time=True)
        active[str(mem_doc["_id"])] = dict(sub=sub, alloc=alloc, seat=seat, plan=plan,
                                           member=mem_doc, gender=gender,
                                           end=day + timedelta(days=plan["days"]),
                                           joined=day)

    # 3. the bills
    def add_expense(cat, amount, note, on: date):
        created = as_dt(on, random.randint(10, 18), random.randint(0, 59))
        exp_docs.append({
            "_id": ObjectId(),
            "category": cat,
            "amount": money(amount),
            "recordedFor": on.isoformat(),
            "yearMonth": f"{on.year}-{on.month:02d}",
            "note": note,
            "status": "APPROVED",
            "createdBy": OWNER_ID,
            **base(created),
            "_class": "com.libraryapp.expenses.internal.Expense",
        })

    mon = day.strftime("%B %Y")
    if day.day == 1:
        add_expense("Rent", 28000, f"Shop rent — {mon}", day)
    if day.day == 5:
        # power tracks the season: ACs run hard Apr-Jun
        summer = day.month in (4, 5, 6)
        monsoon = day.month in (7, 8, 9)
        amt = random.randint(12500, 15500) if summer else random.randint(7000, 9000) if monsoon else random.randint(5200, 7200)
        add_expense("Electricity", amt, f"GEB bill — {mon}", day)
    if day.day == 7:
        staff = 16000 if day < date(2025, 11, 1) else 18000
        add_expense("Salary", staff, "Caretaker + housekeeping", day)
    if day.day == 10:
        add_expense("Internet", 1180, f"Broadband — {mon}", day)
    if day.day == 12:
        add_expense("Water", random.randint(1400, 2600), "RO service + water cans", day)
    if day.day == 18:
        add_expense("Housekeeping", random.randint(700, 1500), "Cleaning supplies", day)
    if day.day == 22 and random.random() < 0.45:
        add_expense("Maintenance", random.randint(900, 4200),
                    random.choice(["Chair repair", "Tube-light replacement", "Plumbing fix",
                                   "Door lock repair", "Fan servicing"]), day)
    if day.month in (4, 10) and day.day == 20:
        add_expense("Maintenance", random.randint(6500, 12000), "AC servicing (all units)", day)
    if day.day == 25 and random.random() < 0.30:
        add_expense("Marketing", random.randint(800, 3500),
                    random.choice(["Pamphlet printing", "Instagram promotion",
                                   "Banner at Ghogha Circle", "College notice-board ads"]), day)
    if day.day == 28 and random.random() < 0.22:
        add_expense("Stationery", random.randint(400, 1400), "Registers, pens, ID card sheets", day)

    day += timedelta(days=1)

# --------------------------------------------------------------- write out ---
print(f"members={len(members)}  subscriptions={len(subs_docs)}  payments={len(pay_docs)}  expenses={len(exp_docs)}")
print(f"active at end={len(active)}  seats held={len(occupied)}")

db.members.delete_many({"tenantId": TENANT})
db.subscriptions.delete_many({"tenantId": TENANT})
db.seat_allocations.delete_many({"tenantId": TENANT})
db.payments.delete_many({"tenantId": TENANT})
db.expenses.delete_many({"tenantId": TENANT})

db.members.insert_many([m["doc"] for m in members])
db.subscriptions.insert_many(subs_docs)
db.seat_allocations.insert_many(alloc_docs)
db.payments.insert_many(pay_docs)
db.expenses.insert_many(exp_docs)

# make sure the app's counters continue from where the history stops
db.sequences.update_one({"_id": f"{TENANT}:member"}, {"$set": {"value": member_seq}}, upsert=True)
db.sequences.update_one({"_id": f"{TENANT}:receipt"}, {"$set": {"value": receipt_seq}}, upsert=True)

# expense categories the history actually used
for c in ["Rent", "Electricity", "Salary", "Internet", "Water", "Housekeeping",
          "Maintenance", "Marketing", "Stationery"]:
    db.expense_categories.update_one(
        {"tenantId": TENANT, "name": c},
        {"$setOnInsert": {"_id": ObjectId(), "name": c, **base(as_dt(START)),
                          "_class": "com.libraryapp.expenses.internal.ExpenseCategory"}},
        upsert=True)

json.dump({"tenantId": TENANT,
           "members": [{"id": str(m["doc"]["_id"]), "photo": m["photo"],
                        "name": m["doc"]["fullName"], "gender": m["gender"],
                        "consent": m["doc"]["customFields"]["photoConsent"],
                        "exam": m["doc"]["customFields"]["targetExam"],
                        "joined": m["joined"].isoformat()} for m in members]},
          open("/Users/harmit-khimani/Desktop/reading-library-saas/.seed/members.json", "w"))

print("written to mongo. sequences: member=%d receipt=%d" % (member_seq, receipt_seq))
