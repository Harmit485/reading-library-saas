"""Fetch the curated photos once, then attach them to the library.

  * member profile photos      -> tenants/{t}/members/{id}/photo
  * ID-proof scan placeholders -> tenants/{t}/members/{id}/id-proof
  * facility photos            -> tenants/{t}/facility-photos/{id}

The ID-proof images are deliberately generated placeholder cards, not imitation
government documents — the upload/verify flow is exercised without fabricating
anything that looks like a real Aadhaar card.
"""

import io
import json
import os
import random
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

import boto3
import urllib.request
from botocore.client import Config
from bson import ObjectId, Int64
from pymongo import MongoClient

sys.path.insert(0, "/Users/harmit-khimani/Desktop/reading-library-saas/.seed")
import photos  # noqa: E402

random.seed(77)
CACHE = "/Users/harmit-khimani/Desktop/reading-library-saas/.seed/cache"
os.makedirs(CACHE, exist_ok=True)
IST = timezone(timedelta(hours=5, minutes=30))

db = MongoClient("mongodb://root:changeme@localhost:27017/?authSource=admin")["libraryapp_core"]
T = str(db.tenants.find_one({"slug": "sankalp-library"})["_id"])
s3 = boto3.client("s3", endpoint_url="http://localhost:9000",
                  aws_access_key_id="minioadmin", aws_secret_access_key="minioadmin",
                  config=Config(signature_version="s3v4"), region_name="us-east-1")
BUCKET = "libraryapp-uploads"


def fetch(url: str) -> bytes | None:
    """Download once, then serve from disk on later runs.

    Shells out to curl on purpose: this machine sits behind a TLS-intercepting
    proxy whose root CA is in the system keychain but not in Python's bundled
    certifi store, so urllib fails where curl succeeds.
    """
    import hashlib
    import subprocess

    name = os.path.join(CACHE, hashlib.sha1(url.encode()).hexdigest() + ".jpg")
    if os.path.exists(name) and os.path.getsize(name) > 5000:
        return open(name, "rb").read()
    r = subprocess.run(
        ["curl", "-sL", "--max-time", "45", "-A", "Mozilla/5.0", "-o", name, url],
        capture_output=True)
    if r.returncode != 0 or not os.path.exists(name) or os.path.getsize(name) < 5000:
        print("  fetch failed:", url[:70])
        return None
    return open(name, "rb").read()


print("downloading curated photos ...")
all_urls = photos.MEN + photos.WOMEN + photos.INTERIORS
with ThreadPoolExecutor(max_workers=12) as ex:
    blobs = dict(zip(all_urls, ex.map(fetch, all_urls)))
ok = {u: b for u, b in blobs.items() if b}
print(f"  fetched {len(ok)}/{len(all_urls)}")

men = [u for u in photos.MEN if blobs.get(u)]
women = [u for u in photos.WOMEN if blobs.get(u)]
interiors = [u for u in photos.INTERIORS if blobs.get(u)]
if not men or not women:
    raise SystemExit("no usable portraits fetched")


# ---------------------------------------------------------------- id cards ---
def id_placeholder(name: str, membership_id: str) -> bytes:
    """A clearly-marked stand-in for the scanned ID kept on file."""
    from PIL import Image, ImageDraw
    img = Image.new("RGB", (640, 400), (243, 244, 246))
    d = ImageDraw.Draw(img)
    d.rectangle([12, 12, 628, 388], outline=(148, 163, 184), width=2)
    d.rectangle([12, 12, 628, 74], fill=(30, 64, 175))
    d.text((28, 36), "IDENTITY DOCUMENT ON FILE", fill=(255, 255, 255))
    d.text((28, 120), f"Name        : {name}", fill=(15, 23, 42))
    d.text((28, 152), f"Membership  : {membership_id}", fill=(15, 23, 42))
    d.text((28, 184), "Document    : Aadhaar (verified at counter)", fill=(15, 23, 42))
    d.text((28, 216), "Number      : XXXX XXXX ****", fill=(15, 23, 42))
    d.text((28, 300), "PLACEHOLDER IMAGE - DEMONSTRATION DATA", fill=(185, 28, 28))
    d.text((28, 326), "Not a real government document.", fill=(100, 116, 139))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=82)
    return buf.getvalue()


# -------------------------------------------------------------- attach them ---
members = list(db.members.find({"tenantId": T}).sort("membershipId", 1))
print(f"attaching photos to {len(members)} members ...")

mi = fi = 0
jobs = []
for m in members:
    gender = m["customFields"].get("gender")
    if gender == "FEMALE":
        url = women[fi % len(women)]; fi += 1
    else:
        url = men[mi % len(men)]; mi += 1
    jobs.append((m, blobs[url]))


def attach(job):
    m, blob = job
    mid = str(m["_id"])
    photo_key = f"tenants/{T}/members/{mid}/photo"
    s3.put_object(Bucket=BUCKET, Key=photo_key, Body=blob, ContentType="image/jpeg")
    update = {"photoKey": photo_key}

    # ~82% have handed in their ID scan; the rest are genuinely still pending
    if random.random() < 0.82:
        idk = f"tenants/{T}/members/{mid}/id-proof"
        s3.put_object(Bucket=BUCKET, Key=idk,
                      Body=id_placeholder(m["fullName"], m["membershipId"]),
                      ContentType="image/jpeg")
        update["idProofFileKey"] = idk
        update["idProofVerifiedPendingUpload"] = False
    else:
        update["idProofVerifiedPendingUpload"] = True
    db.members.update_one({"_id": m["_id"]}, {"$set": update})


with ThreadPoolExecutor(max_workers=10) as ex:
    list(ex.map(attach, jobs))
print(f"  member photos uploaded (unique faces used: {len(men)} male / {len(women)} female)")

# ------------------------------------------------------------ facility shots ---
db.facility_photos.delete_many({"tenantId": T})
CAPTIONS = [
    "Main Hall — fixed desks, morning shift",
    "Ladies Hall — air-conditioned, separate entry",
    "AC Reading Room — premium seating",
    "Individual desk with reading lamp and charging point",
    "Personal lockers for regular students",
    "Silent zone — study in progress",
    "Reception and enquiry desk",
    "Drinking water and refreshment corner",
]
docs = []
for i, (cap, url) in enumerate(zip(CAPTIONS, interiors)):
    pid = ObjectId()
    key = f"tenants/{T}/facility-photos/{pid}"
    s3.put_object(Bucket=BUCKET, Key=key, Body=blobs[url], ContentType="image/jpeg")
    created = datetime(2025, 3, 12, 11, 0, tzinfo=IST).astimezone(timezone.utc).replace(tzinfo=None)
    docs.append({"_id": pid, "photoKey": key, "caption": cap, "ordering": i + 1,
                 "tenantId": T, "version": Int64(0), "createdAt": created, "updatedAt": created,
                 "_class": "com.libraryapp.marketing.internal.FacilityPhoto"})
db.facility_photos.insert_many(docs)
print(f"  facility photos: {len(docs)}")

total = sum(1 for _ in s3.get_paginator("list_objects_v2").paginate(Bucket=BUCKET).search("Contents[]") if _)
print(f"objects in bucket now: {total}")
