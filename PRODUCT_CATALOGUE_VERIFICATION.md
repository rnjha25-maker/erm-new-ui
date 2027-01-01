# Product Catalogue Verification — Sheet vs Catalogue

Comparison of pricing rows in the source sheet against what appears in the product catalogue.
All plans are 12 months. Discount is 40% (percentage type) for SDP and EW. CDP carries no discount.

**Legend**

- OK — sheet and catalogue match
- MISMATCH — values/variant differ between sheet and catalogue
- MISSING IN SHEET — present in catalogue, no sheet row
- MISSING IN CATALOGUE — present in sheet, not rendered in catalogue
- DUPLICATE — same variant listed twice

---

## Quick Index

| #   | Product                             | Variant        | Status                                                  |
| --- | ----------------------------------- | -------------- | ------------------------------------------------------- |
| 1   | Y19s 5G(4+64G)                      | 4 GB / 64 GB   | OK                                                      |
| 2   | Y05(4+64G)                          | 4 GB / 64 GB   | OK                                                      |
| 3   | Y19s 5G(4+128G)                     | 4 GB / 128 GB  | OK                                                      |
| 4   | Y19s 5G(6+128G)                     | 6 GB / 128 GB  | OK — but price anomaly, see notes                       |
| 5   | Y11 5G(4+64G)                       | 4 GB / 64 GB   | OK                                                      |
| 6   | Y11 5G(4+128G)                      | 4 GB / 128 GB  | OK                                                      |
| 7   | Y21 5G(4+128G)                      | 4 GB / 128 GB  | OK                                                      |
| 8   | Y31 5G(4+128G)                      | 4 GB / 128 GB  | OK                                                      |
| 9   | Y31 Pro 5G(8+128G)                  | 8 GB / 128 GB  | OK                                                      |
| 10  | Y21 5G(6+128G)                      | 6 GB / 128 GB  | OK                                                      |
| 11  | Y31 Pro 5G(8+256G)                  | 8 GB / 256 GB  | **MISMATCH** — sheet rows pasted are for 8+128G         |
| 12  | T5x 5G(6+128G)                      | 6 GB / 128 GB  | OK                                                      |
| 13  | Y21 5G(8+128G)                      | 8 GB / 128 GB  | OK — but price anomaly, see notes                       |
| 14  | Y31 5G(6+128G)                      | 6 GB / 128 GB  | OK                                                      |
| 15  | Y400 Pro 5G(8+128G)                 | 8 GB / 128 GB  | OK                                                      |
| 16  | Y31 5G(6+256G)                      | 6 GB / 256 GB  | OK                                                      |
| 17  | Y51 Pro 5G(8+128G)                  | 8 GB / 128 GB  | OK                                                      |
| 18  | Y400 Pro 5G(8+256G)                 | 8 GB / 256 GB  | OK                                                      |
| 19  | Y400 5G(8+128G)                     | 8 GB / 128 GB  | OK                                                      |
| 20  | Y51 Pro 5G(8+256G)                  | 8 GB / 256 GB  | OK                                                      |
| 21  | V60(8+128G)                         | 8 GB / 128 GB  | OK                                                      |
| 22  | V60(8+128G)                         | 8 GB / 128 GB  | **DUPLICATE of #21**                                    |
| 23  | V70 FE(8+128G)                      | 8 GB / 128 GB  | OK                                                      |
| 24  | V60(8+256G)                         | 8 GB / 256 GB  | OK                                                      |
| 25  | V60(12+256G)                        | 12 GB / 256 GB | OK                                                      |
| 26  | V70 FE(8+256G)                      | 8 GB / 256 GB  | OK                                                      |
| 27  | V70 FE(12+256G)                     | 12 GB / 256 GB | OK                                                      |
| 28  | V60(16+512G)                        | 16 GB / 512 GB | OK                                                      |
| 29  | iQOO 15R(8+256G)                    | 8 GB / 256 GB  | **MISSING IN SHEET**                                    |
| 30  | V70(8+256G)                         | 8 GB / 256 GB  | OK                                                      |
| 31  | V70(12+256G)                        | 12 GB / 256 GB | OK                                                      |
| 32  | V70 Elite(8+256G)                   | 8 GB / 256 GB  | OK                                                      |
| 33  | V70 Elite(12+256G)                  | 12 GB / 256 GB | OK                                                      |
| 34  | X200T(12+256G)                      | 12 GB / 256 GB | OK                                                      |
| 35  | V70 Elite(12+512G)                  | 12 GB / 512 GB | OK — but price anomaly, see notes                       |
| 36  | X200T(12+512G)                      | 12 GB / 512 GB | OK                                                      |
| 37  | iQOO 15(12+256G)                    | 12 GB / 256 GB | **MISSING IN SHEET**                                    |
| 38  | X300(12+256G)                       | 12 GB / 256 GB | OK                                                      |
| 39  | iQOO 15(16+512G)                    | 16 GB / 512 GB | **MISSING IN SHEET**                                    |
| 40  | X300 FE(12+256G)                    | 12 GB / 256 GB | OK                                                      |
| 41  | X300(12+512G)                       | 12 GB / 512 GB | OK                                                      |
| 42  | X300(16+512G)                       | 16 GB / 512 GB | OK                                                      |
| 43  | X300 FE(12+512G)                    | 12 GB / 512 GB | OK                                                      |
| 44  | X300 Pro(16+512G)                   | 16 GB / 512 GB | OK                                                      |
| 45  | X Fold5(16+512G)                    | 16 GB / 512 GB | OK                                                      |
| 46  | X Fold3 Pro(16+512G)                | 16 GB / 512 GB | OK                                                      |
| 47  | X300 Ultra(16+512G)                 | 16 GB / 512 GB | OK                                                      |
| 48  | X300 Ultra(16+512) PhtKit_24M NCEMI | —              | **MISSING IN SHEET**                                    |
| 49  | Y21 5G(4+64G)                       | 4GB / 64GB     | **MISSING IN CATALOGUE** — variant string has no spaces |
| 50  | T5 Lite 44W 5G(4+128G)              | 4 GB / 128 GB  | OK                                                      |
| 51  | T5 Lite 44W 5G(6+128G)              | 6 GB / 128 GB  | OK                                                      |
| 52  | T5 Lite 44W 5G(6+256G)              | 6 GB / 256 GB  | OK                                                      |
| 53  | S2(8+128G)                          | 8 GB / 128 GB  | OK                                                      |
| 54  | S2(8+256G)                          | 8 GB / 256 GB  | OK                                                      |
| 55  | X300 FE(8+256G)                     | 8GB / 256GB    | **MISSING IN CATALOGUE** — needs manual add             |
| 56  | Y31T 5G(4+128G)                     | 4 GB / 128 GB  | **EW MISSING IN CATALOGUE**                             |
| 57  | Y31T 5G(6+128G)                     | 6 GB / 128 GB  | **EW MISSING IN CATALOGUE**                             |
| 58  | Y31T 5G(6+256G)                     | 6 GB / 256 GB  | **EW MISSING IN CATALOGUE**                             |

---

## 1. Y19s 5G(4+64G) — 4 GB / 64 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 1480        | 40%        | 888         | ₹1,480.00       | 40.00%         | ₹888.00         | Yes   |
| CDP  | 2035        | —          | 2035        | ₹2,035.00       | —              | ₹2,035.00       | Yes   |
| EW   | 1110        | 40%        | 666         | ₹1,110.00       | 40.00%         | ₹666.00         | Yes   |

> Note: the pasted sheet block for this product also contained a stray `Y19s 5G(6+128G)` SDP row (1240 / 40% / 744). That row belongs to #4.

## 2. Y05(4+64G) — 4 GB / 64 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 1280        | 40%        | 768         | ₹1,280.00       | 40.00%         | ₹768.00         | Yes   |
| CDP  | 1760        | —          | 1760        | ₹1,760.00       | —              | ₹1,760.00       | Yes   |
| EW   | 960         | 40%        | 576         | ₹960.00         | 40.00%         | ₹576.00         | Yes   |

> Sheet rows did not carry a final-price column; values above are the computed 40% result and they agree with the catalogue.

## 3. Y19s 5G(4+128G) — 4 GB / 128 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 1800        | 40%        | 1080        | ₹1,800.00       | 40.00%         | ₹1,080.00       | Yes   |
| CDP  | 2475        | —          | 2475        | ₹2,475.00       | —              | ₹2,475.00       | Yes   |
| EW   | 1350        | 40%        | 810         | ₹1,350.00       | 40.00%         | ₹810.00         | Yes   |

## 4. Y19s 5G(6+128G) — 6 GB / 128 GB — OK (price anomaly)

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 1240        | 40%        | 744         | ₹1,240.00       | 40.00%         | ₹744.00         | Yes   |
| CDP  | 1705        | —          | 1705        | ₹1,705.00       | —              | ₹1,705.00       | Yes   |
| EW   | 930         | 40%        | 558         | ₹930.00         | 40.00%         | ₹558.00         | Yes   |

> Sheet and catalogue agree, but this is the **highest** spec Y19s and the **cheapest**: 6+128G at 1240 sits below both 4+64G (1480) and 4+128G (1800). Strongest candidate for a real sheet pricing error in the whole set.

## 5. Y11 5G(4+64G) — 4 GB / 64 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 1520        | 40%        | 912         | ₹1,520.00       | 40.00%         | ₹912.00         | Yes   |
| CDP  | 2090        | —          | 2090        | ₹2,090.00       | —              | ₹2,090.00       | Yes   |
| EW   | 1140        | 40%        | 684         | ₹1,140.00       | 40.00%         | ₹684.00         | Yes   |

## 6. Y11 5G(4+128G) — 4 GB / 128 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 1800        | 40%        | 1080        | ₹1,800.00       | 40.00%         | ₹1,080.00       | Yes   |
| CDP  | 2475        | —          | 2475        | ₹2,475.00       | —              | ₹2,475.00       | Yes   |
| EW   | 1350        | 40%        | 810         | ₹1,350.00       | 40.00%         | ₹810.00         | Yes   |

## 7. Y21 5G(4+128G) — 4 GB / 128 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 1920        | 40%        | 1152        | ₹1,920.00       | 40.00%         | ₹1,152.00       | Yes   |
| CDP  | 2640        | —          | 2640        | ₹2,640.00       | —              | ₹2,640.00       | Yes   |
| EW   | 1440        | 40%        | 864         | ₹1,440.00       | 40.00%         | ₹864.00         | Yes   |

## 8. Y31 5G(4+128G) — 4 GB / 128 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 1600        | 40%        | 960         | ₹1,600.00       | 40.00%         | ₹960.00         | Yes   |
| CDP  | 2200        | —          | 2200        | ₹2,200.00       | —              | ₹2,200.00       | Yes   |
| EW   | 1200        | 40%        | 720         | ₹1,200.00       | 40.00%         | ₹720.00         | Yes   |

## 9. Y31 Pro 5G(8+128G) — 8 GB / 128 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 1600        | 40%        | 960         | ₹1,600.00       | 40.00%         | ₹960.00         | Yes   |
| CDP  | 2200        | —          | 2200        | ₹2,200.00       | —              | ₹2,200.00       | Yes   |
| EW   | 1200        | 40%        | 720         | ₹1,200.00       | 40.00%         | ₹720.00         | Yes   |

## 10. Y21 5G(6+128G) — 6 GB / 128 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 2240        | 40%        | 1344        | ₹2,240.00       | 40.00%         | ₹1,344.00       | Yes   |
| CDP  | 3080        | —          | 3080        | ₹3,080.00       | —              | ₹3,080.00       | Yes   |
| EW   | 1680        | 40%        | 1008        | ₹1,680.00       | 40.00%         | ₹1,008.00       | Yes   |

## 11. Y31 Pro 5G(8+256G) — 8 GB / 256 GB — MISMATCH

Catalogue shows the **8+256G** variant, but the sheet rows supplied for this entry are for **8+128G** (a repeat of #9). The 8+256G sheet rows are not present in the data provided.

| Type | Sheet row supplied (8+128G) | Catalogue (8+256G)             |
| ---- | --------------------------- | ------------------------------ |
| SDP  | 1600 → 960                  | ₹1,760.00 / 40.00% → ₹1,056.00 |
| CDP  | 2200 → 2200                 | ₹2,420.00 / — → ₹2,420.00      |
| EW   | 1200 → 720                  | ₹1,320.00 / 40.00% → ₹792.00   |

Action: pull the correct `Y31 Pro 5G(8+256G)` rows from the sheet and confirm against 1760 / 2420 / 1320. The catalogue numbers are internally consistent (CDP = SDP × 1.375, EW = SDP × 0.75), so the catalogue side looks right.

## 12. T5x 5G(6+128G) — 6 GB / 128 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 2240        | 40%        | 1344        | ₹2,240.00       | 40.00%         | ₹1,344.00       | Yes   |
| CDP  | 3080        | —          | 3080        | ₹3,080.00       | —              | ₹3,080.00       | Yes   |
| EW   | 1680        | 40%        | 1008        | ₹1,680.00       | 40.00%         | ₹1,008.00       | Yes   |

## 13. Y21 5G(8+128G) — 8 GB / 128 GB — OK (price anomaly)

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 1840        | 40%        | 1104        | ₹1,840.00       | 40.00%         | ₹1,104.00       | Yes   |
| CDP  | 2530        | —          | 2530        | ₹2,530.00       | —              | ₹2,530.00       | Yes   |
| EW   | 1380        | 40%        | 828         | ₹1,380.00       | 40.00%         | ₹828.00         | Yes   |

> Sheet and catalogue agree, but 8+128G at 1840 is cheaper than both 6+128G (2240) and 4+128G (1920) in the same Y21 family. Confirm with the pricing owner.

## 14. Y31 5G(6+128G) — 6 GB / 128 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 2240        | 40%        | 1344        | ₹2,240.00       | 40.00%         | ₹1,344.00       | Yes   |
| CDP  | 3080        | —          | 3080        | ₹3,080.00       | —              | ₹3,080.00       | Yes   |
| EW   | 1680        | 40%        | 1008        | ₹1,680.00       | 40.00%         | ₹1,008.00       | Yes   |

## 15. Y400 Pro 5G(8+128G) — 8 GB / 128 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 2080        | 40%        | 1248        | ₹2,080.00       | 40.00%         | ₹1,248.00       | Yes   |
| CDP  | 2860        | —          | 2860        | ₹2,860.00       | —              | ₹2,860.00       | Yes   |
| EW   | 1560        | 40%        | 936         | ₹1,560.00       | 40.00%         | ₹936.00         | Yes   |

## 16. Y31 5G(6+256G) — 6 GB / 256 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 2560        | 40%        | 1536        | ₹2,560.00       | 40.00%         | ₹1,536.00       | Yes   |
| CDP  | 3520        | —          | 3520        | ₹3,520.00       | —              | ₹3,520.00       | Yes   |
| EW   | 1920        | 40%        | 1152        | ₹1,920.00       | 40.00%         | ₹1,152.00       | Yes   |

## 17. Y51 Pro 5G(8+128G) — 8 GB / 128 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 2800        | 40%        | 1680        | ₹2,800.00       | 40.00%         | ₹1,680.00       | Yes   |
| CDP  | 3850        | —          | 3850        | ₹3,850.00       | —              | ₹3,850.00       | Yes   |
| EW   | 2100        | 40%        | 1260        | ₹2,100.00       | 40.00%         | ₹1,260.00       | Yes   |

## 18. Y400 Pro 5G(8+256G) — 8 GB / 256 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 2240        | 40%        | 1344        | ₹2,240.00       | 40.00%         | ₹1,344.00       | Yes   |
| CDP  | 3080        | —          | 3080        | ₹3,080.00       | —              | ₹3,080.00       | Yes   |
| EW   | 1680        | 40%        | 1008        | ₹1,680.00       | 40.00%         | ₹1,008.00       | Yes   |

## 19. Y400 5G(8+128G) — 8 GB / 128 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 2560        | 40%        | 1536        | ₹2,560.00       | 40.00%         | ₹1,536.00       | Yes   |
| CDP  | 3520        | —          | 3520        | ₹3,520.00       | —              | ₹3,520.00       | Yes   |
| EW   | 1920        | 40%        | 1152        | ₹1,920.00       | 40.00%         | ₹1,152.00       | Yes   |

> Note: Y400 Pro (8+256G) at 2240 SDP is priced below Y400 (8+128G) at 2560 SDP. Worth a sanity check with the pricing owner.

## 20. Y51 Pro 5G(8+256G) — 8 GB / 256 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 3040        | 40%        | 1824        | ₹3,040.00       | 40.00%         | ₹1,824.00       | Yes   |
| CDP  | 4180        | —          | 4180        | ₹4,180.00       | —              | ₹4,180.00       | Yes   |
| EW   | 2280        | 40%        | 1368        | ₹2,280.00       | 40.00%         | ₹1,368.00       | Yes   |

## 21. V60(8+128G) — 8 GB / 128 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 2960        | 40%        | 1776        | ₹2,960.00       | 40.00%         | ₹1,776.00       | Yes   |
| CDP  | 4070        | —          | 4070        | ₹4,070.00       | —              | ₹4,070.00       | Yes   |
| EW   | 2220        | 40%        | 1332        | ₹2,220.00       | 40.00%         | ₹1,332.00       | Yes   |

## 22. V60(8+128G) — 8 GB / 128 GB — DUPLICATE

Identical sheet rows and identical catalogue rows as #21 (2960 / 4070 / 2220). This is a duplicate entry in the list, not a separate variant. Values match, nothing to fix on price; remove the duplicate.

## 23. V70 FE(8+128G) — 8 GB / 128 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 3600        | 40%        | 2160        | ₹3,600.00       | 40.00%         | ₹2,160.00       | Yes   |
| CDP  | 4950        | —          | 4950        | ₹4,950.00       | —              | ₹4,950.00       | Yes   |
| EW   | 2700        | 40%        | 1620        | ₹2,700.00       | 40.00%         | ₹1,620.00       | Yes   |

## 24. V60(8+256G) — 8 GB / 256 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 3120        | 40%        | 1872        | ₹3,120.00       | 40.00%         | ₹1,872.00       | Yes   |
| CDP  | 4290        | —          | 4290        | ₹4,290.00       | —              | ₹4,290.00       | Yes   |
| EW   | 2340        | 40%        | 1404        | ₹2,340.00       | 40.00%         | ₹1,404.00       | Yes   |

## 25. V60(12+256G) — 12 GB / 256 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 3280        | 40%        | 1968        | ₹3,280.00       | 40.00%         | ₹1,968.00       | Yes   |
| CDP  | 4510        | —          | 4510        | ₹4,510.00       | —              | ₹4,510.00       | Yes   |
| EW   | 2460        | 40%        | 1476        | ₹2,460.00       | 40.00%         | ₹1,476.00       | Yes   |

## 26. V70 FE(8+256G) — 8 GB / 256 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 4000        | 40%        | 2400        | ₹4,000.00       | 40.00%         | ₹2,400.00       | Yes   |
| CDP  | 5500        | —          | 5500        | ₹5,500.00       | —              | ₹5,500.00       | Yes   |
| EW   | 3000        | 40%        | 1800        | ₹3,000.00       | 40.00%         | ₹1,800.00       | Yes   |

## 27. V70 FE(12+256G) — 12 GB / 256 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 4160        | 40%        | 2496        | ₹4,160.00       | 40.00%         | ₹2,496.00       | Yes   |
| CDP  | 5720        | —          | 5720        | ₹5,720.00       | —              | ₹5,720.00       | Yes   |
| EW   | 3120        | 40%        | 1872        | ₹3,120.00       | 40.00%         | ₹1,872.00       | Yes   |

## 28. V60(16+512G) — 16 GB / 512 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 3680        | 40%        | 2208        | ₹3,680.00       | 40.00%         | ₹2,208.00       | Yes   |
| CDP  | 5060        | —          | 5060        | ₹5,060.00       | —              | ₹5,060.00       | Yes   |
| EW   | 2760        | 40%        | 1656        | ₹2,760.00       | 40.00%         | ₹1,656.00       | Yes   |

## 29. iQOO 15R(8+256G) — MISSING IN SHEET

No sheet rows found for this product. Catalogue rows were not captured either. Needs the sheet entry added (SDP / CDP / EW) before it can be validated.

## 30. V70(8+256G) — 8 GB / 256 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 4800        | 40%        | 2880        | ₹4,800.00       | 40.00%         | ₹2,880.00       | Yes   |
| CDP  | 6600        | —          | 6600        | ₹6,600.00       | —              | ₹6,600.00       | Yes   |
| EW   | 3600        | 40%        | 2160        | ₹3,600.00       | 40.00%         | ₹2,160.00       | Yes   |

## 31. V70(12+256G) — 12 GB / 256 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 5200        | 40%        | 3120        | ₹5,200.00       | 40.00%         | ₹3,120.00       | Yes   |
| CDP  | 7150        | —          | 7150        | ₹7,150.00       | —              | ₹7,150.00       | Yes   |
| EW   | 3900        | 40%        | 2340        | ₹3,900.00       | 40.00%         | ₹2,340.00       | Yes   |

## 32. V70 Elite(8+256G) — 8 GB / 256 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 5360        | 40%        | 3216        | ₹5,360.00       | 40.00%         | ₹3,216.00       | Yes   |
| CDP  | 7370        | —          | 7370        | ₹7,370.00       | —              | ₹7,370.00       | Yes   |
| EW   | 4020        | 40%        | 2412        | ₹4,020.00       | 40.00%         | ₹2,412.00       | Yes   |

## 33. V70 Elite(12+256G) — 12 GB / 256 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 5760        | 40%        | 3456        | ₹5,760.00       | 40.00%         | ₹3,456.00       | Yes   |
| CDP  | 7920        | —          | 7920        | ₹7,920.00       | —              | ₹7,920.00       | Yes   |
| EW   | 4320        | 40%        | 2592        | ₹4,320.00       | 40.00%         | ₹2,592.00       | Yes   |

## 34. X200T(12+256G) — 12 GB / 256 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 4800        | 40%        | 2880        | ₹4,800.00       | 40.00%         | ₹2,880.00       | Yes   |
| CDP  | 6600        | —          | 6600        | ₹6,600.00       | —              | ₹6,600.00       | Yes   |
| EW   | 3600        | 40%        | 2160        | ₹3,600.00       | 40.00%         | ₹2,160.00       | Yes   |

## 35. V70 Elite(12+512G) — 12 GB / 512 GB — OK (price anomaly)

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 4960        | 40%        | 2976        | ₹4,960.00       | 40.00%         | ₹2,976.00       | Yes   |
| CDP  | 6820        | —          | 6820        | ₹6,820.00       | —              | ₹6,820.00       | Yes   |
| EW   | 3720        | 40%        | 2232        | ₹3,720.00       | 40.00%         | ₹2,232.00       | Yes   |

> Sheet and catalogue agree, but 12+512G (4960) is priced **below** 12+256G (5760) for the same model. Likely a sheet data error — confirm with the pricing owner.

## 36. X200T(12+512G) — 12 GB / 512 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 5600        | 40%        | 3360        | ₹5,600.00       | 40.00%         | ₹3,360.00       | Yes   |
| CDP  | 7700        | —          | 7700        | ₹7,700.00       | —              | ₹7,700.00       | Yes   |
| EW   | 4200        | 40%        | 2520        | ₹4,200.00       | 40.00%         | ₹2,520.00       | Yes   |

> Sheet row for SDP was pasted as `ivo` instead of `Vivo` in the brand column. Cosmetic, but check the source cell.

## 37. iQOO 15(12+256G) — MISSING IN SHEET

Not present in the sheet. Needs SDP / CDP / EW rows added.

## 38. X300(12+256G) — 12 GB / 256 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 6080        | 40%        | 3648        | ₹6,080.00       | 40.00%         | ₹3,648.00       | Yes   |
| CDP  | 8360        | —          | 8360        | ₹8,360.00       | —              | ₹8,360.00       | Yes   |
| EW   | 4560        | 40%        | 2736        | ₹4,560.00       | 40.00%         | ₹2,736.00       | Yes   |

## 39. iQOO 15(16+512G) — MISSING IN SHEET

Not present in the sheet. Needs SDP / CDP / EW rows added.

## 40. X300 FE(12+256G) — 12 GB / 256 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 7600        | 40%        | 4560        | ₹7,600.00       | 40.00%         | ₹4,560.00       | Yes   |
| CDP  | 10450       | —          | 10450       | ₹10,450.00      | —              | ₹10,450.00      | Yes   |
| EW   | 5700        | 40%        | 3420        | ₹5,700.00       | 40.00%         | ₹3,420.00       | Yes   |

## 41. X300(12+512G) — 12 GB / 512 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 6560        | 40%        | 3936        | ₹6,560.00       | 40.00%         | ₹3,936.00       | Yes   |
| CDP  | 9020        | —          | 9020        | ₹9,020.00       | —              | ₹9,020.00       | Yes   |
| EW   | 4920        | 40%        | 2952        | ₹4,920.00       | 40.00%         | ₹2,952.00       | Yes   |

## 42. X300(16+512G) — 16 GB / 512 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 6880        | 40%        | 4128        | ₹6,880.00       | 40.00%         | ₹4,128.00       | Yes   |
| CDP  | 9460        | —          | 9460        | ₹9,460.00       | —              | ₹9,460.00       | Yes   |
| EW   | 5160        | 40%        | 3096        | ₹5,160.00       | 40.00%         | ₹3,096.00       | Yes   |

## 43. X300 FE(12+512G) — 12 GB / 512 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 8000        | 40%        | 4800        | ₹8,000.00       | 40.00%         | ₹4,800.00       | Yes   |
| CDP  | 11000       | —          | 11000       | ₹11,000.00      | —              | ₹11,000.00      | Yes   |
| EW   | 6000        | 40%        | 3600        | ₹6,000.00       | 40.00%         | ₹3,600.00       | Yes   |

## 44. X300 Pro(16+512G) — 16 GB / 512 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 9600        | 40%        | 5760        | ₹9,600.00       | 40.00%         | ₹5,760.00       | Yes   |
| CDP  | 13200       | —          | 13200       | ₹13,200.00      | —              | ₹13,200.00      | Yes   |
| EW   | 7200        | 40%        | 4320        | ₹7,200.00       | 40.00%         | ₹4,320.00       | Yes   |

## 45. X Fold5(16+512G) — 16 GB / 512 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 12000       | 40%        | 7200        | ₹12,000.00      | 40.00%         | ₹7,200.00       | Yes   |
| CDP  | 16500       | —          | 16500       | ₹16,500.00      | —              | ₹16,500.00      | Yes   |
| EW   | 9000        | 40%        | 5400        | ₹9,000.00       | 40.00%         | ₹5,400.00       | Yes   |

## 46. X Fold3 Pro(16+512G) — 16 GB / 512 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 12800       | 40%        | 7680        | ₹12,800.00      | 40.00%         | ₹7,680.00       | Yes   |
| CDP  | 17600       | —          | 17600       | ₹17,600.00      | —              | ₹17,600.00      | Yes   |
| EW   | 9600        | 40%        | 5760        | ₹9,600.00       | 40.00%         | ₹5,760.00       | Yes   |

## 47. X300 Ultra(16+512G) — 16 GB / 512 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 12800       | 40%        | 7680        | ₹12,800.00      | 40.00%         | ₹7,680.00       | Yes   |
| CDP  | 17600       | —          | 17600       | ₹17,600.00      | —              | ₹17,600.00      | Yes   |
| EW   | 9600        | 40%        | 5760        | ₹9,600.00       | 40.00%         | ₹5,760.00       | Yes   |

## 48. X300 Ultra(16+512) PhtKit_24M NCEMI — MISSING IN SHEET

Not in the list. Note this is a 24-month / no-cost-EMI photography kit SKU, so it will not follow the standard 12m SDP/CDP/EW pattern. Needs its own sheet entry with the correct duration.

## 49. Y21 5G(4+64G) — 4GB / 64GB — MISSING IN CATALOGUE

Sheet has rows, but no catalogue rows rendered.

| Type | Sheet Price | Sheet Disc | Sheet Final |
| ---- | ----------- | ---------- | ----------- |
| SDP  | 1680        | 40%        | 1008        |
| CDP  | 2310        | —          | 2310        |
| EW   | 1260        | 40%        | 756         |

**Likely cause:** the sheet variant string is `Y21 5G(4+64G)-4GB-64GB` — no space between the number and `GB`. Every other working row uses the `-4 GB-64 GB` format. The variant parser probably fails to match, so the rows never land in the catalogue. Fix the sheet cell to `Y21 5G(4+64G)-4 GB-64 GB`.

## 50. T5 Lite 44W 5G(4+128G) — 4 GB / 128 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 1640        | 40%        | 984         | ₹1,640.00       | 40.00%         | ₹984.00         | Yes   |
| CDP  | 2255        | —          | 2255        | ₹2,255.00       | —              | ₹2,255.00       | Yes   |
| EW   | 1230        | 40%        | 738         | ₹1,230.00       | 40.00%         | ₹738.00         | Yes   |

## 51. T5 Lite 44W 5G(6+128G) — 6 GB / 128 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 1840        | 40%        | 1104        | ₹1,840.00       | 40.00%         | ₹1,104.00       | Yes   |
| CDP  | 2530        | —          | 2530        | ₹2,530.00       | —              | ₹2,530.00       | Yes   |
| EW   | 1380        | 40%        | 828         | ₹1,380.00       | 40.00%         | ₹828.00         | Yes   |

## 52. T5 Lite 44W 5G(6+256G) — 6 GB / 256 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 2160        | 40%        | 1296        | ₹2,160.00       | 40.00%         | ₹1,296.00       | Yes   |
| CDP  | 2970        | —          | 2970        | ₹2,970.00       | —              | ₹2,970.00       | Yes   |
| EW   | 1620        | 40%        | 972         | ₹1,620.00       | 40.00%         | ₹972.00         | Yes   |

## 53. S2(8+128G) — 8 GB / 128 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 3440        | 40%        | 2064        | ₹3,440.00       | 40.00%         | ₹2,064.00       | Yes   |
| CDP  | 4730        | —          | 4730        | ₹4,730.00       | —              | ₹4,730.00       | Yes   |
| EW   | 2580        | 40%        | 1548        | ₹2,580.00       | 40.00%         | ₹1,548.00       | Yes   |

## 54. S2(8+256G) — 8 GB / 256 GB — OK

| Type | Sheet Price | Sheet Disc | Sheet Final | Catalogue Price | Catalogue Disc | Catalogue Final | Match |
| ---- | ----------- | ---------- | ----------- | --------------- | -------------- | --------------- | ----- |
| SDP  | 3920        | 40%        | 2352        | ₹3,920.00       | 40.00%         | ₹2,352.00       | Yes   |
| CDP  | 5390        | —          | 5390        | ₹5,390.00       | —              | ₹5,390.00       | Yes   |
| EW   | 2940        | 40%        | 1764        | ₹2,940.00       | 40.00%         | ₹1,764.00       | Yes   |

## 55. X300 FE(8+256G) — 8GB / 256GB — MISSING IN CATALOGUE

Sheet has rows, catalogue does not show the product. Flagged as "needs to be added manually".

| Type | Sheet Price | Sheet Disc | Sheet Final |
| ---- | ----------- | ---------- | ----------- |
| SDP  | 7200        | 40%        | 4320        |
| CDP  | 9900        | —          | 9900        |
| EW   | 5400        | 40%        | 3240        |

**Likely cause:** same as #49 — variant string is `X300 FE(8+256G)-8GB-256GB` with no spaces around `GB`. Change to `-8 GB-256 GB` and re-import, which should remove the need for a manual add.

## 56. Y31T 5G(4+128G) — 4 GB / 128 GB — EW MISSING IN CATALOGUE

Sheet carries all three plans. Catalogue shows no warranty (EW) row.

| Type | Sheet Price | Sheet Disc | Sheet Final | In Catalogue |
| ---- | ----------- | ---------- | ----------- | ------------ |
| SDP  | 2160        | 40%        | 1296        | Yes          |
| CDP  | 2970        | —          | 2970        | Yes          |
| EW   | 1620        | 40%        | 972         | **No**       |

## 57. Y31T 5G(6+128G) — 6 GB / 128 GB — EW MISSING IN CATALOGUE

| Type | Sheet Price | Sheet Disc | Sheet Final | In Catalogue |
| ---- | ----------- | ---------- | ----------- | ------------ |
| SDP  | 2520        | 40%        | 1512        | Yes          |
| CDP  | 3465        | —          | 3465        | Yes          |
| EW   | 1890        | 40%        | 1134        | **No**       |

## 58. Y31T 5G(6+256G) — 6 GB / 256 GB — EW MISSING IN CATALOGUE

| Type | Sheet Price | Sheet Disc | Sheet Final | In Catalogue |
| ---- | ----------- | ---------- | ----------- | ------------ |
| SDP  | 2800        | 40%        | 1680        | Yes          |
| CDP  | 3850        | —          | 3850        | Yes          |
| EW   | 2100        | 40%        | 1260        | **No**       |

> All three Y31T variants share the same symptom: SDP and CDP land in the catalogue, EW does not. Points at a product-level issue with the Y31T warranty SKU rather than three separate data errors.

---

## Issue Summary

| Issue                                                        | Entries                                                                                                   | Action                                                                |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Variant string missing spaces around `GB` → row not imported | #49 Y21 5G(4+64G), #55 X300 FE(8+256G)                                                                    | Fix sheet variant to `-X GB-Y GB` format and re-import                |
| EW plan not appearing in catalogue                           | #56, #57, #58 (all Y31T 5G)                                                                               | Investigate Y31T warranty SKU mapping                                 |
| Sheet rows don't match catalogue variant                     | #11 Y31 Pro 5G(8+256G)                                                                                    | Locate correct 8+256G sheet rows; expected 1760 / 2420 / 1320         |
| Not present in sheet                                         | #29 iQOO 15R(8+256G), #37 iQOO 15(12+256G), #39 iQOO 15(16+512G), #48 X300 Ultra(16+512) PhtKit_24M NCEMI | Add sheet entries. #48 is a 24m NCEMI SKU, handle duration separately |
| Duplicate listing                                            | #22 V60(8+128G) (same as #21)                                                                             | Remove duplicate                                                      |
| Price ladder anomaly (higher spec costs less)                | #4 Y19s 5G(6+128G), #13 Y21 5G(8+128G), #35 V70 Elite(12+512G)                                            | Confirm with pricing owner — see Price Ladder Anomalies below         |
| Cross-model price anomaly                                    | #15/#18 Y400 Pro cheaper than #19 Y400; #9 Y31 Pro(8+128G) same price as #8 Y31(4+128G)                   | Confirm intentional                                                   |

---

## Verification Run

Every entry was checked programmatically against six rules, not just read by eye. Results:

| Check                                                  | Result                                 |
| ------------------------------------------------------ | -------------------------------------- |
| A. Price differs between sheet and catalogue           | 3 rows — all in #11 only               |
| B. Final price differs between sheet and catalogue     | 3 rows — all in #11 only               |
| C. 40% discount math wrong (`price × 0.6 ≠ final`)     | **0 — clean**                          |
| D. CDP has a discount applied when it should have none | **0 — clean**                          |
| E. `CDP ≠ SDP × 1.375`                                 | **0 — clean**                          |
| F. `EW ≠ SDP × 0.75`                                   | **0 — clean**                          |
| G. Product entirely absent from catalogue              | 2 — #49, #55                           |
| H. Individual plan rows absent from catalogue          | 9 — #49 (×3), #55 (×3), #56/#57/#58 EW |
| I. Absent from sheet                                   | 4 — #29, #37, #39, #48                 |

So: **all arithmetic is correct everywhere.** There is not a single discount-calculation error in the entire set. Every problem is a _data presence_ problem (rows missing on one side) or, in #11's case, the wrong rows pasted. That is a meaningful distinction — it means the pricing engine is doing its job and the gaps are import/sheet-entry issues.

The only genuine value mismatch in all 58 entries is #11:

| Type | Sheet row supplied (8+128G) | Catalogue (8+256G) | Delta      |
| ---- | --------------------------- | ------------------ | ---------- |
| SDP  | 1600 → 960                  | 1760 → 1056        | +160 / +96 |
| CDP  | 2200 → 2200                 | 2420 → 2420        | +220       |
| EW   | 1200 → 720                  | 1320 → 792         | +120 / +72 |

The sheet rows supplied for #11 are byte-identical to #9 (Y31 Pro 5G **8+128G**), which confirms a copy-paste slip when the data was collected rather than a real discrepancy in the system.

## Consistency Rules Observed

Every row on both sides satisfies all of these, with zero exceptions:

- `CDP = SDP × 1.375`
- `EW = SDP × 0.75`
- `Final Price = Price × 0.60` for SDP and EW (40% discount)
- `Final Price = Price` for CDP (no discount)
- Duration is 12m for all entries except #48 (24m)

Useful as a validation check when adding the missing rows. For example, #11's expected 8+256G sheet values must be 1760 / 2420 / 1320 to satisfy these rules — which is exactly what the catalogue already shows.

## Price Ladder Anomalies

Within the same model, a higher-spec variant should not cost less than a lower-spec one. These break that rule. All are sheet/catalogue _agreements_, so they are pricing-data questions, not import bugs:

| Model     | Lower spec         | Higher spec            | Problem                           |
| --------- | ------------------ | ---------------------- | --------------------------------- |
| Y19s 5G   | 4+64G — SDP 1480   | **6+128G — SDP 1240**  | 6+128G is cheaper than 4+64G      |
| Y19s 5G   | 4+128G — SDP 1800  | **6+128G — SDP 1240**  | 6+128G is 560 cheaper than 4+128G |
| Y21 5G    | 4+128G — SDP 1920  | **8+128G — SDP 1840**  | 8 GB cheaper than 4 GB            |
| Y21 5G    | 6+128G — SDP 2240  | **8+128G — SDP 1840**  | 8 GB is 400 cheaper than 6 GB     |
| V70 Elite | 8+256G — SDP 5360  | **12+512G — SDP 4960** | top variant is the cheapest       |
| V70 Elite | 12+256G — SDP 5760 | **12+512G — SDP 4960** | double storage costs 800 less     |

Cross-model, two more worth a look:

- **Y400 Pro 5G** (8+128G = 2080, 8+256G = 2240) is priced _below_ **Y400 5G** (8+128G = 2560). The Pro is cheaper than the base model.
- **Y31 Pro 5G(8+128G)** = 1600 is identical to **Y31 5G(4+128G)** = 1600. Pro with double the RAM at the same price.

Y19s 5G(6+128G) is the strongest candidate for a real sheet error: at 1240 it is the cheapest Y19s variant despite being the highest spec.

## Shared Pricing Groups

These entries carry byte-identical SDP/CDP/EW triples. Mostly legitimate price-banding across models, but listed so the one real duplicate stands out:

| Price triple (SDP / CDP / EW) | Entries                                                                             |
| ----------------------------- | ----------------------------------------------------------------------------------- |
| 2960 / 4070 / 2220            | #21 V60(8+128G), #22 V60(8+128G) — **true duplicate, remove one**                   |
| 1600 / 2200 / 1200            | #8 Y31 5G(4+128G), #9 Y31 Pro 5G(8+128G), #11 (mispasted rows)                      |
| 2240 / 3080 / 1680            | #10 Y21 5G(6+128G), #12 T5x 5G(6+128G), #14 Y31 5G(6+128G), #18 Y400 Pro 5G(8+256G) |
| 1800 / 2475 / 1350            | #3 Y19s 5G(4+128G), #6 Y11 5G(4+128G)                                               |
| 1840 / 2530 / 1380            | #13 Y21 5G(8+128G), #51 T5 Lite 44W 5G(6+128G)                                      |
| 2160 / 2970 / 1620            | #52 T5 Lite 44W 5G(6+256G), #56 Y31T 5G(4+128G)                                     |
| 2560 / 3520 / 1920            | #16 Y31 5G(6+256G), #19 Y400 5G(8+128G)                                             |
| 2800 / 3850 / 2100            | #17 Y51 Pro 5G(8+128G), #58 Y31T 5G(6+256G)                                         |
| 4800 / 6600 / 3600            | #30 V70(8+256G), #34 X200T(12+256G)                                                 |
| 12800 / 17600 / 9600          | #46 X Fold3 Pro(16+512G), #47 X300 Ultra(16+512G)                                   |

## Totals

- Entries reviewed: 58
- Fully matching (price, final price, discount, all three plans present): 47
- Value mismatch: 1 (#11, traced to a copy-paste slip in the data collection)
- Missing rows: 9 across 5 entries (#49, #55, #56, #57, #58)
- Absent from sheet: 4 (#29, #37, #39, #48)
- Duplicate: 1 (#22)
- Arithmetic errors: **0**
- Price-data questions for the pricing owner: 8 (6 intra-model + 2 cross-model)

Needing action: 11 entries — #11, #22, #29, #37, #39, #48, #49, #55, #56, #57, #58.
