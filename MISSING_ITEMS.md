# Missing Items — Action List

Extracted from `PRODUCT_CATALOGUE_VERIFICATION.md`. Two separate gaps, each needing a different fix.

- **Gap A** — in the sheet, but **not showing in the catalogue** (9 rows across 5 products)
- **Gap B** — in the catalogue/listing, but **not in the sheet** (4 products)

---

# Gap A — In Sheet, Missing From Catalogue

## A1. Fully missing products (no catalogue rows at all)

### #49 Y21 5G(4+64G)

| Type | Price | Discount | Final Price | In Catalogue |
|------|-------|----------|-------------|--------------|
| SDP | 1680 | 40% | 1008 | **No** |
| CDP | 2310 | — | 2310 | **No** |
| EW | 1260 | 40% | 756 | **No** |

**Cause:** sheet variant reads `Y21 5G(4+64G)-4GB-64GB` — no space between the digit and `GB`. Every row that imports successfully uses the `-4 GB-64 GB` form.

**Fix — correct the sheet variant cell to:**
```
Y21 5G(4+64G)-4 GB-64 GB
```

Corrected sheet rows ready to paste:
```
Y21 5G(4+64G)	Y21 5G(4+64G)-4 GB-64 GB			SDP	1680	40	percentage	1008	12
Y21 5G(4+64G)	Y21 5G(4+64G)-4 GB-64 GB			CDP	2310			2310	12
Y21 5G(4+64G)	Y21 5G(4+64G)-4 GB-64 GB			EW	1260	40	percentage	756	12
```

### #55 X300 FE(8+256G)

| Type | Price | Discount | Final Price | In Catalogue |
|------|-------|----------|-------------|--------------|
| SDP | 7200 | 40% | 4320 | **No** |
| CDP | 9900 | — | 9900 | **No** |
| EW | 5400 | 40% | 3240 | **No** |

**Cause:** same issue — sheet variant reads `X300 FE(8+256G)-8GB-256GB` without spaces.

**Fix — correct the sheet variant cell to:**
```
X300 FE(8+256G)-8 GB-256 GB
```

Corrected sheet rows ready to paste:
```
Vivo	X300 FE(8+256G)	X300 FE(8+256G)-8 GB-256 GB			SDP	7200	40	percentage	4320	12
Vivo	X300 FE(8+256G)	X300 FE(8+256G)-8 GB-256 GB			CDP	9900			9900	12
Vivo	X300 FE(8+256G)	X300 FE(8+256G)-8 GB-256 GB			EW	5400	40	percentage	3240	12
```

> Both of these were flagged as "needs manual add". Fixing the variant string should make them import on their own — no manual entry needed.

## A2. Partially missing — EW row only (all three Y31T variants)

SDP and CDP land in the catalogue correctly. Only the warranty plan is absent.

| # | Product | Variant | EW Price | Discount | EW Final | SDP in cat | CDP in cat | EW in cat |
|---|---------|---------|----------|----------|----------|------------|------------|-----------|
| 56 | Y31T 5G(4+128G) | 4 GB / 128 GB | 1620 | 40% | 972 | Yes | Yes | **No** |
| 57 | Y31T 5G(6+128G) | 6 GB / 128 GB | 1890 | 40% | 1134 | Yes | Yes | **No** |
| 58 | Y31T 5G(6+256G) | 6 GB / 256 GB | 2100 | 40% | 1260 | Yes | Yes | **No** |

**Cause:** not a sheet problem — the variant strings here are correctly formatted and SDP/CDP import fine from the same rows. All three variants fail on EW only, which points at the Y31T warranty SKU not being registered/mapped on the catalogue side.

**Fix:** check the EW product mapping for the Y31T model. Since it fails identically across all three variants, this is one configuration issue, not three data errors.

The sheet rows already exist and are correct:
```
Vivo	Y31T 5G(4+128G)	Y31T 5G(4+128G)-4 GB-128 GB			EW	1620	40	percentage	972	12
Vivo	Y31T 5G(6+128G)	Y31T 5G(6+128G)-6 GB-128 GB			EW	1890	40	percentage	1134	12
Vivo	Y31T 5G(6+256G)	Y31T 5G(6+256G)-6 GB-256 GB			EW	2100	40	percentage	1260	12
```

### Gap A totals

| | Products | Rows |
|---|---------|------|
| Fully missing | 2 | 6 |
| EW only missing | 3 | 3 |
| **Total** | **5** | **9** |

---

# Gap B — In Catalogue/Listing, Missing From Sheet

These four have no sheet rows at all. Prices are **not available** from the data reviewed — they have to come from the pricing owner. Nothing below is invented.

| # | Product | Variant | Sheet rows | Duration |
|---|---------|---------|-----------|----------|
| 29 | iQOO 15R(8+256G) | 8 GB / 256 GB | **None** | 12m expected |
| 37 | iQOO 15(12+256G) | 12 GB / 256 GB | **None** | 12m expected |
| 39 | iQOO 15(16+512G) | 16 GB / 512 GB | **None** | 12m expected |
| 48 | X300 Ultra(16+512) PhtKit_24M NCEMI | 16 GB / 512 GB | **None** | **24m** — non-standard |

## Notes per item

**#29, #37, #39 — the three iQOO models.** All standard 12m SKUs. Note these are the only iQOO entries in the whole list, and none of them made it into the sheet. That pattern suggests the iQOO brand block was skipped during the sheet build rather than three independent omissions. Worth checking whether the sheet has a brand column filter excluding iQOO.

**#48 — X300 Ultra(16+512) PhtKit_24M NCEMI.** Different in kind from the rest. It is a 24-month, no-cost-EMI photography kit bundle, so it will not follow the 12m SDP/CDP/EW pattern the other 57 entries use. Needs its own sheet entry with duration set to 24 and the bundle pricing confirmed separately. Do not derive its price from X300 Ultra(16+512G) (#47, SDP 12800) — different term and different bundle contents.

## Template for adding the missing sheet rows

Once prices are confirmed, rows must satisfy the rules every other entry in the set follows:

- `CDP = SDP × 1.375`
- `EW = SDP × 0.75`
- `Final Price = Price × 0.60` for SDP and EW
- `Final Price = Price` for CDP (no discount)

So only the SDP price needs to be supplied — the other five figures derive from it:

```
Vivo	<PRODUCT>	<PRODUCT>-<R> GB-<S> GB			SDP	<SDP>	40	percentage	<SDP*0.6>	12
Vivo	<PRODUCT>	<PRODUCT>-<R> GB-<S> GB			CDP	<SDP*1.375>			<SDP*1.375>	12
Vivo	<PRODUCT>	<PRODUCT>-<R> GB-<S> GB			EW	<SDP*0.75>	40	percentage	<SDP*0.45>	12
```

Mind the brand column for the iQOO entries — they are iQOO, not Vivo.

Keep the `-<R> GB-<S> GB` spacing exactly as shown. That spacing is what broke #49 and #55.

---

# Combined Summary

| Gap | What | Count | Owner / Action |
|-----|------|-------|----------------|
| A1 | Y21 5G(4+64G), X300 FE(8+256G) — absent from catalogue | 2 products / 6 rows | Fix sheet variant spacing, re-import |
| A2 | Y31T 5G ×3 — EW row absent from catalogue | 3 products / 3 rows | Fix Y31T warranty SKU mapping |
| B | iQOO 15R(8+256G), iQOO 15(12+256G), iQOO 15(16+512G) | 3 products | Obtain pricing, add sheet rows |
| B | X300 Ultra(16+512) PhtKit_24M NCEMI | 1 product | Obtain pricing, add as 24m NCEMI SKU |

**9 rows** missing from the catalogue. **4 products** missing from the sheet.

Gap A is fixable now with the data in hand. Gap B is blocked on pricing input.
