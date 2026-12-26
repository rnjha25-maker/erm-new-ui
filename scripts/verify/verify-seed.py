#!/usr/bin/env python3
"""Referential-integrity and BRD-conformance checks over the generated seed."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
db = json.loads((ROOT / "src/db/seed.json").read_text())
problems = []

ids = {k: {r["id"] for r in v} for k, v in db.items() if isinstance(v, list)}


def ref(collection, field, target, *, optional=True, many=False):
    """Every `field` on `collection` must name an existing row in `target`."""
    pool = ids.get(target, set())
    for row in db.get(collection, []):
        raw = row.get(field)
        values = raw if many else [raw]
        for value in values or []:
            if not value:
                if not optional:
                    problems.append(f"{collection}.{row['id']}.{field} is empty but required")
                continue
            if value not in pool:
                problems.append(
                    f"{collection}.{row['id']}.{field} -> {target}:'{value}' does not exist"
                )


# ---------------------------------------------------- §3.1 hierarchy chain
ref("companies", "groupId", "groupCompanies", optional=False)
ref("locations", "groupId", "groupCompanies", optional=False)
ref("locations", "companyId", "companies", optional=False)
ref("departments", "groupId", "groupCompanies", optional=False)
ref("departments", "companyId", "companies", optional=False)
ref("departments", "locationId", "locations", optional=False)
ref("departments", "reportsToId", "departments")
ref("businessSegments", "companyId", "companies", optional=False)
ref("businessVerticals", "companyId", "companies", optional=False)
ref("businessVerticals", "segmentId", "businessSegments", optional=False)

# Heads / owners point at users
for coll, field in [("locations", "headId"), ("departments", "headId"),
                    ("departments", "riskOwnerId"), ("businessSegments", "headId"),
                    ("businessVerticals", "headId")]:
    ref(coll, field, "users")

ref("businessSegments", "departmentIds", "departments", many=True)

# ------------------------------------------------------------- §4.5 users
ref("users", "managerId", "users")
ref("users", "groupId", "groupCompanies")
ref("users", "companyId", "companies")
ref("users", "locationId", "locations")
ref("users", "departmentId", "departments")
ref("users", "segmentId", "businessSegments")
ref("users", "verticalId", "businessVerticals")

# ------------------------------------------------------- §5 ERM records
ERM = ["risks", "riskAssessments", "controls", "controlAssessments", "treatments",
       "riskReviews", "kris", "kriReadings", "maturityAssessments"]
for coll in ERM:
    ref(coll, "groupId", "groupCompanies")
    ref(coll, "companyId", "companies")
    ref(coll, "locationId", "locations")
    ref(coll, "departmentId", "departments")
    ref(coll, "segmentId", "businessSegments")
    ref(coll, "verticalId", "businessVerticals")

ref("risks", "ownerId", "users", optional=False)
ref("risks", "coordinatorId", "users")
ref("risks", "relatedRiskIds", "risks", many=True)
ref("riskAssessments", "riskId", "risks", optional=False)
ref("riskAssessments", "reviewedById", "users")
ref("controls", "riskIds", "risks", many=True)
ref("controls", "ownerId", "users", optional=False)
ref("controls", "operatorId", "users")
ref("controlAssessments", "controlId", "controls", optional=False)
ref("treatments", "riskId", "risks", optional=False)
ref("treatments", "ownerId", "users", optional=False)
ref("riskReviews", "riskId", "risks", optional=False)
ref("kris", "riskIds", "risks", many=True)
ref("kris", "ownerId", "users", optional=False)
ref("kriReadings", "kriId", "kris", optional=False)
ref("kriReadings", "approvedById", "users")
ref("maturityAssessments", "leadAssessorId", "users", optional=False)
ref("maturityAssessments", "participatingDepartmentIds", "departments", many=True)

# Nested owners inside repeating sections
for coll, field, key in [("treatments", "actions", "ownerId"),
                         ("maturityAssessments", "roadmap", "ownerId"),
                         ("workflows", "stages", "approverId")]:
    for row in db[coll]:
        for item in row.get(field) or []:
            v = item.get(key)
            if v and v not in ids["users"]:
                problems.append(f"{coll}.{row['id']}.{field}[].{key} -> users:'{v}' missing")

# ------------------------------------------------- §6 workflows & approvals
ref("workflows", "escalationApproverId", "users")
ref("workflows", "delegateId", "users")
ref("approvals", "approverId", "users", optional=False)
ref("approvals", "submittedBy", "users", optional=False)
for row in db["approvals"]:
    coll, rid = row["collection"], row["recordId"]
    if coll not in ids:
        problems.append(f"approvals.{row['id']} names unknown collection '{coll}'")
    elif rid not in ids[coll]:
        problems.append(f"approvals.{row['id']} -> {coll}:'{rid}' does not exist")

ref("notifications", "userId", "users", optional=False)
ref("emailReports", "recipientIds", "users", many=True)

# ---------------------------------------- BRD value-domain conformance
import re

def domain(coll, field, allowed, label):
    for row in db.get(coll, []):
        v = row.get(field)
        vs = v if isinstance(v, list) else [v]
        for item in vs or []:
            if item in ("", None):
                continue
            if item not in allowed:
                problems.append(f"{coll}.{row['id']}.{field}='{item}' not in {label}")


domain("locations", "locationType", {"HQ", "Branch", "Plant", "Warehouse", "Office"},
       "§3.2.3 Location Type")
domain("companies", "companyType", {"Subsidiary", "JV", "Associate", "Branch"},
       "§3.2.2 Company Type")
domain("companies", "tolerance", {"Low", "Medium", "High", "Critical"},
       "§3.2.2 Risk Tolerance")
domain("risks", "category", {"Strategic", "Operational", "Financial", "Compliance",
                             "Reputational", "Technology", "Environmental", "HR",
                             "Third-Party", "Other"}, "§5.1.1 Risk Category")
domain("risks", "source", {"Internal", "External", "Regulatory", "Market", "Vendor",
                           "Force Majeure"}, "§5.1.1 Risk Source")
domain("risks", "status", {"Draft", "Submitted", "Under Review", "Approved", "Closed"},
       "§5.1.1 Status")
domain("treatments", "strategy", {"Accept", "Avoid", "Transfer", "Mitigate",
                                  "Exploit (Opportunity)", "Share"},
       "§5.4 Response Strategy")
domain("treatments", "status", {"Not Started", "In Progress", "Completed", "Overdue",
                                "Cancelled"}, "§5.4 Treatment Status")
domain("kris", "kriCategory", {"Lagging", "Leading", "Mixed"}, "§5.6.1 KRI Category")
domain("kris", "direction", {"Above threshold = risk", "Below threshold = risk"},
       "§5.6.1 Threshold Direction")
domain("users", "status", {"Active", "Suspended", "Locked"}, "§4.5 Account Status")
domain("workflows", "workflowType", {"Sequential", "Parallel", "Conditional", "Hybrid"},
       "§6.1 Workflow Type")

# §5.1.1 minimum lengths
for r in db["risks"]:
    if len(r["description"].strip()) < 50:
        problems.append(f"risks.{r['id']}.description under the 50-char minimum")
    if len(r["rootCause"].strip()) < 30:
        problems.append(f"risks.{r['id']}.rootCause under the 30-char minimum")

# §5.1.1 Risk ID format [CO]-[DEPT]-[YEAR]-[SEQ]
for r in db["risks"]:
    if not re.fullmatch(r"[A-Z]+-[A-Z]+-\d{4}-\d{3}", r["code"]):
        problems.append(f"risks.{r['id']}.code '{r['code']}' breaks the §5.1.1 format")

# Scales must use the labelled 1..5 option values
SCALE = {"1 — Rare", "2 — Unlikely", "3 — Possible", "4 — Likely", "5 — Almost Certain",
         "1 — Negligible", "2 — Minor", "3 — Moderate", "4 — Major", "5 — Critical"}
for r in db["risks"]:
    for f in ("likelihood", "impact", "residualLikelihood", "residualImpact"):
        if r[f] and r[f] not in SCALE:
            problems.append(f"risks.{r['id']}.{f}='{r[f]}' is not a §5.2.1 scale value")

# A department's location must belong to the same company
loc = {l["id"]: l for l in db["locations"]}
for d in db["departments"]:
    if loc[d["locationId"]]["companyId"] != d["companyId"]:
        problems.append(f"departments.{d['id']} location is in a different company")

# A vertical's segment must belong to the same company
seg = {s["id"]: s for s in db["businessSegments"]}
for v in db["businessVerticals"]:
    if seg[v["segmentId"]]["companyId"] != v["companyId"]:
        problems.append(f"businessVerticals.{v['id']} segment is in a different company")

# An ERM record's department must belong to its stated company and location
dept = {d["id"]: d for d in db["departments"]}
for coll in ERM:
    for row in db[coll]:
        did = row.get("departmentId")
        if not did:
            continue
        d = dept[did]
        if d["companyId"] != row.get("companyId"):
            problems.append(f"{coll}.{row['id']} department/company mismatch")
        if row.get("locationId") and d["locationId"] != row["locationId"]:
            problems.append(f"{coll}.{row['id']} department/location mismatch")

print(f"collections: {len([k for k,v in db.items() if isinstance(v,list)])}")
print(f"rows total : {sum(len(v) for v in db.values() if isinstance(v,list))}")

if problems:
    print(f"\n{len(problems)} PROBLEM(S):")
    for p in problems[:40]:
        print("  -", p)
    sys.exit(1)

print("\nAll referential and BRD value-domain checks pass.")
