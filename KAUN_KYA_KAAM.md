# Kaun Kya Kaam Karta Hai + Kisko Kya Access (Simple)

Pareshaan mat ho — bas yeh samajh lo: **har role ko ek kaam diya hai, aur sabko
sirf apne hisse ka data dikhta hai.**

---

## 1. Char type ke log hote hain

```
┌─────────────────────────────────────────────────────────────┐
│  BANANE WALE      → data bharte hain      (Analyst, Manager)  │
│  APPROVE WALE     → data check/approve    (Head, Approver)    │
│  DEKHNE WALE      → sirf padhte hain       (CRO, Auditor)     │
│  ADMIN WALE       → system/users manage    (Super/Co. Admin)  │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Access ka rule — "Jitna bada role, utna zyada dikhta hai"

```
Super Admin   ████████████  SAB companies ka data
Group Admin   ████████      apne GROUP ka data
Company Admin ██████        apni COMPANY ka data
Location Head ████          apni LOCATION ka data
Dept Head     ██            apne DEPARTMENT ka data
Analyst       █             apne department mein kaam
```

**Simple baat:** Mumbai ka analyst Pune ka data nahi dekh sakta. Sab apne box
tak hi seemit.

---

## 3. Golden rule — "Jo banaye woh approve na kare"

```
   Neha risk banati hai  ─────────▶  Farah (uski Head) approve karti hai
   (banane wali)                     (approve wali)

   ❌ Neha khud apna risk approve NAHI kar sakti
```

Isse galti/cheating nahi hoti. Ise "maker-checker" kehte hain.

---

## 4. Har role ka kaam — ek table mein (asli demo logins)

| Role | Login email | Kaam kya hai | Kya kar sakta hai | Kitna data dikhta hai |
|---|---|---|---|---|
| **Super Admin** | `ananya.iyer@komorebi.io` | Pura system setup | Sab kuch + category/field banana | Sab companies |
| **Group Admin** | `rohan.mehta@conglomerate.co.in` | Group manage | Users/company manage, approve | Pura group |
| **Company Admin** | `priya.nair@abcmfg.co.in` | Company manage | Apni company ke users/dept manage | Apni company |
| **Risk Manager** | `kabir.shah@abcmfg.co.in` | Risk ka pura kaam | Risk banana + assess + treat | Apni company |
| **Risk Analyst** | `neha.kulkarni@abcmfg.co.in` | Risk banana | Sirf apne dept mein risk banana/edit | Apna department |
| **Department Head** | `farah.khan@abcmfg.co.in` | Dept approve | Apne dept ke risk approve | Apna department |
| **Location Head** | `vikram.patil@abcmfg.co.in` | Location approve | Apni location ke risk approve | Apni location |
| **Risk Approver** | `sunita.deshpande@abcmfg.co.in` | Sirf approve | Approve/reject (banana NAHI) | Apni company |
| **Risk Reviewer** | `harish.pillai@abcmfg.co.in` | Sirf dekhna + comment | Padhna, comment (edit NAHI) | Apni company |
| **KRI Monitor** | `meera.joshi@abcmfg.co.in` | KRI dekhna | Sirf KRI + dashboard | Apni company |
| **CRO (Executive)** | `devika.rao@conglomerate.co.in` | Decision lena | Dashboard dekhna (data entry NAHI) | Pura group |
| **Auditor** | `imran.qureshi@conglomerate.co.in` | Jaanch karna | Sab padhna + export (edit NAHI) | Pura group |

---

## 5. "Kya kar sakta / kya nahi" — ek simple chart

| Role | Risk banana | Approve | Dekhna | Note |
|---|---|---|---|---|
| Analyst | ✅ | ❌ | ✅ | Sirf banata hai |
| Manager | ✅ | ❌ (apna) | ✅ | Pura risk kaam, par apna approve nahi |
| Dept/Location Head | ❌ | ✅ | ✅ | Checker |
| Risk Approver | ❌ | ✅ | ✅ | Sirf approve |
| Reviewer | ❌ | ❌ | ✅ | Sirf padhna |
| CRO | ❌ | ❌ | ✅ | Decision ke liye padhta |
| Auditor | ❌ | ❌ | ✅ | Jaanch ke liye padhta |
| Admin (Super/Group/Company) | ✅ | ✅ | ✅ | Manage + setup |

---

## 6. Ek chhota real example (sabko ek saath samjho)

```
STEP 1  Neha (Analyst)      → "Warehouse fire hazard" risk BANATI hai
STEP 2  Farah (Dept Head)   → us risk ko APPROVE karti hai
STEP 3  Kabir (Manager)     → assess + treatment ADD karta hai
STEP 4  Devika (CRO)        → dashboard par DEKHTI hai, decision leti hai
STEP 5  Imran (Auditor)     → kisne kya kiya, woh CHECK karta hai
```

Dekho — har koi ek hi risk par apna-apna kaam karta hai:
**banana → approve → treat → dekhna → jaanch.**

---

## 7. Yaad rakhne wali 3 baatein

1. **Role = kaam.** Analyst banata hai, Head approve karta hai, CRO dekhta hai.
2. **Access = tumhara box.** Jitna upar role, utna zyada data. Dept wala sirf
   apna dept dekhta hai.
3. **Jo banaye woh approve na kare.** Hamesha doosra banda approve karta hai.

Bas itna yaad rakho — baaki sab isi ke upar bana hai.
