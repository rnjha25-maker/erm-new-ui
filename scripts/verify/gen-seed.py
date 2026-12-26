#!/usr/bin/env python3
"""Generates src/db/seed.json for the BRD-aligned data model.

Written as a generator rather than by hand because the six-level hierarchy
means every ERM record carries six foreign keys, and keeping ~120 rows
referentially correct by hand is not realistic. Run once; seed.json is the
artifact and is hand-editable afterwards.
"""
import json
from pathlib import Path

W = lambda *a: None  # noqa: E731

# ----------------------------------------------------------------- hierarchy

groups = [
    dict(id="grp-conglomerate", name="Conglomerate Holdings Ltd.", code="CHL",
         registrationNo="U65999MH1998PLC012345",
         address="Level 24, One Lodha Place\nSenapati Bapat Marg\nMumbai 400013",
         country="India", currency="INR", fyStart="April", brandColor="#1f6feb",
         industry="Manufacturing", framework="ISO 31000",
         riskAppetite="The group accepts moderate operational risk in pursuit of market "
                      "expansion, but holds zero appetite for compliance breaches, "
                      "workplace safety incidents or loss of customer data.",
         # Healthy Enterprise licence: generous seats, expiry well in the future.
         plan="Enterprise", seatLimit=50,
         licenseStart="2026-01-01", licenseExpiry="2027-03-31",
         logo=[], status="Active", createdBy="Platform", createdAt="2024-01-15"),
    dict(id="grp-northwind", name="Northwind Group Pte Ltd", code="NWG",
         registrationNo="201834567K",
         address="8 Marina View\nAsia Square Tower 1\nSingapore 018960",
         country="Singapore", currency="SGD", fyStart="January", brandColor="#7c3aed",
         industry="Technology", framework="COSO ERM",
         riskAppetite="Northwind tolerates elevated technology and delivery risk to sustain "
                      "product velocity, subject to a hard ceiling on data-privacy exposure.",
         # EXPIRED licence (lapsed ~3 weeks before the demo date of 2026-10-02),
         # and sitting exactly at its seat cap — so this tenant demonstrates
         # both the sign-in block and the no-new-seats state.
         plan="Growth", seatLimit=2,
         licenseStart="2025-09-10", licenseExpiry="2026-09-10",
         logo=[], status="Active", createdBy="Platform", createdAt="2024-03-02"),
]

companies = [
    dict(id="co-abc", groupId="grp-conglomerate", name="ABC Manufacturing Pvt. Ltd.",
         code="ABC", companyType="Subsidiary", registrationNo="U28910MH2001PTC098765",
         activity="Precision automotive components and heavy machinery assembly",
         country="India", state="Maharashtra", currency="INR", taxId="AAACA1234F",
         tolerance="Medium", frameworks=["ISO 27001", "ISO 31000", "SOX"], brandColor="",
         status="Active", createdAt="2024-02-01"),
    dict(id="co-retail", groupId="grp-conglomerate", name="ABC Retail India Ltd.",
         code="ARI", companyType="Subsidiary", registrationNo="L51909DL2005PLC134567",
         activity="Multi-format consumer retail across apparel and grocery",
         country="India", state="Delhi", currency="INR", taxId="AABCR5678K",
         tolerance="High", frameworks=["GDPR", "PCI DSS", "ISO 27001"], brandColor="#c026d3",
         status="Active", createdAt="2024-02-14"),
    dict(id="co-nwt", groupId="grp-northwind", name="Northwind Technologies Pte Ltd",
         code="NWT", companyType="Subsidiary", registrationNo="202011223M",
         activity="Cloud platform engineering and managed services",
         country="Singapore", state="Central", currency="SGD", taxId="M90012345A",
         tolerance="High", frameworks=["ISO 27001", "GDPR"], brandColor="#0ea5e9",
         status="Active", createdAt="2024-04-20"),
]

locations = [
    dict(id="loc-mumbai", groupId="grp-conglomerate", companyId="co-abc",
         name="Mumbai Plant", code="MUM", locationType="Plant",
         address1="Plot 14, MIDC Industrial Area, Andheri East", city="Mumbai",
         state="Maharashtra", country="India", postalCode="400093",
         headId="usr-lochead-mumbai", status="Active"),
    dict(id="loc-pune", groupId="grp-conglomerate", companyId="co-abc",
         name="Pune Technology Office", code="PNQ", locationType="Office",
         address1="Tower B, Magarpatta City, Hadapsar", city="Pune",
         state="Maharashtra", country="India", postalCode="411028",
         headId="usr-depthead-it", status="Active"),
    dict(id="loc-delhi", groupId="grp-conglomerate", companyId="co-retail",
         name="Delhi HQ", code="DEL", locationType="HQ",
         address1="12th Floor, Cyber Hub, DLF Phase 2", city="Gurugram",
         state="Haryana", country="India", postalCode="122002",
         headId="usr-coadmin-retail", status="Active"),
    dict(id="loc-blr", groupId="grp-conglomerate", companyId="co-retail",
         name="Bengaluru Distribution Centre", code="BLR", locationType="Warehouse",
         address1="Survey 44, Nelamangala Industrial Belt", city="Bengaluru",
         state="Karnataka", country="India", postalCode="562123",
         headId="", status="Active"),
    dict(id="loc-sg", groupId="grp-northwind", companyId="co-nwt",
         name="Singapore HQ", code="SIN", locationType="HQ",
         address1="8 Marina View, Asia Square Tower 1", city="Singapore",
         state="Central", country="Singapore", postalCode="018960",
         headId="usr-custom", status="Active"),
]

segments = [
    dict(id="seg-industrial", groupId="grp-conglomerate", companyId="co-abc",
         name="Industrial Products", code="IND",
         description="Engineered components and assemblies sold to OEMs.",
         headId="usr-rm-abc", departmentIds=["dept-ops", "dept-fin-mum"],
         regulator="", status="Active"),
    dict(id="seg-consumer", groupId="grp-conglomerate", companyId="co-retail",
         name="Consumer Retail", code="CON",
         description="Own-brand and third-party consumer goods retail.",
         headId="usr-coadmin-retail", departmentIds=["dept-retail-ops", "dept-logistics"],
         regulator="Department of Consumer Affairs", status="Active"),
    dict(id="seg-cloud", groupId="grp-northwind", companyId="co-nwt",
         name="Cloud Services", code="CLD",
         description="Multi-tenant platform and managed infrastructure.",
         headId="usr-custom", departmentIds=["dept-eng"],
         regulator="IMDA", status="Active"),
]

verticals = [
    dict(id="vert-auto", groupId="grp-conglomerate", companyId="co-abc",
         segmentId="seg-industrial", name="Automotive Components", code="AUTO",
         description="Braking and transmission sub-assemblies.",
         headId="usr-depthead-ops", regulator="", status="Active"),
    dict(id="vert-machinery", groupId="grp-conglomerate", companyId="co-abc",
         segmentId="seg-industrial", name="Heavy Machinery", code="MACH",
         description="Material-handling and plant equipment.",
         headId="usr-rm-abc", regulator="", status="Active"),
    dict(id="vert-apparel", groupId="grp-conglomerate", companyId="co-retail",
         segmentId="seg-consumer", name="Apparel", code="APRL",
         description="Fashion and lifestyle categories.",
         headId="usr-depthead-retail", regulator="", status="Active"),
    dict(id="vert-grocery", groupId="grp-conglomerate", companyId="co-retail",
         segmentId="seg-consumer", name="Grocery", code="GROC",
         description="Fresh, packaged foods and daily essentials.",
         headId="usr-depthead-retail", regulator="FSSAI", status="Active"),
    dict(id="vert-saas", groupId="grp-northwind", companyId="co-nwt",
         segmentId="seg-cloud", name="SaaS Platform", code="SAAS",
         description="Subscription platform products.",
         headId="usr-custom", regulator="", status="Active"),
]

departments = [
    dict(id="dept-ops", groupId="grp-conglomerate", companyId="co-abc", locationId="loc-mumbai",
         name="Operations", code="OPS", deptType="Operations", headId="usr-depthead-ops",
         riskOwnerId="usr-analyst-ops", segmentId="seg-industrial", verticalId="vert-auto",
         costCenter="CC-1001", reportsToId="", status="Active"),
    dict(id="dept-fin-mum", groupId="grp-conglomerate", companyId="co-abc", locationId="loc-mumbai",
         name="Finance", code="FIN", deptType="Finance", headId="usr-rm-abc",
         riskOwnerId="usr-analyst-fin", segmentId="seg-industrial", verticalId="",
         costCenter="CC-1002", reportsToId="", status="Active"),
    dict(id="dept-it", groupId="grp-conglomerate", companyId="co-abc", locationId="loc-pune",
         name="Information Technology", code="IT", deptType="IT", headId="usr-depthead-it",
         riskOwnerId="usr-depthead-it", segmentId="", verticalId="",
         costCenter="CC-1003", reportsToId="", status="Active"),
    dict(id="dept-retail-ops", groupId="grp-conglomerate", companyId="co-retail",
         locationId="loc-delhi", name="Retail Operations", code="ROPS", deptType="Operations",
         headId="usr-depthead-retail", riskOwnerId="usr-depthead-retail",
         segmentId="seg-consumer", verticalId="vert-apparel",
         costCenter="CC-2001", reportsToId="", status="Active"),
    dict(id="dept-hr", groupId="grp-conglomerate", companyId="co-retail", locationId="loc-delhi",
         name="Human Resources", code="HR", deptType="HR", headId="usr-coadmin-retail",
         riskOwnerId="", segmentId="", verticalId="",
         costCenter="CC-2002", reportsToId="", status="Active"),
    dict(id="dept-logistics", groupId="grp-conglomerate", companyId="co-retail",
         locationId="loc-blr", name="Logistics", code="LOG", deptType="Operations",
         headId="usr-depthead-retail", riskOwnerId="", segmentId="seg-consumer",
         verticalId="vert-grocery", costCenter="CC-2003",
         reportsToId="dept-retail-ops", status="Active"),
    dict(id="dept-eng", groupId="grp-northwind", companyId="co-nwt", locationId="loc-sg",
         name="Engineering", code="ENG", deptType="IT", headId="usr-custom",
         riskOwnerId="usr-custom", segmentId="seg-cloud", verticalId="vert-saas",
         costCenter="CC-3001", reportsToId="", status="Active"),
    dict(id="dept-fin-sg", groupId="grp-northwind", companyId="co-nwt", locationId="loc-sg",
         name="Finance", code="FIN", deptType="Finance", headId="usr-custom",
         riskOwnerId="", segmentId="", verticalId="",
         costCenter="CC-3002", reportsToId="", status="Active"),
]

# --------------------------------------------------------------------- users


def u(uid, name, role, title, email, *, group="", company="", location="",
      department="", segment="", vertical="", manager="", twofa=False,
      status="Active", grants=None, denies=None, emp=None):
    return dict(
        id=uid, name=name, employeeId=emp or uid.replace("usr-", "E-").upper(),
        email=email, mobile="+91 98200 00000" if group == "grp-conglomerate" else "+65 8100 0000",
        title=title, roleId=role,
        groupId=group, companyId=company, locationId=location,
        departmentId=department, segmentId=segment, verticalId=vertical,
        managerId=manager, dashboardLayout="Default",
        notifyVia=["Email", "In-app"], digest="Immediate",
        language="English", dateFormat="DD/MM/YYYY",
        status=status, twoFactor=twofa, lastActive="2026-06-05",
        grants=grants or [], denies=denies or [],
    )


users = [
    u("usr-root", "Ananya Iyer", "role-super-admin", "Platform Administrator",
      "ananya.iyer@komorebi.io", twofa=True),

    u("usr-grp-admin", "Rohan Mehta", "role-group-admin", "Group Head of Risk",
      "rohan.mehta@conglomerate.co.in", group="grp-conglomerate", twofa=True),
    u("usr-cro", "Devika Rao", "role-executive-cro", "Chief Risk Officer",
      "devika.rao@conglomerate.co.in", group="grp-conglomerate",
      manager="usr-grp-admin", twofa=True),
    u("usr-auditor", "Imran Qureshi", "role-auditor", "Head of Internal Audit",
      "imran.qureshi@conglomerate.co.in", group="grp-conglomerate"),

    u("usr-coadmin-abc", "Priya Nair", "role-company-admin", "Company Risk Administrator",
      "priya.nair@abcmfg.co.in", group="grp-conglomerate", company="co-abc",
      location="loc-mumbai", manager="usr-grp-admin", twofa=True),
    u("usr-rm-abc", "Kabir Shah", "role-risk-manager", "Risk Manager, Industrial",
      "kabir.shah@abcmfg.co.in", group="grp-conglomerate", company="co-abc",
      location="loc-mumbai", department="dept-fin-mum", segment="seg-industrial",
      manager="usr-coadmin-abc"),
    u("usr-approver-abc", "Sunita Deshpande", "role-risk-approver", "Risk Governance Lead",
      "sunita.deshpande@abcmfg.co.in", group="grp-conglomerate", company="co-abc",
      manager="usr-coadmin-abc", twofa=True),
    u("usr-reviewer-abc", "Harish Pillai", "role-risk-reviewer", "Risk Reviewer",
      "harish.pillai@abcmfg.co.in", group="grp-conglomerate", company="co-abc",
      manager="usr-rm-abc"),
    u("usr-kri-abc", "Meera Joshi", "role-kri-monitor", "KRI Analyst",
      "meera.joshi@abcmfg.co.in", group="grp-conglomerate", company="co-abc",
      manager="usr-rm-abc"),
    u("usr-lochead-mumbai", "Vikram Patil", "role-location-head", "Plant Head, Mumbai",
      "vikram.patil@abcmfg.co.in", group="grp-conglomerate", company="co-abc",
      location="loc-mumbai", manager="usr-coadmin-abc"),
    u("usr-depthead-ops", "Farah Khan", "role-dept-head", "Head of Operations",
      "farah.khan@abcmfg.co.in", group="grp-conglomerate", company="co-abc",
      location="loc-mumbai", department="dept-ops", segment="seg-industrial",
      vertical="vert-auto", manager="usr-lochead-mumbai"),
    u("usr-depthead-it", "Arjun Menon", "role-dept-head", "Head of IT",
      "arjun.menon@abcmfg.co.in", group="grp-conglomerate", company="co-abc",
      location="loc-pune", department="dept-it", manager="usr-coadmin-abc"),
    u("usr-analyst-ops", "Neha Kulkarni", "role-risk-analyst", "Operations Risk Analyst",
      "neha.kulkarni@abcmfg.co.in", group="grp-conglomerate", company="co-abc",
      location="loc-mumbai", department="dept-ops", segment="seg-industrial",
      vertical="vert-auto", manager="usr-depthead-ops"),
    u("usr-analyst-fin", "Siddharth Bose", "role-risk-analyst", "Finance Risk Analyst",
      "siddharth.bose@abcmfg.co.in", group="grp-conglomerate", company="co-abc",
      location="loc-mumbai", department="dept-fin-mum", manager="usr-rm-abc",
      denies=["RISKID_DELETE"]),

    u("usr-coadmin-retail", "Lakshmi Venkat", "role-company-admin", "Company Risk Administrator",
      "lakshmi.venkat@abcretail.co.in", group="grp-conglomerate", company="co-retail",
      location="loc-delhi", manager="usr-grp-admin", twofa=True),
    u("usr-depthead-retail", "Gaurav Sethi", "role-dept-head", "Head of Retail Operations",
      "gaurav.sethi@abcretail.co.in", group="grp-conglomerate", company="co-retail",
      location="loc-delhi", department="dept-retail-ops", segment="seg-consumer",
      vertical="vert-apparel", manager="usr-coadmin-retail",
      grants=["REPORT_CREATE"]),
    u("usr-analyst-log", "Tara Bhatt", "role-risk-analyst", "Logistics Risk Analyst",
      "tara.bhatt@abcretail.co.in", group="grp-conglomerate", company="co-retail",
      location="loc-blr", department="dept-logistics", segment="seg-consumer",
      vertical="vert-grocery", manager="usr-depthead-retail"),
    u("usr-suspended", "Dinesh Varma", "role-risk-analyst", "Risk Analyst (on leave)",
      "dinesh.varma@abcretail.co.in", group="grp-conglomerate", company="co-retail",
      location="loc-delhi", department="dept-hr", status="Suspended"),

    u("usr-grp-admin-nw", "Wei Lin Tan", "role-group-admin", "Group Risk Director",
      "weilin.tan@northwind.sg", group="grp-northwind", twofa=True),
    u("usr-custom", "Jonas Richter", "role-custom", "Platform Engineering Lead",
      "jonas.richter@northwind.sg", group="grp-northwind", company="co-nwt",
      location="loc-sg", department="dept-eng", segment="seg-cloud", vertical="vert-saas",
      manager="usr-grp-admin-nw", grants=["RISKID_VIEW", "KRI_VIEW"]),
]

# ------------------------------------------------------------ risk taxonomy

risk_sub_categories = [
    ("Operational", ["Process Failure", "Supply Chain", "Health & Safety", "Business Continuity"]),
    ("Technology", ["Cyber Security", "System Availability", "Data Integrity", "Technical Debt"]),
    ("Financial", ["Credit", "Liquidity", "Foreign Exchange", "Cost Overrun"]),
    ("Compliance", ["Regulatory Breach", "Data Privacy", "Licensing", "Reporting"]),
    ("Strategic", ["Market Shift", "Competitor Action", "M&A Integration"]),
    ("Reputational", ["Media Coverage", "Customer Trust", "ESG"]),
    ("Third-Party", ["Vendor Failure", "Outsourcing", "Concentration"]),
    ("HR", ["Key Person", "Attrition", "Industrial Relations"]),
    ("Environmental", ["Emissions", "Waste", "Climate Transition"]),
]
sub_cats = [
    dict(id=f"sub-{c[:3].lower()}-{i}", name=n, category=c)
    for c, names in risk_sub_categories
    for i, n in enumerate(names, 1)
]

categories = [
    dict(id="cat-strategic", name="Strategic"),
    dict(id="cat-operational", name="Operational"),
    dict(id="cat-financial", name="Financial"),
    dict(id="cat-compliance", name="Compliance"),
    dict(id="cat-reputational", name="Reputational"),
    dict(id="cat-technology", name="Technology"),
    dict(id="cat-environmental", name="Environmental"),
    dict(id="cat-hr", name="HR"),
    dict(id="cat-thirdparty", name="Third-Party"),
    dict(id="cat-other", name="Other"),
]

LIK = ["", "1 — Rare", "2 — Unlikely", "3 — Possible", "4 — Likely", "5 — Almost Certain"]
IMP = ["", "1 — Negligible", "2 — Minor", "3 — Moderate", "4 — Major", "5 — Critical"]

dept_by_id = {d["id"]: d for d in departments}
co_by_id = {c["id"]: c for c in companies}


def risk(seq, dept_id, title, category, sub, source, owner, lik, imp, rlik, rimp,
         status, *, tags, stakeholders, confidential=False, regref="", vertical=None,
         coordinator="", identified=None):
    # Spread identification dates across the first half of 2026 so the
    # dashboard's risk-trend line has several monthly buckets to plot, rather
    # than every risk landing on one day. Deterministic from the sequence
    # number, so the seed stays stable across regenerations.
    if identified is None:
        month = ((seq - 1) % 6) + 1  # 1..6  (Jan–Jun 2026)
        day = ((seq * 7) % 27) + 1   # 1..28, varied but valid
        identified = f"2026-{month:02d}-{day:02d}"
    d = dept_by_id[dept_id]
    co = co_by_id[d["companyId"]]
    code = f"{co['code']}-{d['code']}-2026-{seq:03d}"
    return dict(
        id=f"rsk-{co['code'].lower()}-{d['code'].lower()}-{seq:03d}",
        code=code, title=title,
        description=(f"{title}. " * 2).strip() + " Captured during the 2026 enterprise risk "
                    "refresh and linked to the owning department for treatment tracking.",
        category=category, subCategory=sub, source=source,
        groupId=d["groupId"], companyId=d["companyId"], locationId=d["locationId"],
        departmentId=dept_id,
        segmentId=d["segmentId"],
        verticalId=vertical if vertical is not None else d["verticalId"],
        ownerId=owner, coordinatorId=coordinator,
        identifiedBy=owner, identifiedOn=identified,
        rootCause="Root-cause analysis points to insufficient preventive controls and "
                  "limited monitoring coverage at the point of failure.",
        eventDescription="If the risk materialises, operations are interrupted and "
                         "downstream commitments slip.",
        impactDescription="Financial loss from remediation and penalties, operational "
                          "disruption to dependent processes, and reputational damage with "
                          "key customers or the regulator.",
        stakeholders=stakeholders, regulatoryRef=regref,
        relatedRiskIds=[], documents=[], tags=tags,
        confidential=confidential, status=status,
        likelihood=LIK[lik], impact=IMP[imp],
        residualLikelihood=LIK[rlik], residualImpact=IMP[rimp],
    )


risks = [
    risk(1, "dept-ops", "Critical press-line breakdown halts automotive output",
         "Operational", "Process Failure", "Internal", "usr-depthead-ops",
         4, 5, 3, 4, "Approved",
         tags=["plant", "downtime", "automotive"], stakeholders=["Internal", "Customer"]),
    risk(2, "dept-ops", "Single-source supplier failure for brake castings",
         "Third-Party", "Concentration", "Vendor", "usr-analyst-ops",
         3, 5, 2, 4, "Approved",
         tags=["supply-chain", "single-source"], stakeholders=["Internal", "Customer"]),
    risk(3, "dept-ops", "Workplace safety incident on the assembly floor",
         "Operational", "Health & Safety", "Internal", "usr-depthead-ops",
         3, 5, 2, 4, "Under Review",
         tags=["safety", "ehs"], stakeholders=["Employee", "Regulatory"],
         regref="Factories Act 1948, s.7A"),
    risk(4, "dept-fin-mum", "Foreign-exchange exposure on imported tooling",
         "Financial", "Foreign Exchange", "Market", "usr-analyst-fin",
         4, 3, 3, 2, "Approved",
         tags=["fx", "treasury"], stakeholders=["Internal", "Investor"]),
    risk(5, "dept-fin-mum", "Delayed statutory reporting to the registrar",
         "Compliance", "Reporting", "Regulatory", "usr-rm-abc",
         2, 4, 1, 3, "Approved",
         tags=["compliance", "statutory"], stakeholders=["Regulatory"],
         regref="Companies Act 2013, s.137"),
    risk(6, "dept-it", "Ransomware compromise of plant control systems",
         "Technology", "Cyber Security", "External", "usr-depthead-it",
         3, 5, 2, 5, "Approved",
         tags=["cyber", "ot", "ransomware"], stakeholders=["Internal", "Customer", "Regulatory"],
         confidential=True),
    risk(7, "dept-it", "ERP availability loss during month-end close",
         "Technology", "System Availability", "Internal", "usr-depthead-it",
         3, 4, 2, 3, "Approved",
         tags=["erp", "availability"], stakeholders=["Internal"]),
    risk(8, "dept-it", "Unpatched legacy middleware accumulating technical debt",
         "Technology", "Technical Debt", "Internal", "usr-depthead-it",
         4, 3, 3, 3, "Submitted",
         tags=["tech-debt", "patching"], stakeholders=["Internal"]),
    risk(9, "dept-retail-ops", "Customer payment-card data exposure at point of sale",
         "Compliance", "Data Privacy", "External", "usr-depthead-retail",
         2, 5, 1, 4, "Approved",
         tags=["pci", "privacy", "pos"], stakeholders=["Customer", "Regulatory"],
         confidential=True, regref="DPDP Act 2023"),
    risk(10, "dept-retail-ops", "Apparel inventory shrinkage above tolerance",
         "Operational", "Process Failure", "Internal", "usr-depthead-retail",
         4, 2, 3, 2, "Approved",
         tags=["shrinkage", "stock"], stakeholders=["Internal"]),
    risk(11, "dept-logistics", "Cold-chain failure spoiling grocery stock",
         "Operational", "Supply Chain", "Internal", "usr-analyst-log",
         3, 4, 2, 3, "Approved",
         tags=["cold-chain", "grocery", "fssai"], stakeholders=["Customer", "Regulatory"],
         regref="FSSAI Regulations 2011"),
    risk(12, "dept-logistics", "Last-mile carrier concentration in south region",
         "Third-Party", "Concentration", "Vendor", "usr-analyst-log",
         3, 3, 2, 3, "Draft",
         tags=["logistics", "carrier"], stakeholders=["Internal", "Customer"]),
    risk(13, "dept-hr", "Attrition of specialist maintenance engineers",
         "HR", "Attrition", "Internal", "usr-coadmin-retail",
         4, 3, 3, 3, "Under Review",
         tags=["attrition", "key-person"], stakeholders=["Employee", "Internal"]),
    risk(14, "dept-eng", "Multi-tenant data isolation defect in the SaaS platform",
         "Technology", "Data Integrity", "Internal", "usr-custom",
         2, 5, 1, 4, "Approved",
         tags=["saas", "isolation", "privacy"], stakeholders=["Customer", "Regulatory"],
         confidential=True),
    risk(15, "dept-eng", "Cloud region outage affecting platform availability",
         "Technology", "System Availability", "External", "usr-custom",
         3, 4, 2, 4, "Approved",
         tags=["cloud", "availability", "dr"], stakeholders=["Customer"]),
]

# Cross-link a couple of related risks, per §5.1.1 "Related Risks".
by_code = {r["code"]: r for r in risks}
risks[5]["relatedRiskIds"] = [risks[6]["id"], risks[7]["id"]]
risks[6]["relatedRiskIds"] = [risks[5]["id"]]
risks[10]["relatedRiskIds"] = [risks[11]["id"]]

# ---------------------------------------------------------- §5.2 assessments

def h(r):
    """Hierarchy keys copied from a parent record."""
    return {k: r[k] for k in ("groupId", "companyId", "locationId", "departmentId",
                              "segmentId", "verticalId")}


assessments = []
for i, r in enumerate(risks, 1):
    if r["status"] in ("Draft",):
        continue
    assessments.append(dict(
        id=f"ra-{i:03d}", riskId=r["id"], **h(r),
        period="2026-01-01|2026-06-30",
        assessmentType="Periodic" if i % 3 else "Initial",
        methodology="Semi-Quantitative" if i % 2 else "Qualitative",
        likelihood=r["likelihood"], impact=r["impact"],
        velocity=["Immediate (<24h)", "Short-term (days)", "Medium-term (weeks)",
                  "Long-term (months+)"][i % 4],
        vulnerability=["Low", "Medium", "High"][i % 3],
        lossMin=str(250000 * (i % 5 + 1)), lossMax=str(1200000 * (i % 5 + 1)),
        revenueImpact=str(min(40, 3 * i)),
        distribution="" if i % 2 else "Log-normal",
        appetite=("Beyond Tolerance" if i in (1, 6, 9, 14)
                  else "At Tolerance" if i in (2, 3, 11, 15) else "Within Appetite"),
        rationale="Scoring reflects the control environment observed during the cycle, "
                  "incident history for the preceding twelve months, and the exposure "
                  "concentration identified by the owning department.",
        assessedBy=r["ownerId"], assessedOn="2026-03-05",
        reviewedById="usr-reviewer-abc" if r["companyId"] == "co-abc" else "",
        residualLikelihood=r["residualLikelihood"], residualImpact=r["residualImpact"],
        status="Approved" if r["status"] == "Approved" else "Submitted",
    ))

# -------------------------------------------------------------- §5.3 controls

control_specs = [
    ("Preventive maintenance schedule on press lines", "Preventive", "Process",
     "dept-ops", ["rsk-abc-ops-001"], "usr-depthead-ops", "usr-analyst-ops",
     "Monthly", "Semi-Automated", 4, 4),
    ("Dual-sourcing programme for critical castings", "Preventive", "Process",
     "dept-ops", ["rsk-abc-ops-002"], "usr-rm-abc", "usr-analyst-ops",
     "Quarterly", "Manual", 3, 2),
    ("Permit-to-work and shop-floor safety audits", "Detective", "Administrative",
     "dept-ops", ["rsk-abc-ops-003"], "usr-depthead-ops", "", "Weekly", "Manual", 4, 3),
    ("Forward-cover treasury policy", "Preventive", "Policy",
     "dept-fin-mum", ["rsk-abc-fin-004"], "usr-rm-abc", "usr-analyst-fin",
     "Monthly", "Manual", 4, 4),
    ("Statutory filing calendar with escalation", "Detective", "Process",
     "dept-fin-mum", ["rsk-abc-fin-005"], "usr-rm-abc", "", "Monthly",
     "Semi-Automated", 5, 4),
    ("Network segmentation between IT and OT", "Preventive", "Technical",
     "dept-it", ["rsk-abc-it-006"], "usr-depthead-it", "", "Continuous",
     "Fully Automated", 3, 2),
    ("Immutable offline backups with restore testing", "Corrective", "Technical",
     "dept-it", ["rsk-abc-it-006", "rsk-abc-it-007"], "usr-depthead-it", "",
     "Weekly", "Fully Automated", 4, 3),
    ("ERP high-availability cluster and failover drill", "Preventive", "Technical",
     "dept-it", ["rsk-abc-it-007"], "usr-depthead-it", "", "Quarterly",
     "Semi-Automated", 4, 4),
    ("PCI-DSS tokenisation at point of sale", "Preventive", "Technical",
     "dept-retail-ops", ["rsk-ari-rops-009"], "usr-depthead-retail", "",
     "Continuous", "Fully Automated", 5, 4),
    ("Cycle-count and shrinkage reconciliation", "Detective", "Process",
     "dept-retail-ops", ["rsk-ari-rops-010"], "usr-depthead-retail", "",
     "Weekly", "Semi-Automated", 3, 3),
    ("Cold-chain telemetry with threshold alarms", "Detective", "Technical",
     "dept-logistics", ["rsk-ari-log-011"], "usr-analyst-log", "", "Continuous",
     "Fully Automated", 4, 3),
    ("Tenant isolation test suite in CI", "Preventive", "Technical",
     "dept-eng", ["rsk-nwt-eng-014"], "usr-custom", "", "Continuous",
     "Fully Automated", 4, 4),
    ("Multi-region active-passive failover", "Corrective", "Technical",
     "dept-eng", ["rsk-nwt-eng-015"], "usr-custom", "", "Quarterly",
     "Semi-Automated", 3, 3),
]

EFF = ["", "1 — Inadequate", "2 — Needs Improvement", "3 — Adequate", "4 — Good", "5 — Excellent"]
risk_by_id = {r["id"]: r for r in risks}

controls, control_assessments = [], []
for i, (name, ctype, ccat, dept, rids, owner, operator, freq, auto_lvl, design, oper) in enumerate(
        control_specs, 1):
    d = dept_by_id[dept]
    co = co_by_id[d["companyId"]]
    cid = f"ctl-{i:03d}"
    controls.append(dict(
        id=cid, code=f"{co['code']}-CTL-2026-{i:03d}", riskIds=rids, name=name,
        description=f"{name}. Operated by the owning department and evidenced through "
                    "the control testing calendar.",
        controlType=ctype, controlCategory=ccat,
        groupId=d["groupId"], companyId=d["companyId"], locationId=d["locationId"],
        departmentId=dept, segmentId=d["segmentId"], verticalId=d["verticalId"],
        ownerId=owner, operatorId=operator, frequency=freq, automation=auto_lvl,
        status="Active", implementedOn="2025-07-01", reviewDue="2026-09-30",
        policies=[], testingApproach=["Walkthroughs", "Observation", "Reperformance",
                                      "Inquiry", "Analytical"][i % 5],
    ))
    control_assessments.append(dict(
        id=f"ca-{i:03d}", controlId=cid,
        groupId=d["groupId"], companyId=d["companyId"], locationId=d["locationId"],
        departmentId=dept, segmentId=d["segmentId"], verticalId=d["verticalId"],
        designScore=EFF[design], operatingScore=EFF[oper],
        testResults="Sample testing performed across the period. Evidence retained in the "
                    "control library; exceptions logged and tracked to closure.",
        evidence=[],
        gaps="" if design >= 4 and oper >= 4 else "Coverage gaps identified in out-of-hours "
             "operation and in exception follow-up timeliness.",
        improvements="" if design >= 4 and oper >= 4 else "Extend monitoring to cover the "
                     "full operating window and formalise exception escalation.",
        period="2026-01-01|2026-06-30",
        assessedBy=owner, assessedOn="2026-04-18", nextAssessment="2026-10-18",
        status="Approved" if i % 4 else "Submitted",
    ))

# ------------------------------------------------------------ §5.4 treatments

treat_specs = [
    ("rsk-abc-ops-001", "Mitigate", "Press-line resilience programme", "usr-depthead-ops",
     "2026-09-30", "Critical", 65, "In Progress", 8500000),
    ("rsk-abc-ops-002", "Mitigate", "Qualify second casting supplier", "usr-rm-abc",
     "2026-11-15", "High", 40, "In Progress", 2200000),
    ("rsk-abc-ops-003", "Mitigate", "Behavioural safety rollout", "usr-depthead-ops",
     "2026-08-31", "Critical", 80, "In Progress", 1500000),
    ("rsk-abc-fin-004", "Transfer", "Hedge 70% of tooling exposure", "usr-analyst-fin",
     "2026-07-31", "High", 100, "Completed", 0),
    ("rsk-abc-it-006", "Mitigate", "OT security hardening wave 2", "usr-depthead-it",
     "2026-12-15", "Critical", 25, "In Progress", 12000000),
    ("rsk-abc-it-007", "Mitigate", "ERP failover automation", "usr-depthead-it",
     "2026-10-01", "High", 50, "In Progress", 3400000),
    ("rsk-abc-it-008", "Accept", "Accept legacy middleware debt this cycle",
     "usr-depthead-it", "2026-12-31", "Low", 0, "Not Started", 0),
    ("rsk-ari-rops-009", "Mitigate", "PCI remediation and re-certification",
     "usr-depthead-retail", "2026-05-30", "Critical", 90, "Overdue", 4600000),
    ("rsk-ari-rops-010", "Mitigate", "Shrinkage reduction sprint", "usr-depthead-retail",
     "2026-09-15", "Medium", 35, "In Progress", 900000),
    ("rsk-ari-log-011", "Mitigate", "Cold-chain telemetry expansion", "usr-analyst-log",
     "2026-10-31", "High", 20, "In Progress", 2750000),
    ("rsk-nwt-eng-014", "Mitigate", "Isolation assurance programme", "usr-custom",
     "2026-08-15", "Critical", 70, "In Progress", 450000),
    ("rsk-nwt-eng-015", "Mitigate", "Active-active region migration", "usr-custom",
     "2027-01-31", "High", 10, "In Progress", 980000),
]

treatments = []
for i, (rid, strategy, name, owner, target, priority, progress, status, cost) in enumerate(
        treat_specs, 1):
    r = risk_by_id[rid]
    co = co_by_id[r["companyId"]]
    treatments.append(dict(
        id=f"trt-{i:03d}", code=f"{co['code']}-TRT-2026-{i:03d}", riskId=rid,
        strategy=strategy, name=name,
        description=f"{name}. The plan sequences the actions below, each with a named owner "
                    "and target date, and reports progress against the agreed milestones "
                    "until the residual exposure sits within appetite.",
        actions=[
            dict(description=f"{name} — phase 1 scoping and baseline",
                 ownerId=owner, targetDate=target, priority=priority),
            dict(description=f"{name} — phase 2 implementation and verification",
                 ownerId=owner, targetDate=target, priority="Medium"),
        ],
        **h(r),
        ownerId=owner, priority=priority, targetDate=target,
        cost=str(cost), budgetCode=f"BUD-{co['code']}-{i:02d}",
        transferDetails="Marine and property policy extended to cover the exposure."
                        if strategy == "Transfer" else "",
        acceptanceRationale="Residual exposure sits within the company's stated tolerance "
                            "and the remediation cost exceeds the modelled benefit for this "
                            "cycle. Revisit at the next annual review."
        if strategy == "Accept" else "",
        residualLikelihood=r["residualLikelihood"], residualImpact=r["residualImpact"],
        milestones=[target], progress=progress,
        completedOn=target if status == "Completed" else "",
        escalate=status == "Overdue", documents=[], status=status,
    ))

# --------------------------------------------------------------- §5.5 reviews

reviews = []
for i, r in enumerate([x for x in risks if x["status"] == "Approved"][:8], 1):
    co = co_by_id[r["companyId"]]
    reviews.append(dict(
        id=f"rvw-{i:03d}", code=f"{co['code']}-RVW-2026-{i:03d}", riskId=r["id"], **h(r),
        reviewType="Scheduled" if i % 3 else "Triggered",
        period="2026-01-01|2026-06-30",
        frequency=["Monthly", "Quarterly", "Semi-Annual", "Annual"][i % 4],
        environmentChanges="Control coverage improved over the period; demand volatility and "
                           "supplier lead times remain elevated versus the prior cycle.",
        updatedCategory="",
        updatedLikelihood=r["residualLikelihood"], updatedImpact=r["residualImpact"],
        controlEffectiveness="Effective",
        treatmentProgress="Phase 1 actions closed; phase 2 tracking to plan with no "
                          "material slippage reported by the action owners.",
        emergingRiskIds=[], lessonsLearned="Earlier involvement of the control owner "
                                           "shortened the remediation cycle.",
        recommendation="Continue Monitoring" if i % 4 else "Escalate",
        closingRationale="", reviewer="usr-reviewer-abc" if r["companyId"] == "co-abc"
        else "usr-coadmin-retail",
        reviewedOn="2026-05-20", nextReview="2026-11-20",
        status="Approved" if i % 3 else "Submitted",
    ))

# ------------------------------------------------------------------ §5.6 KRIs

kri_specs = [
    ("Unplanned press-line downtime", "dept-ops", ["rsk-abc-ops-001"], "Leading",
     "Percentage", "Monthly", "usr-depthead-ops", 2, 5, 8, "Above threshold = risk", 3.1,
     [("2026-01", 1.8), ("2026-02", 2.4), ("2026-03", 3.9), ("2026-04", 5.6), ("2026-05", 4.2)]),
    ("Single-source critical parts", "dept-ops", ["rsk-abc-ops-002"], "Lagging",
     "Count", "Monthly", "usr-rm-abc", 3, 6, 10, "Above threshold = risk", 5,
     [("2026-01", 8), ("2026-02", 8), ("2026-03", 7), ("2026-04", 6), ("2026-05", 6)]),
    ("Recordable safety incidents", "dept-ops", ["rsk-abc-ops-003"], "Lagging",
     "Count", "Monthly", "usr-depthead-ops", 0, 1, 3, "Above threshold = risk", 1,
     [("2026-01", 0), ("2026-02", 1), ("2026-03", 0), ("2026-04", 2), ("2026-05", 0)]),
    ("Unhedged FX exposure", "dept-fin-mum", ["rsk-abc-fin-004"], "Leading",
     "Percentage", "Monthly", "usr-analyst-fin", 20, 35, 50, "Above threshold = risk", 28,
     [("2026-01", 44), ("2026-02", 38), ("2026-03", 31), ("2026-04", 26), ("2026-05", 18)]),
    ("Critical patches outstanding", "dept-it", ["rsk-abc-it-006", "rsk-abc-it-008"],
     "Leading", "Count", "Weekly", "usr-depthead-it", 5, 15, 30,
     "Above threshold = risk", 12,
     [("2026-01", 34), ("2026-02", 28), ("2026-03", 19), ("2026-04", 16), ("2026-05", 22)]),
    ("ERP availability", "dept-it", ["rsk-abc-it-007"], "Lagging", "Percentage",
     "Monthly", "usr-depthead-it", 99.5, 99.0, 98.0, "Below threshold = risk", 99.8,
     [("2026-01", 99.9), ("2026-02", 99.7), ("2026-03", 99.4), ("2026-04", 98.6),
      ("2026-05", 99.6)]),
    ("Card-data scan exceptions", "dept-retail-ops", ["rsk-ari-rops-009"], "Leading",
     "Count", "Weekly", "usr-depthead-retail", 0, 3, 8, "Above threshold = risk", 2,
     [("2026-01", 11), ("2026-02", 7), ("2026-03", 4), ("2026-04", 2), ("2026-05", 1)]),
    ("Inventory shrinkage rate", "dept-retail-ops", ["rsk-ari-rops-010"], "Lagging",
     "Percentage", "Monthly", "usr-depthead-retail", 1.0, 1.8, 2.5,
     "Above threshold = risk", 1.4,
     [("2026-01", 2.2), ("2026-02", 2.0), ("2026-03", 1.9), ("2026-04", 1.7),
      ("2026-05", 1.6)]),
    ("Cold-chain excursions", "dept-logistics", ["rsk-ari-log-011"], "Leading",
     "Count", "Weekly", "usr-analyst-log", 1, 4, 9, "Above threshold = risk", 3,
     [("2026-01", 6), ("2026-02", 9), ("2026-03", 5), ("2026-04", 4), ("2026-05", 3)]),
    ("Platform error budget consumed", "dept-eng", ["rsk-nwt-eng-015"], "Leading",
     "Percentage", "Weekly", "usr-custom", 40, 70, 90, "Above threshold = risk", 55,
     [("2026-01", 32), ("2026-02", 48), ("2026-03", 61), ("2026-04", 78),
      ("2026-05", 69)]),
]

kris, kri_readings = [], []
rno = 0
for i, (name, dept, rids, cat, unit, freq, owner, green, amber, red, direction,
        baseline, series) in enumerate(kri_specs, 1):
    d = dept_by_id[dept]
    co = co_by_id[d["companyId"]]
    kid = f"kri-{i:03d}"
    kris.append(dict(
        id=kid, code=f"{co['code']}-KRI-2026-{i:03d}", name=name,
        description=f"{name} tracked against the agreed tolerance band and reported to the "
                    "risk committee each cycle.",
        riskIds=rids, kriCategory=cat, unit=unit,
        dataSource="System Integration" if i % 2 else "Manual Entry",
        integrationSource="plant-scada-api" if i % 2 else "",
        frequency=freq,
        groupId=d["groupId"], companyId=d["companyId"], locationId=d["locationId"],
        departmentId=dept, segmentId=d["segmentId"], verticalId=d["verticalId"],
        ownerId=owner, greenThreshold=green, amberThreshold=amber, redThreshold=red,
        direction=direction, baseline=baseline, status="Active",
    ))
    for period, value in series:
        rno += 1
        below = direction.startswith("Below")
        breach = (value <= red) if below else (value >= red)
        warn = (value <= amber) if below else (value >= amber)
        non_green = breach or warn
        kri_readings.append(dict(
            id=f"kread-{rno:04d}", kriId=kid,
            groupId=d["groupId"], companyId=d["companyId"], locationId=d["locationId"],
            departmentId=dept, segmentId=d["segmentId"], verticalId=d["verticalId"],
            period=period, actual=value,
            commentary="Reading outside the agreed band; owner notified and remediation "
                       "tracked." if non_green else "",
            rootCause="Driven by a cluster of exceptions concentrated in the period."
            if non_green else "",
            actionTaken="Containment applied and preventive action scheduled."
            if non_green else "",
            evidence=[], enteredBy=owner, enteredOn=f"{period}-28",
            approvedById=owner if i % 2 else "",
        ))

# -------------------------------------------------------------- §5.7 maturity

maturity = [
    dict(id="erm-001", code="CHL-ERM-2026-001",
         name="Annual ERM Maturity Review 2026 — ABC Manufacturing",
         assessmentScope="Company", groupId="grp-conglomerate", companyId="co-abc",
         locationId="", departmentId="", segmentId="", verticalId="",
         framework="RIMS RMM", period="2026-01-01|2026-03-31",
         leadAssessorId="usr-rm-abc",
         participatingDepartmentIds=["dept-ops", "dept-fin-mum", "dept-it"],
         dimCulture=3, dimGovernance=4, dimProcess=3, dimInfrastructure=2,
         dimReporting=3, dimIntegration=3, priorScore=2.5,
         gapAnalysis="Infrastructure is the binding constraint: risk data is still "
                     "assembled manually each cycle. Culture and process are consistent "
                     "at plant level but thin in support functions.",
         targetLevel=4,
         roadmap=[
             dict(initiative="Consolidate risk data into the platform",
                  ownerId="usr-rm-abc", targetDate="2026-09-30", priority="High"),
             dict(initiative="Extend risk training to support functions",
                  ownerId="usr-coadmin-abc", targetDate="2026-11-30", priority="Medium"),
         ],
         evidence=[], status="Approved"),
    dict(id="erm-002", code="ARI-ERM-2026-002",
         name="Annual ERM Maturity Review 2026 — ABC Retail",
         assessmentScope="Company", groupId="grp-conglomerate", companyId="co-retail",
         locationId="", departmentId="", segmentId="", verticalId="",
         framework="RIMS RMM", period="2026-01-01|2026-03-31",
         leadAssessorId="usr-coadmin-retail",
         participatingDepartmentIds=["dept-retail-ops", "dept-logistics", "dept-hr"],
         dimCulture=2, dimGovernance=3, dimProcess=2, dimInfrastructure=2,
         dimReporting=2, dimIntegration=2, priorScore=1.8,
         gapAnalysis="Risk ownership is unclear below store-operations level and reporting "
                     "is event-driven rather than periodic.",
         targetLevel=3,
         roadmap=[
             dict(initiative="Appoint departmental risk owners",
                  ownerId="usr-coadmin-retail", targetDate="2026-08-31", priority="Critical"),
         ],
         evidence=[], status="Submitted"),
    dict(id="erm-003", code="NWT-ERM-2026-003",
         name="Platform ERM Maturity Baseline 2026",
         assessmentScope="Company", groupId="grp-northwind", companyId="co-nwt",
         locationId="", departmentId="", segmentId="", verticalId="",
         framework="ISO 31000-based", period="2026-02-01|2026-04-30",
         leadAssessorId="usr-grp-admin-nw",
         participatingDepartmentIds=["dept-eng", "dept-fin-sg"],
         dimCulture=4, dimGovernance=3, dimProcess=4, dimInfrastructure=4,
         dimReporting=3, dimIntegration=4, priorScore=0,
         gapAnalysis="Engineering practice is mature; governance and reporting cadence lag "
                     "behind and depend on individual initiative.",
         targetLevel=5,
         roadmap=[
             dict(initiative="Formalise the risk committee cadence",
                  ownerId="usr-grp-admin-nw", targetDate="2026-10-15", priority="High"),
         ],
         evidence=[], status="In Progress"),
]

# ----------------------------------------------------- §6.2 default workflows

wf_specs = [
    ("Risk Identification", "Sequential", "Risk Score >= 1",
     [("Risk Analyst submission", "Role", 2), ("Risk Manager review", "Role", 3),
      ("Department Head approval", "Department Head", 3)], 3, "usr-lochead-mumbai"),
    ("Risk Assessment", "Conditional", "Risk Score >= 20 escalates to CRO",
     [("Risk Manager scoring", "Role", 3), ("Risk Reviewer check", "Role", 3),
      ("Risk Approver sign-off", "Risk Approver" if False else "Role", 2)], 2, "usr-cro"),
    ("Control Assessment", "Sequential", "Assessment status = Submitted",
     [("Control Owner testing", "Specific User", 5), ("Risk Manager review", "Role", 3),
      ("Risk Approver sign-off", "Role", 2)], 4, "usr-lochead-mumbai"),
    ("Risk Treatment", "Conditional", "Estimated cost > 1000000",
     [("Risk Manager plan", "Role", 3), ("Department Head approval", "Department Head", 3),
      ("CRO approval", "CRO", 5)], 3, "usr-lochead-mumbai"),
    ("Risk Review", "Sequential", "Review status = Submitted",
     [("Reviewer submission", "Role", 3), ("Risk Approver decision", "Role", 2),
      ("Company Admin close-out", "Role", 2)], 3, "usr-rm-abc"),
    ("KRI Data Entry", "Sequential", "KRI status != Green",
     [("KRI Owner entry", "Specific User", 1), ("Risk Manager review", "Role", 2)],
     1, "usr-cro"),
    ("ERM Maturity Assessment", "Sequential", "Assessment status = Submitted",
     [("Lead Assessor submission", "Specific User", 5),
      ("Company Admin review", "Role", 5), ("CRO approval", "CRO", 5)], 7, "usr-grp-admin"),
]

workflows = []
for i, (module, wtype, trigger, stages, escalate, escalation_approver) in enumerate(wf_specs, 1):
    workflows.append(dict(
        id=f"wf-{i:03d}", name=f"{module} — standard chain",
        module=module, appliesTo=["Group", "Company", "Location", "Department"],
        triggerCondition=trigger, workflowType=wtype,
        groupId="grp-conglomerate", companyId="",
        stages=[dict(name=n, approverType=t,
                     approverId="usr-rm-abc" if t == "Specific User" else "",
                     deadlineDays=d) for n, t, d in stages],
        onRejection="Return to Submitter", escalateAfter=escalate,
        escalationApproverId=escalation_approver, autoApprove=False,
        notifyOnSubmit=True, notifyOnDecision=True, reminder="Daily",
        delegationAllowed=module in ("Risk Treatment", "Risk Review"),
        delegateId="", commentsOnReject=True, active=True,
    ))

# ------------------------------------------- §6 live approvals (demo inbox)

approval_specs = [
    ("risks", "rsk-abc-it-008", "Risk Identification", "Department Head approval",
     "usr-depthead-it", "2026-06-02", "Pending"),
    ("riskAssessments", "ra-013", "Risk Assessment", "Risk Approver sign-off",
     "usr-approver-abc", "2026-05-28", "Overdue"),
    ("controlAssessments", "ca-004", "Control Assessment", "Risk Manager review",
     "usr-rm-abc", "2026-06-04", "Pending"),
    ("treatments", "trt-008", "Risk Treatment", "CRO approval",
     "usr-cro", "2026-05-20", "Overdue"),
    ("riskReviews", "rvw-002", "Risk Review", "Risk Approver decision",
     "usr-approver-abc", "2026-06-05", "Pending"),
    ("kriReadings", "kread-0025", "KRI Data Entry", "Risk Manager review",
     "usr-rm-abc", "2026-06-06", "Pending"),
    ("maturityAssessments", "erm-002", "ERM Maturity Assessment", "Company Admin review",
     "usr-coadmin-retail", "2026-06-03", "Pending"),
    ("risks", "rsk-abc-ops-003", "Risk Identification", "Risk Manager review",
     "usr-rm-abc", "2026-06-01", "Pending"),
]

approvals = []
for i, (coll, rid, module, stage, approver, due, status) in enumerate(approval_specs, 1):
    approvals.append(dict(
        id=f"apr-{i:03d}", collection=coll, recordId=rid, module=module,
        stage=stage, stageIndex=1, approverId=approver,
        submittedBy="usr-analyst-ops", submittedOn="2026-05-26",
        dueOn=due, status=status, comment="",
        groupId="grp-conglomerate",
        companyId="co-retail" if rid in ("erm-002", "rvw-002") else "co-abc",
    ))

# ------------------------------------------------- §8.2 alert trigger matrix

alert_specs = [
    ("New Risk Submitted", "Risk Owner, Risk Manager", "Normal", "Immediate"),
    ("Risk Assessment Due", "Risk Analyst, Risk Manager", "Normal", "3 days before due"),
    ("Risk Approval Pending", "Approver(s) in workflow", "High", "Immediate"),
    ("Risk Approved", "Submitter, Risk Manager", "Normal", "Immediate"),
    ("Risk Rejected", "Submitter, Risk Manager", "High", "Immediate + reason"),
    ("Approval Overdue (SLA breach)", "Approver + escalation contact", "High",
     "Immediate + daily"),
    ("KRI — Amber Threshold Breach", "KRI Owner, Risk Manager", "High", "Immediate"),
    ("KRI — Red Threshold Breach", "KRI Owner, Risk Manager, CRO", "Critical",
     "Immediate + SMS option"),
    ("KRI Entry Overdue", "KRI Owner, Risk Manager", "High", "On due date + daily"),
    ("Treatment Action Due (7 days)", "Action Owner, Risk Manager", "Normal", "7 days before"),
    ("Treatment Action Overdue", "Action Owner, Dept Head, Risk Manager", "High",
     "Daily until resolved"),
    ("Control Assessment Overdue", "Control Owner, Risk Manager", "High",
     "On due date + daily"),
    ("Risk Review Overdue", "Risk Owner, Risk Manager", "High", "On due date"),
    ("ERM Maturity Due", "Lead Assessor, Company Admin", "Normal", "30 / 14 / 7 days before"),
    ("New User Created", "New user", "Normal", "Immediate (welcome email)"),
    ("Password Reset", "User", "Critical", "Immediate"),
    ("Scheduled Email Dashboard", "Designated executives / managers", "Normal",
     "Per schedule"),
    ("Audit Log Alert (unusual activity)", "System Admin, Group Admin", "High", "Immediate"),
]

alert_triggers = [
    dict(id=f"alert-{i:03d}", event=e, recipients=r, priority=p, delivery=d, enabled=True)
    for i, (e, r, p, d) in enumerate(alert_specs, 1)
]

# ----------------------------------------------- in-app notification centre

notifications = [
    dict(id="ntf-001", at="2026-06-06 09:12", priority="Critical",
         title="KRI breach — Platform error budget consumed",
         body="The 2026-04 reading of 78% breached the amber threshold of 70%; "
              "escalation raised for review by the CRO.",
         event="KRI — Red Threshold Breach", userId="usr-cro", read=False,
         view="kriReadings"),
    dict(id="ntf-002", at="2026-06-05 17:40", priority="High",
         title="Approval overdue — PCI remediation and re-certification",
         body="Treatment plan ARI-TRT-2026-008 passed its SLA on 2026-05-20 and has "
              "escalated to the CRO.",
         event="Approval Overdue (SLA breach)", userId="usr-cro", read=False,
         view="approvals"),
    dict(id="ntf-003", at="2026-06-05 11:05", priority="High",
         title="Risk approval pending — Unpatched legacy middleware",
         body="ABC-IT-2026-008 is waiting on Department Head approval.",
         event="Risk Approval Pending", userId="usr-depthead-it", read=False,
         view="approvals"),
    dict(id="ntf-004", at="2026-06-04 08:30", priority="High",
         title="KRI amber — Cold-chain excursions",
         body="Four excursions recorded for 2026-04 against an amber threshold of 4.",
         event="KRI — Amber Threshold Breach", userId="usr-analyst-log", read=True,
         view="kriReadings"),
    dict(id="ntf-005", at="2026-06-03 16:22", priority="Normal",
         title="Risk approved — Cold-chain failure spoiling grocery stock",
         body="ARI-LOG-2026-011 was approved and is now tracked in the register.",
         event="Risk Approved", userId="usr-analyst-log", read=True, view="risks"),
    dict(id="ntf-006", at="2026-06-02 14:00", priority="Normal",
         title="Control assessment overdue — Forward-cover treasury policy",
         body="Assessment ca-004 is awaiting Risk Manager review.",
         event="Control Assessment Overdue", userId="usr-rm-abc", read=False,
         view="controlAssessments"),
]

# ------------------------------------------------- §8.3 email dashboards

email_reports = [
    dict(id="mail-001", name="Group risk committee weekly",
         recipientIds=["usr-cro", "usr-grp-admin", "usr-auditor"],
         externalRecipients=["board.secretary@conglomerate.co.in"],
         groupId="grp-conglomerate", companyId="", locationId="", departmentId="",
         schedule="Weekly", scheduleAt="Monday 07:30",
         sections=["Risk Summary KPIs", "Heat Map Image", "Top 10 Risks", "Overdue Items"],
         period="Current Week",
         subjectTemplate="{{Company}} risk summary — week of {{Date}}",
         intro="Weekly consolidated risk position for the group risk committee.",
         attachPdf=True, branding="Applied from group configuration", status="Active"),
    dict(id="mail-002", name="ABC Manufacturing monthly ERM pack",
         recipientIds=["usr-coadmin-abc", "usr-rm-abc", "usr-lochead-mumbai"],
         externalRecipients=[],
         groupId="grp-conglomerate", companyId="co-abc", locationId="", departmentId="",
         schedule="Monthly", scheduleAt="1st 08:00",
         sections=["Risk Summary KPIs", "KRI Status", "Treatment Progress",
                   "Maturity Score"],
         period="Current Month",
         subjectTemplate="{{Company}} ERM pack — {{Period}}",
         intro="", attachPdf=True, branding="Applied from company configuration",
         status="Active"),
    dict(id="mail-003", name="Retail KRI daily digest",
         recipientIds=["usr-coadmin-retail", "usr-depthead-retail"],
         externalRecipients=[],
         groupId="grp-conglomerate", companyId="co-retail", locationId="", departmentId="",
         schedule="Daily", scheduleAt="06:45",
         sections=["KRI Status", "Overdue Items"], period="Current Week",
         subjectTemplate="Retail KRI status — {{Date}}",
         intro="", attachPdf=False, branding="Applied from company configuration",
         status="Paused"),
]

# -------------------------------------------------------------- audit log

audit = [
    dict(id="aud-001", at="2026-06-06 09:12", actor="System",
         action="KRI_APPROVE", entity="KRI: Platform error budget consumed",
         detail="Red threshold breach escalated to CRO"),
    dict(id="aud-002", at="2026-06-05 17:41", actor="System",
         action="WORKFLOW_APPROVE", entity="Treatment: PCI remediation and re-certification",
         detail="SLA breached — escalated to CRO"),
    dict(id="aud-003", at="2026-06-05 11:04", actor="Arjun Menon",
         action="RISKID_CREATE", entity="Risk: ABC-IT-2026-008",
         detail="Submitted for Department Head approval"),
    dict(id="aud-004", at="2026-06-04 15:20", actor="Ananya Iyer",
         action="ACCESS_EDIT", entity="User: Jonas Richter",
         detail="Granted RISKID_VIEW and KRI_VIEW directly"),
    dict(id="aud-005", at="2026-06-03 16:22", actor="Lakshmi Venkat",
         action="RISKID_APPROVE", entity="Risk: ARI-LOG-2026-011",
         detail="Approved after review"),
    dict(id="aud-006", at="2026-06-02 10:11", actor="Rohan Mehta",
         action="HIER_CREATE", entity="Location: Bengaluru Distribution Centre",
         detail="Created under ABC Retail India Ltd."),
    dict(id="aud-007", at="2026-06-01 09:02", actor="Ananya Iyer",
         action="SYSCFG_EDIT", entity="System configuration",
         detail="Session timeout set to 30 minutes"),
    dict(id="aud-008", at="2026-05-29 13:45", actor="Siddharth Bose",
         action="RISKASSESS_EDIT", entity="Assessment: ra-004",
         detail="Residual scores updated after hedge execution"),
]

# ---------------------------------------------------------------- erm config

erm_config = dict(
    appetiteThreshold=9,
    # §5.1.1 Status — the vocabulary a risk moves through.
    statuses=["Draft", "Submitted", "Under Review", "Approved", "Closed"],
    # §5.5 Review Frequency, expressed as the default cadence in days.
    reviewCadenceDays=90,
    likelihoodScale=[dict(value=i, label=l.split("— ")[1]) for i, l in enumerate(LIK[1:], 1)],
    impactScale=[dict(value=i, label=l.split("— ")[1]) for i, l in enumerate(IMP[1:], 1)],
    sessionTimeoutMinutes=30,
    failedLoginLockout=5,
    dataRetentionYears=7,
    twoFactorForApprovers=True,
    defaultFramework="ISO 31000",
)

# ------------------------------------------------- §9 Category Management
# Dynamic form categories: each GRC module owns categories, each category owns
# ordered fields. Super Admin manages these so a module's data-entry forms can
# be configured without code. Seeded from the ERM module field catalogue.

field_modules = [
    dict(id="mod-erm", moduleId=1, name="Enterprise Risk Management System (ERM)", code="ERM", active=True),
    dict(id="mod-ifc", moduleId=2, name="Internal Financial Control System (IFC)", code="IFC", active=True),
    dict(id="mod-cms", moduleId=3, name="Compliance Management System (CMS)", code="CMS", active=True),
    dict(id="mod-ccs", moduleId=4, name="Cybersecurity Compliance System (CCS)", code="CCS", active=True),
    dict(id="mod-mas", moduleId=5, name="Maturity Assessment System (MAS)", code="MAS", active=True),
]


def _field(fid, name, ftype, order, required=True, system_id=0):
    return dict(
        id=f"fld-{fid}",
        fieldName=name,
        fieldType=ftype,
        required=required,
        fieldOrder=order,
        systemFieldId=system_id,
    )


def _category(cid, name, table, fields):
    return dict(
        id=f"cat-{cid}",
        categoryId=cid,
        moduleId="mod-erm",
        categoryName=name,
        mappedWithTable=table,
        fieldCount=len(fields),
        status="Active",
        fields=sorted(fields, key=lambda f: f["fieldOrder"]),
    )


field_categories = [
    _category(3915, "Risk Identification", "risk", [
        _field(97047, "None", "None", 0, system_id=3052),
        _field(97048, "Risk Title", "Input Field", 1, system_id=2847),
        _field(97049, "Sub Risk", "Input Field", 2, system_id=2863),
        _field(97050, "Risk Source", "Input Field", 3, system_id=2848),
        _field(97051, "Risk Categories", "Dropdown", 4, system_id=2849),
        _field(97052, "Risk Sub Categories", "Input Field", 5, system_id=2850),
        _field(97053, "Risk Factor", "Input Field", 6, system_id=2851),
        _field(97054, "Department", "Dropdown", 7, system_id=2852),
        _field(97055, "Business Segment", "Dropdown", 8, system_id=2854),
        _field(97056, "Business Vertical", "Dropdown", 9, system_id=2853),
        _field(97057, "Location", "Dropdown", 10, system_id=2862),
        _field(97058, "Risk Owner", "Dropdown", 11, system_id=2855),
        _field(97059, "Risk Champion", "Dropdown", 12, system_id=2856),
        _field(97060, "Risk Register Types", "Dropdown", 13, system_id=2860),
        _field(97061, "Risk Creation Date", "Date Picker", 14, system_id=2857),
    ]),
    _category(4843, "Risk Assessment", "riskAssessment", [
        _field(97838, "Id", "None", 0, system_id=2951),
        _field(97839, "Risk Title", "Dropdown", 1, system_id=2952),
        _field(97840, "Sub Risk", "Dropdown", 2, system_id=2953),
        _field(97841, "Likelihood", "Dropdown", 4, system_id=2955),
        _field(97842, "Likelihood Probability", "Dropdown", 5, system_id=2956),
        _field(97843, "Velocity", "Dropdown", 6, system_id=2964),
        _field(97844, "Financial Impact", "Dropdown", 7, system_id=2957),
        _field(97845, "Operational Impact", "Dropdown", 8, system_id=2958),
        _field(97846, "Customer Impact", "Dropdown", 9, required=False, system_id=2959),
        _field(97847, "Reputational Impact", "Dropdown", 10, system_id=2960),
        _field(97848, "Legal & Compliance Impact", "Dropdown", 11, system_id=2961),
        _field(97849, "Gross Impact Score", "Number", 12, system_id=2962),
        _field(97850, "Inherent Risk Rating Score", "Number", 13, system_id=3057),
        _field(97852, "Inherent Risk Rating", "Dropdown", 14, system_id=3058),
        _field(97858, "Risk Priority", "Dropdown", 19, system_id=2967),
        _field(97859, "Risk Treatment Strategy", "Dropdown", 22, required=False, system_id=2968),
        _field(97861, "Risk Assessment By", "Dropdown", 24, system_id=2970),
        _field(97862, "Risk Reporting", "Dropdown", 25, system_id=2971),
    ]),
    _category(3784, "Risk Response & Treatment", "riskTreatment", [
        _field(98304, "Id", "None", 0, system_id=2993),
        _field(98287, "Risk Title", "Dropdown", 1, system_id=2994),
        _field(98288, "Sub Risk", "Dropdown", 2, system_id=2995),
        _field(98289, "Control Presence", "Dropdown", 3, system_id=2996),
        _field(98290, "Existing/New Control", "Text Area", 4, system_id=2997),
        _field(98291, "Control Gaps Identified", "Text Area", 5, system_id=2998),
        _field(98292, "Recommended Control", "Text Area", 6, system_id=2999),
        _field(98293, "Management Action / Plan", "Text Area", 7, system_id=3000),
        _field(98294, "Contingency Plans", "Text Area", 8, system_id=3001),
        _field(98295, "Control Effectiveness %", "Dropdown", 9, system_id=3002),
        _field(98296, "Control Effectiveness Weightage", "Number", 10, system_id=3003),
        _field(98297, "Control Evaluation Status", "Dropdown", 11, system_id=3004),
        _field(98298, "Risk Treatment Status", "Dropdown", 12, system_id=3005),
        _field(98299, "Evidence Required", "Dropdown", 13, system_id=3006),
        _field(98300, "Supporting Evidence", "Text Area", 14, system_id=3007),
        _field(98301, "Control Evaluation By", "Dropdown", 15, system_id=3008),
        _field(98302, "Risk Reporting", "Dropdown", 16, system_id=3009),
        _field(98303, "Supporting Evidence Upload", "File Upload", 17, system_id=25330),
    ]),
    _category(3731, "Control Identification & Assessment", "riskcontrol", [
        _field(98286, "Id", "None", 0, system_id=2973),
        _field(98269, "Risk Title", "Dropdown", 2, system_id=2975),
        _field(98270, "Sub Risk", "Dropdown", 3, system_id=2976),
        _field(98271, "Control Source", "Dropdown", 4, system_id=2977),
        _field(98272, "Control Title", "Input Field", 5, system_id=2978),
        _field(98273, "Control Sub Title", "Input Field", 6, system_id=2979),
        _field(98274, "Control Type", "Dropdown", 7, system_id=2980),
        _field(98275, "Control Mechanism", "Dropdown", 8, system_id=2981),
        _field(98276, "Access Controls", "Dropdown", 9, system_id=2982),
        _field(98277, "Process Controls", "Dropdown", 10, system_id=2983),
        _field(98278, "Physical Controls", "Dropdown", 11, system_id=2984),
        _field(98279, "Technical Control", "Dropdown", 12, system_id=2985),
        _field(98280, "Control Assessment Frequency", "Dropdown", 13, system_id=2986),
        _field(98281, "Primary Responsible", "Dropdown", 14, system_id=2987),
        _field(98282, "Approver", "Dropdown", 15, system_id=2988),
        _field(98283, "Actual Date", "Date Picker", 16, system_id=2989),
        _field(98284, "Last Control Assessment Date", "Date Picker", 17, system_id=2990),
        _field(98285, "Next Control Assessment Date", "Date Picker", 18, system_id=2991),
    ]),
    _category(20565, "Risk Review & Evaluation", "riskReview", [
        _field(98268, "Id", "None", 0, system_id=3012),
        _field(98240, "Risk Title", "Dropdown", 1, system_id=3013),
        _field(98241, "Sub Risk", "Dropdown", 2, system_id=3014),
        _field(98242, "Revised Likelihood", "Dropdown", 3, system_id=3015),
        _field(98243, "Likelihood Probability", "Number", 4, system_id=3016),
        _field(98244, "Revised Velocity", "Dropdown", 5, system_id=3060),
        _field(98245, "Revised Financial Impact", "Dropdown", 6, system_id=3017),
        _field(98246, "Revised Operational Impact", "Dropdown", 7, system_id=3018),
        _field(98247, "Revised Customer Impact", "Dropdown", 8, system_id=3019),
        _field(98248, "Revised Reputational Impact", "Dropdown", 9, system_id=3020),
        _field(98249, "Revised Legal & Compliance Impact", "Dropdown", 10, system_id=3021),
        _field(98250, "Revised Impact Score", "Number", 11, system_id=3022),
        _field(98251, "Residual Risk Score Range", "Number", 12, system_id=3023),
        _field(98252, "Residual Risk Rating", "Input Field", 13, system_id=3024),
        _field(98253, "Risk Treatment Status", "Dropdown", 14, system_id=3025),
        _field(98260, "Risk Tolerance Status", "Dropdown", 21, system_id=17349),
        _field(98261, "Risk Appetite Status", "Dropdown", 22, system_id=17351),
        _field(98262, "Risk Acceptance Level", "Dropdown", 23, system_id=19351),
        _field(98263, "Risk Evaluation Frequency", "Dropdown", 24, system_id=3030),
        _field(98267, "Next Evaluation Date", "Date Picker", 29, system_id=3032),
    ]),
    _category(9372, "Risk & KRI (Key Risk Indicators)", "kriKpiReview", [
        _field(98339, "Id", "None", 0, system_id=2895),
        _field(98305, "Business Objectives", "Text Area", 1, system_id=2896),
        _field(98306, "Risk Title", "Dropdown", 2, system_id=2899),
        _field(98307, "Risk Sub Title", "Dropdown", 3, system_id=2900),
        _field(98308, "Key Risk Indicator (KRI)", "Dropdown", 4, system_id=2903),
        _field(98309, "Types of Key Risk Indicator", "Dropdown", 5, system_id=2904),
        _field(98310, "Risk Owner", "Dropdown", 6, system_id=2898),
        _field(98311, "Department / Function", "Dropdown", 7, system_id=2897),
        _field(98312, "Risk Appetite Level", "Dropdown", 8, system_id=2913),
        _field(98313, "Risk Appetite Status", "Dropdown", 9, system_id=2914),
        _field(98317, "Risk Tolerance Range (Min)", "Number", 13, system_id=2908),
        _field(98318, "Risk Tolerance Range (Max)", "Number", 14, system_id=2909),
        _field(98319, "Targets", "Input Field", 15, system_id=2901),
        _field(98320, "Q1", "Number", 16, system_id=2936),
        _field(98321, "Q2", "Number", 17, system_id=2937),
        _field(98322, "Q3", "Number", 18, system_id=2938),
        _field(98323, "Q4", "Number", 19, system_id=2939),
        _field(98336, "KRI Evaluation Frequency", "Dropdown", 32, system_id=2943),
        _field(98337, "KRI Evaluation By", "Dropdown", 33, system_id=2942),
    ]),
    _category(55347, "KRA & KPI Review & Evaluation", "kpaKpiReview", [
        _field(98370, "Id", "None", 0, system_id=3061),
        _field(98340, "Business Objectives", "Text Area", 1, system_id=3062),
        _field(98341, "Key Responsibility Areas", "Text Area", 2, system_id=3065),
        _field(98342, "Key Performance Indicator", "Dropdown", 3, system_id=3067),
        _field(98343, "Types of KPI", "Dropdown", 4, system_id=3066),
        _field(98344, "Department", "Dropdown", 5, system_id=3063),
        _field(98345, "Functional owner", "Dropdown", 6, system_id=3064),
        _field(98348, "Unit of Measurement", "Dropdown", 9, system_id=3073),
        _field(98349, "Target Value", "Number", 10, system_id=3068),
        _field(98350, "Q1", "Number", 11, system_id=17352),
        _field(98351, "Q2", "Number", 12, system_id=17353),
        _field(98352, "Q3", "Number", 13, system_id=17354),
        _field(98353, "Q4", "Number", 14, system_id=17355),
        _field(98367, "KRA Rating", "Dropdown", 27, system_id=3076),
        _field(98368, "KRA Evaluation Frequency", "Dropdown", 28, system_id=3077),
        _field(98369, "Evaluation By", "Dropdown", 29, system_id=3078),
    ]),
    _category(55482, "Risk Escalation", "escalation", [
        _field(98381, "Id", "None", 0, system_id=2879),
        _field(98371, "Priority", "Dropdown", 1, system_id=2880),
        _field(98372, "Description", "Text Area", 2, system_id=2887),
        _field(98373, "Escalation Required", "Dropdown", 3, system_id=2881),
        _field(98374, "Assigned to Primary Responsible", "Dropdown", 5, system_id=2889),
        _field(98375, "Reporting Manager", "Dropdown", 6, system_id=2890),
        _field(98376, "Suggested Action", "Text Area", 7, system_id=2891),
        _field(98377, "Escalation Resolution Period", "Dropdown", 8, system_id=2885),
        _field(98378, "Alert/ Reminder", "Dropdown", 9, system_id=2892),
        _field(98379, "Status", "Dropdown", 10, system_id=2886),
        _field(98380, "Remarks", "Text Area", 11, system_id=2893),
    ]),
    _category(4638, "ERM Maturity Assessment & Evaluation", "ermMaturity", [
        _field(4639, "ERM Maturity Assessment Areas", "Dropdown", 1, system_id=2866),
        _field(4640, "Name of Assessment Area", "Dropdown", 2, system_id=2867),
        _field(4641, "Key Assessment Parameters", "Input Field", 3, system_id=2868),
        _field(4642, "Weightage Score", "Dropdown", 4, system_id=2870),
        _field(4643, "Marks Achieved", "Dropdown", 5, system_id=2871),
        _field(4644, "Overall Maturity Level", "Dropdown", 6, system_id=2872),
        _field(4645, "Due Date", "Date Picker", 7, system_id=2874),
        _field(4646, "Actual Date", "Date Picker", 8, system_id=2875),
        _field(4647, "Last Assessment & Evaluation Date", "Date Picker", 9, system_id=2876),
        _field(4648, "Next Assessment & Evaluation", "Date Picker", 10, system_id=2877),
    ]),
]

# ---------------------------- §9 Dynamic category records (Data entry seed)
# Dummy records for every Data-Entry category, so the lists and the dashboard
# "Dynamic category records" panel show data from the start. Keyed by the
# per-category collection id (catrec-<categoryId>) and the dynamic field keys
# (f_<slugified field name>) produced by lib/dynamicModule.js. Each record
# carries full §3.1 placement so it is scope-visible like any ERM record.

_dyn_placements = [
    dict(groupId="grp-conglomerate", companyId="co-abc", locationId="loc-mumbai", departmentId="dept-ops", owner="usr-rm-abc"),
    dict(groupId="grp-conglomerate", companyId="co-abc", locationId="loc-mumbai", departmentId="dept-fin-mum", owner="usr-approver-abc"),
    dict(groupId="grp-conglomerate", companyId="co-abc", locationId="loc-pune", departmentId="dept-it", owner="usr-reviewer-abc"),
    dict(groupId="grp-conglomerate", companyId="co-retail", locationId="", departmentId="", owner="usr-coadmin-abc"),
]

# A few risk titles, each with MULTIPLE sub-risks, reused across categories.
_dyn_risks = [
    ("Supply chain disruption", ["Single-source dependency", "Logistics delay", "Vendor insolvency"]),
    ("Cybersecurity breach", ["Phishing intrusion", "Ransomware", "Data exfiltration"]),
    ("Regulatory non-compliance", ["Late filing", "Policy gap", "Audit finding"]),
    ("Talent attrition", ["Key-person loss", "Skills shortage"]),
    ("Market volatility", ["FX exposure", "Demand shock", "Price pressure"]),
]

_cat_v = ["Very Slow", "Slow", "Medium", "Fast", "Very Fast"]
_lik = ["Rare", "Unlikely", "Less Likely", "Likely", "Almost Certain"]
_imp = ["Insignificant", "Minor", "Moderate", "Major", "Catastrophic"]
_rating = ["Very Low", "Low", "Medium", "High", "Critical"]
_cats = ["Financial", "Operational", "Strategic", "Compliance", "Reputational", "Reporting"]
_src = ["Internal", "External", "Regulatory", "Market", "Technology"]


def _dyn_id(coll, i):
    return f"{coll}-{i:03d}"


def _emit_catrecords():
    out = {}
    seq = {}

    def add(coll, fields, pl):
        n = seq.get(coll, 0) + 1
        seq[coll] = n
        rec = dict(
            id=_dyn_id(coll, n),
            groupId=pl["groupId"], companyId=pl["companyId"],
            locationId=pl["locationId"], departmentId=pl["departmentId"],
            segmentId="", verticalId="",
        )
        rec.update(fields)
        out.setdefault(coll, []).append(rec)

    # one record per (risk, sub-risk) pairing, cycling placements/scales.
    # `sub` is a single sub-risk for naming; `sub_multi` carries 2-3 sub-risks
    # since Sub Risk is a multi-select field (a risk can have several).
    k = 0
    for ri, (title, subs) in enumerate(_dyn_risks):
        for si, sub in enumerate(subs):
            pl = _dyn_placements[k % len(_dyn_placements)]
            lik = _lik[(k + 1) % 5]
            imp = _imp[(k + 2) % 5]
            rate = _rating[(k) % 5]
            # 2-3 sub-risks per record, starting at this one and wrapping.
            sub_multi = [subs[(si + o) % len(subs)] for o in range(min(len(subs), 2 + (k % 2)))]
            k += 1

            # Risk Identification (catrec-3915)
            add("catrec-3915", {
                "f_risk_title": title, "f_sub_risk": sub_multi,
                "f_risk_source": _src[k % len(_src)],
                "f_risk_categories": _cats[k % len(_cats)],
                "f_risk_sub_categories": sub,
                "f_department": pl["departmentId"], "f_location": pl["locationId"],
                "f_risk_owner": pl["owner"], "f_risk_champion": pl["owner"],
                "f_risk_register_types": ["Entity Level Risk", "Functional Level Risk", "Location Level Risk"][k % 3],
                "f_risk_creation_date": f"2026-{(k % 6) + 1:02d}-12",
            }, pl)

            # Risk Assessment (catrec-4843)
            add("catrec-4843", {
                "f_risk_title": title, "f_sub_risk": sub_multi,
                "f_likelihood": lik, "f_velocity": _cat_v[k % 5],
                "f_financial_impact": imp, "f_operational_impact": _imp[(k + 1) % 5],
                "f_customer_impact": _imp[(k + 3) % 5], "f_reputational_impact": imp,
                "f_legal_compliance_impact": _imp[(k + 2) % 5],
                "f_inherent_risk_rating": rate, "f_risk_priority": rate,
                "f_risk_treatment_strategy": ["Accept", "Avoid", "Mitigate", "Transfer"][k % 4],
                "f_risk_assessment_by": pl["owner"],
            }, pl)

            # Risk Response & Treatment (catrec-3784)
            add("catrec-3784", {
                "f_risk_title": title, "f_sub_risk": sub_multi,
                "f_control_presence": ["Existing Control", "New Control"][k % 2],
                "f_existing_new_control": f"Control for {sub}",
                "f_control_effectiveness": ["90-100%", "70-90%", "50-70%", "0-50%"][k % 4],
                "f_risk_treatment_status": ["Open", "On Going", "Closed", "Partially Closed"][k % 4],
            }, pl)

            # Control Identification & Assessment (catrec-3731)
            add("catrec-3731", {
                "f_risk_title": title, "f_sub_risk": sub_multi,
                "f_control_source": _src[k % len(_src)],
                "f_control_title": f"{title} control",
                "f_control_type": ["Preventive Control", "Detective Control", "Corrective Control"][k % 3],
                "f_primary_responsible": pl["owner"],
            }, pl)

            # Risk Review & Evaluation (catrec-20565)
            add("catrec-20565", {
                "f_risk_title": title, "f_sub_risk": sub_multi,
                "f_revised_likelihood": _lik[(k + 2) % 5], "f_revised_velocity": _cat_v[(k + 1) % 5],
                "f_residual_risk_rating": _rating[(k + 1) % 5],
                "f_risk_treatment_status": ["Open", "On Going", "Closed"][k % 3],
            }, pl)

            # Risk & KRI (catrec-9372)
            add("catrec-9372", {
                "f_business_objectives": f"Sustain operations against {title.lower()}",
                "f_risk_title": title, "f_risk_sub_title": sub_multi,
                "f_key_risk_indicator_kri": ["System Downtime", "Customer Complaints", "Regulatory Fines", "Employee Turnover"][k % 4],
                "f_types_of_key_risk_indicator": ["Operational KRI", "Financial KRI", "Compliance KRI"][k % 3],
                "f_risk_owner": pl["owner"], "f_department_function": pl["departmentId"],
            }, pl)

    # Category-level (not per sub-risk) records.
    for i, pl in enumerate(_dyn_placements):
        add("catrec-55347", {
            "f_business_objectives": "Improve operational efficiency",
            "f_key_responsibility_areas": "Operational excellence",
            "f_key_performance_indicator": ["Revenue Growth", "Cost Reduction", "Process Efficiency", "Compliance Rate"][i % 4],
            "f_types_of_kpi": ["Leading KPI", "Lagging KPI", "Operational KPI"][i % 3],
            "f_department": pl["departmentId"],
            "f_kra_rating": ["Exceed Expectation", "Meet Expectation", "Needs Improvement", "Unsatisfactory"][i % 4],
        }, pl)
        add("catrec-55482", {
            "f_priority": _rating[(i + 1) % 5],
            "f_description": "Escalation raised for review",
            "f_escalation_required": ["Yes", "No"][i % 2],
            "f_assigned_to_primary_responsible": pl["owner"],
            "f_reporting_manager": pl["owner"],
            "f_status": ["Open", "In Progress", "Closed"][i % 3],
        }, pl)

    maturity_areas = [
        "Risk Identification and Analysis", "Risk Assessment Framework",
        "Risk Evaluation and Prioritization", "Risk Treatment and Mitigation",
        "Monitoring, Review & Reporting", "Risk Culture & Communication",
    ]
    for i, area in enumerate(maturity_areas):
        pl = _dyn_placements[0]
        add("catrec-4638", {
            "f_erm_maturity_assessment_areas": area,
            "f_name_of_assessment_area": area,
            "f_key_assessment_parameters": "Structured methodology in place",
            "f_weightage_score": str(["2", "4", "6", "8", "10"][i % 5]),
            "f_marks_achieved": str(["2", "4", "6", "8", "10"][(i + 2) % 5]),
            "f_overall_maturity_level": ["Nascent", "Emerging", "Developed", "Integrated", "Advanced"][i % 5],
        }, pl)

    return out


_catrecords = _emit_catrecords()

db = {
    "meta": {
        "name": "KOMOREBI ERM demo database",
        "version": 7,
        "note": "Seed data aligned to Integrated ERM SaaS BRD v1.0. permissions and roles "
                "are NOT stored here — they are derived from the BRD §4.4 matrix in "
                "src/lib/rram.js and composed in by db/store.js freshDb().",
        "brd": "v1.0 — 7 June 2026",
        "scopes": ["ALL", "GROUP", "COMPANY", "LOCATION", "DEPARTMENT", "SEGMENT", "VERTICAL"],
    },
    "groupCompanies": groups,
    "companies": companies,
    "locations": locations,
    "departments": departments,
    "businessSegments": segments,
    "businessVerticals": verticals,
    "users": users,
    "riskCategories": categories,
    "riskSubCategories": sub_cats,
    "risks": risks,
    "riskAssessments": assessments,
    "controls": controls,
    "controlAssessments": control_assessments,
    "treatments": treatments,
    "riskReviews": reviews,
    "kris": kris,
    "kriReadings": kri_readings,
    "maturityAssessments": maturity,
    "workflows": workflows,
    "approvals": approvals,
    "alertTriggers": alert_triggers,
    "notifications": notifications,
    "emailReports": email_reports,
    "ermConfig": erm_config,
    "fieldModules": field_modules,
    "fieldCategories": field_categories,
    **_catrecords,
    "auditLog": audit,
}

out = Path(__file__).resolve().parents[2] / "src/db/seed.json"
out.write_text(json.dumps(db, indent=2, ensure_ascii=False) + "\n")
print(f"wrote {out} — {out.stat().st_size // 1024} KB")
for k, v in db.items():
    if isinstance(v, list):
        print(f"  {k:26} {len(v):4d}")
