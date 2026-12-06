# Oman Property Intelligence — who the users are and what they will want (refreshed 28 Nov 2026)

**In one paragraph.** Since the first version of this file (7 Sep 2026), most of what users were predicted to complain about in the first month has been built: listing photos, agencies editing and withdrawing their own listings, WhatsApp and call buttons, a map search, saved searches with alert emails (switched off until an email service is bought), owner listings with phone checks, and sample data clearly labelled as sample [Certain — `docs/CONVENTIONS.md` lines 17-29, 77-90, 194-243; `messages/en.json` lines 1415-1547]. What has **not** moved is the thing every Omani source warns about: fake rental ads, "pay a reservation deposit before viewing", and people posing as agents without a licence [Certain — S9, S10]. The app still says nothing about this at the moment a renter makes contact, still keeps each agency's licence number out of public view, and never asks whether a live listing is still available [Certain — S2, S3, S4, S5]. One fact has changed under our feet: the new Real Estate Registry Law (in force 18 May 2026) widens foreign ownership beyond tourism complexes, with detailed rules still to come, so the site's "Integrated Tourism Complex only" wording is out of date [Likely — S14; Certain that the wording is still there — S6]. The weakest part of this research remains the same: almost no written reviews by Omani users of property apps exist online, so the user voice here is mostly Omani newspapers, expat guides and one tested round with five testers on demo data, not interviews.

How to read the tags: **[Certain]** = a page I fetched and read, or a file in this repo. **[Likely]** = a search-result snippet I could not open, or a source older than two years. **[reasoning]** = my own judgement with no source. Source numbers (S1…) are listed at the end.

---

## 1. What changed since 7 Sep 2026

**Confirmed**
- Deposit and fake-ad fraud is the main fear in Oman, not just in the Gulf generally. Two Oman Observer pieces I read in full describe fake rental ads with attractive photos and low prices, a "reservation deposit" demanded up front, and an unregistered "agent" who skims rent from both landlord and tenant by avoiding a written, registered contract [Certain — S9, S10].
- Buyers want to know they are dealing with a licensed broker. The press advice is "work only with licensed brokers or established agencies, and verify ownership documents and licences" [Certain — S9], and unlicensed brokering carries up to six months in jail or an RO 3,000 fine [Likely — S22].
- Stale and fake listings are what portal users hate most; Bayut's own answer is a verification badge that runs out after 30 days on rentals and 45 on sales and shows its date [Likely — S16, S17].
- The phone is the main device, and the Arabic version reads as built for Oman — the testing round already overturned the old fear that "no app" and "flipped Arabic" were weaknesses [Certain — S7].

**Wrong or out of date in the old file**
- "Foreign buyers can only own inside Integrated Tourism Complexes." The new Registry Law (Royal Decree 56/2026) extends ownership beyond them, subject to executive regulations not yet published; a separate September 2026 regulation covers economic zones; a new residency rule lets foreign owners of registered units get residence [Likely — S14]. One September 2026 investor guide still says foreign ownership "remains tied to authorised locations and project types" [Certain — S12]. So the honest wording is "the rules are changing; check before you buy", not "ITC only".
- "WhatsApp button: not built." It is built, beside the enquiry form, for verified numbers [Certain — S3]. What is missing is a pre-filled message saying which listing the buyer means [Certain — S3, `ContactButtons.tsx` line 40].
- "Photos, edit, withdraw, saved-search alerts, phone version: not built." All are built now [Certain — S1, `messages/en.json` lines 1457-1547].
- The old file's third persona was the site's own admin. That is the owner, not a user, and he has been dropped from the persona list. The two real user groups the old file missed — **renters** and **private landlords** — are added.

**New**
- Renters ask practical questions the listing page does not answer: are electricity and water included, how many months' deposit, how many months up front [Likely — S19, S20, S21].
- Every rental contract in Muscat must be registered with the municipality (the landlord pays a 3% fee), and only a registered contract can be taken to court [Likely — S18]. The skimming fraud in S10 works precisely by avoiding this [Certain — S10].
- Off-plan buyers are now told by the Ministry to check the developer licence, project licence, escrow account and advertising permit before paying [Certain — S13].
- A Muscat service, Doorly, exists because "many brokers didn't respond, and the ones who did offered properties that were too expensive or in areas I didn't want" [Certain — S11].
- A competitor report dated today is in the repo and its list of missing features matches this research closely [Certain — S8].

---

## 2. Who the users are

About 57% of Oman's 5.4 million people are Omani and 43% are expatriates (June 2026) [Likely — S23], so the site needs both a strong Arabic side and an English side that newcomers can trust. 3.66 million social-media identities were counted in Oct 2026 [Likely — S24]; I found no published figure for WhatsApp use in Oman, so "WhatsApp-first" below rests on press reports of scams running through WhatsApp and on the repo's own owner listing design, not on a usage statistic [Likely — S28; reasoning].

### Persona A — Ahmed, the Omani buyer and investor (Arabic first)
- **Goal:** check whether an asking price or a yield is sane before he talks to any agent; justify the decision to his family and his bank [Certain — S7, buyer testers' own words].
- **Context:** Muscat, comparing two or three areas; prices rose sharply in 2026 (the national index was up 22.7% year on year in Q2), so he worries about overpaying at launch prices [Likely — S8; Certain — S12: "Paying an inflated launch price can therefore cost an investor money even when the building arrives exactly as promised"].
- **Device and language:** phone first, Arabic, numbers in Western digits [Certain — S7].
- **What would make him leave:** numbers that contradict each other (the 6.5% vs 9.1% yield found in testing), or every number wearing the same low-confidence label [Certain — S7].
- **Evidence strength:** good — two tested buyer personas plus press [Certain].

### Persona B — Sara, the newly arrived expat renter (English)
- **Goal:** a safe, fairly priced flat within a few weeks of arriving, without losing a deposit to a fake ad [Certain — S9].
- **Context:** budget roughly OMR 250-350 for a one-bedroom or 500-800 for a family home; utilities often extra at OMR 30-80 a month; 1-2 months' deposit; landlords sometimes ask for several months up front [Likely — S19, S20, S21]. She has never heard of municipality contract registration [reasoning].
- **Device and language:** phone, English; she will contact by WhatsApp because that is what every listing elsewhere offers [reasoning].
- **What would make her leave:** a listing that turns out to be gone; being asked to pay before viewing; not being able to tell what the rent really includes [Certain — S9; Likely — S20].
- **Evidence strength:** medium — guides and press; no Oman renter reviews found. An expat forum thread on scams I read contained no actual stories, and one poster said they had "not heard of such scams" (thread about seven years old) [Certain — S25]. So the fear is well documented in the press but not in renters' own words.

### Persona C — Fatima, the small agency owner (Arabic and English)
- **Goal:** more serious enquiries without paying for portal boosts that produce nothing [Likely — research of 7 Sep, C9, C18, C20].
- **Context:** licensed, 3-5 staff, already on dubizzle and Bayut; competes with unlicensed middlemen who undercut her [Certain — S10]. Her licence is her strongest selling point and the site already asks for it at sign-up but never shows it [Certain — S5].
- **Device and language:** phone for enquiries, laptop for listing [Certain — S7].
- **What would make her leave:** enquiries she cannot tell apart ("which property is this WhatsApp about?") [reasoning]; enquiry emails that never arrive while email is switched off [Certain — S1].
- **Evidence strength:** medium — two tested agency personas; no Omani agency interviewed.

### Persona D — Khalid, the private landlord (Arabic)
- **Goal:** let one or two flats directly, without a middleman taking a cut [Certain — S10 describes exactly this skim].
- **Context:** must prove his Omani mobile by text code before listing; capped at 3 live listings [Certain — S1, `messages/en.json` line 1375]. Text codes to Oman travel a "grey route", so delivery is not guaranteed [Certain — `docs/decisions/ads-stats-and-services.md` line 97].
- **What would make him leave:** the code never arriving; his number being shown publicly and receiving spam [Certain that the number is public — `messages/en.json` line 1085; reasoning on spam].
- **Evidence strength:** thin — this persona is mostly **[reasoning]** built on the product design and one press article.

### Persona E — Daniel, the foreign buyer abroad (English)
- **Goal:** buy a home or holiday home that also gives him residence, under the 2026 rules [Likely — S14].
- **Context:** cannot visit easily; relies on photos, floor plans and the developer's paperwork; the Ministry tells buyers to check developer and project licences and escrow before paying [Certain — S13].
- **What would make him leave:** wording that is out of date (the site's "ITC only" line) or that overpromises eligibility the law has not yet confirmed [Certain — S6; Likely — S14].
- **Evidence strength:** medium on the rules, thin on the person — no foreign-buyer reviews found [reasoning].

---

## 3. Wishlist, ranked (Kano)

"Built?" was checked against the code today. Evidence column gives the source; strength follows the tag.

### Must-have — they leave without it

| # | What they want | Why | Evidence | Built? |
|---|---|---|---|---|
| M1 | A plain "never pay before you have viewed and have a written contract" note right where they call, WhatsApp or enquire | The documented Oman fraud is exactly a deposit sent before viewing | S9 [Certain], S10 [Certain], S28 [Likely]; prior art: [Vinted chat banner](https://mobbin.com/screens/8f285373-8dd8-46dc-afab-d76e482f88d1), [GetYourGuide "will never request payment"](https://mobbin.com/screens/4b2a8cc4-4142-4e34-8fa6-77a7a8539481) | **No** — the enquiry copy and contact card say nothing about payment [Certain — S2, S3] |
| M2 | See who they are dealing with: the agency's licence number on every listing, a "licence checked" mark, and a page with all that agency's live listings | Press advice is to deal only with licensed brokers; unlicensed brokering is a crime | S9 [Certain], S22 [Likely], S8 #1 and #5 [Certain as repo doc]; prior art: [Redfin agent page with licence number](https://mobbin.com/screens/3fb90746-bc46-4094-bfd0-fb453a34bdc0), [Angi "Unlicensed contractor" label and approval checklist](https://mobbin.com/screens/2d683f93-6585-448b-a91e-484360a39498) | **No** — licence is collected at sign-up and shown only in the agency's own and the admin's screens [Certain — S5] |
| M3 | Know a listing is still available: "listed on" / "last confirmed" date shown, and listings that quietly lapse unless the agency or owner re-confirms | "Ghost" listings are the most repeated portal complaint; Bayut's badge expires after 30/45 days | S16 [Likely], S17 [Likely] | **No** — the listing table has an expiry date column that nothing uses, and the public page shows no date [Certain — S4] |
| M4 | Foreign-ownership wording that matches the 2026 law, says plainly what is still pending, and is dated | Out-of-date legal advice breaks the honesty promise for a key audience | S14 [Likely], S12 [Certain], S8 #2 | **No** — still "Integrated Tourism Complex … may be eligible" [Certain — S6]. Small copy change, but needs a legal check |
| M5 | Investment numbers on a listing that agree with the area page | Testing's top bug | S7 [Certain] | **Likely yes** — the listing's own floor area now feeds the sum (`valuations.ts` line 50) [Likely — I did not re-run the test] |
| M6 | Photos on listings, and agencies able to edit, withdraw, mark sold | Testing's P1s | S7 [Certain] | **Yes** [Certain — S1 rule 8; `messages/en.json` lines 1457-1547] |

### Expected — they assume it is there

| # | What they want | Why | Evidence | Built? |
|---|---|---|---|---|
| E1 | WhatsApp that opens with the listing's name and reference already typed | Agencies get many chats; a bare "Hi" cannot be matched to a property | [reasoning]; WhatsApp as the scam channel: S28 [Likely] | **Half** — button exists, message is empty [Certain — S3] |
| E2 | Rental details renters ask first: bills included or not, deposit (months), payment (months up front / cheques), furnished, available from | These decide whether a rent is really affordable | S19, S20, S21 [Likely] | **Furnished only** [Certain — `prisma/schema.prisma` line 236] |
| E3 | Alert emails for saved searches, and enquiry emails to agencies | Basic portal behaviour | S1 [Certain] | **Built, switched off** until an email service is bought [Certain — S1] |
| E4 | Real figures, not only sample data, on the market pages | Testers would not act on uniform "AI estimated" numbers | S7 [Certain], S8 #3 | **Machinery built; data entry is the owner's job** [Certain — `docs/decisions/official-data-sources.md`] |
| E5 | More areas (Seeb, Sohar, Nizwa), and land | Competitors cover all of Oman; land is a big share of deals | S8 #6 [Certain as repo doc; Likely underneath] | **No** — 11 areas [Certain — S8] |
| E6 | A way to report a suspicious listing | Classifieds' own help centres have fraud-reporting sections | S27 [Likely] | **No** — no "report this listing" text exists [Certain — `messages/en.json` search] |

### Delighter — they tell a friend

| # | What they want | Why | Evidence | Built? |
|---|---|---|---|---|
| D1 | Watch an area: "Al Mouj this month — rent up 2%, 3 new listings" on return visits | A reason to come back tomorrow; nothing in the app gives one today | S7 synthesis [Certain]; prior art: [Opendoor "latest trends in your area"](https://mobbin.com/screens/61d2f51d-f941-4581-9a32-e5f459f64cf9), [Redfin feed with saved-search prompt](https://mobbin.com/screens/c8e13cf0-3d47-4ab3-828f-cadb812ba6b0) | **No** |
| D2 | "After you agree" guide: register the contract with the municipality (landlord pays 3%), keep the receipt, what the deposit covers | Registration is what protects a tenant in court; the skimming fraud depends on skipping it | S18 [Likely], S10 [Certain] | **No** |
| D3 | "Tell us what you want" — one request (area, budget, type) sent to approved agencies | Buyers say brokers ignore them or send the wrong homes | S11 [Certain] | **No** |
| D4 | Off-plan project pages showing developer licence, project licence, escrow bank, advertising permit | The Ministry tells buyers to check these before paying | S13 [Certain], S12 [Certain] | **No** |
| D5 | A home-value estimate with a range | Bayut (UAE) and the Ministry/Oman Real pilot are moving here | S8 #4 | **No** — and should wait for real sale data [Certain — S8 traps] |
| D6 | The AI analyst answering from labelled figures | Grounded answers are the trust story | S1 [Certain] | **Built, switched off** until the AI key is set [Certain — S1] |

---

## 4. What they will ask to change in the first month

| # | Who | What they'll say | Where it lands | Why I expect it |
|---|---|---|---|---|
| 1 | Renter | "Does this rent include electricity and water? How many months do I pay up front?" | Listing page, enquiry form | S20, S21 [Likely] |
| 2 | Agency | "I got a WhatsApp saying 'is it available?' — which property?" | Contact card on the listing page | [reasoning]; S3 [Certain] |
| 3 | Agency | "Show my licence number — it's what separates me from the illegal brokers." | Agency profile, listing contact card | S10 [Certain], S5 [Certain] |
| 4 | Foreign buyer | "You say tourism complexes only — the law changed in May." | Listing ownership badge, area pages | S14 [Likely], S6 [Certain] |
| 5 | Renter / buyer | "This flat was already rented when I called." | Listing page | S17 [Likely]; S4 [Certain] |
| 6 | Agency, buyer | "I never got the email." | Saved searches, agency enquiry inbox | Dormant email [Certain — S1] |
| 7 | Private landlord | "The text code never came." | Verify-phone page | Grey-route SMS [Certain — decision doc line 97] |
| 8 | Buyer | "Where are Seeb, Sohar, Nizwa? Where is land?" | Market page, area picker | S8 #6 |
| 9 | Buyer | "Everything says 'Sample data' — is any of this real?" | Market pages, home page | S7 [Certain]; until the owner loads official figures |
| 10 | Agency | "How much is Premium? Can I pay online?" | List-with-us, agency workspace | Upgrade is by hand; no gateway keys [Certain — `messages/en.json` line 980; S1] |

---

## 5. Three questions only real users can answer

1. **Where does a home search in Oman actually start today?** On a portal, in WhatsApp and Instagram groups, through a friend, or on the street board — and would people move to a website for the first look? (Nothing online answers this for Oman; S11 hints at frustration with brokers but not at where people begin.) [reasoning]
2. **Does a licence number or a "licence checked" mark change who they contact?** Do Omani renters and buyers even know brokers must be licensed, and would they choose a licensed agency over a cheaper direct offer? [reasoning; the press says they should — S9]
3. **Which numbers do they trust enough to act on?** Is a governorate-level official index, a "Sample data" badge, or an agent's asking price the figure they repeat to family and bank — and does "AI estimated" read as honest or as useless? [Certain that testers distrusted the uniform badge — S7; unknown how real users react to the new labels]

---

## 6. Critic's pass — gaps I looked for and what I did about them

- **Persona with least evidence:** the private landlord (D). I found one press article on middlemen skimming landlords (S10) and nothing in landlords' own words. Left marked **[reasoning]**.
- **Products not looked at:** Mawa, Aqari and the new Oman Real Estate Association platform were not re-checked; I rely on today's competitor report (S8). No YouTube walkthrough of an Oman property app was analysed (Higgsfield video analysis not run) — a gap for the next round.
- **Claims resting on my own knowledge:** that agencies struggle to match WhatsApp chats to listings, and that newcomers do not know about contract registration. Both tagged **[reasoning]**.
- **Sources older than two years:** Oman Observer scam pieces (2025, fetched) are within range; the "months up front" forum post is old and tagged Likely.
- **Could not fetch (snippet only):** muscatdaily.com (403), business-standard.com (403), bayut.com and trustpilot.com (not attempted, snippet only), DataReportal, Times of Oman.

---

## 7. Hand-off

**Spec next (not built, not in an existing spec, needs no payments):**
1. **M2 — "Who you are dealing with":** show each agency's licence number and an admin "licence checked" mark on its listings, plus a simple public page listing that agency's live properties.
2. **M3 — "Still available?":** show when each listing was listed and last confirmed, ask agencies and owners to re-confirm every 30 days, and hide listings that are not re-confirmed.
3. **M1 + E1 + E6 — "Safe at the moment of contact":** a short "never pay before viewing and a written contract" note beside the call, WhatsApp and enquiry buttons, a WhatsApp message pre-filled with the listing's name and reference, and a "report this listing" button that drops into the admin review queue.

**Quick fix, no spec needed but needs a legal eye:** M4, the foreign-ownership wording.

**`ui-designer` should see:** the listing contact card (M1, M2, E1, E6 all land on it), the listing freshness line and the agency's re-confirm prompt (M3), the public agency page (M2), and the rental-details block (E2).

---

## 8. Sources

| # | What it supports | Type | Confidence | Source | Date |
|---|---|---|---|---|---|
| S1 | What is built and what is switched off (email, alerts, SMS, payments, AI key, photos rule) | repo doc | Certain | `Oman-Housing-/docs/CONVENTIONS.md` lines 17-29, 77-90, 187-266, 273-310 | read 28 Nov 2026 |
| S2 | Enquiry copy has no payment or safety warning | repo | Certain | `Oman-Housing-/messages/en.json` lines 925-955 | 28 Nov 2026 |
| S3 | WhatsApp button exists, opens with no message | repo | Certain | `Oman-Housing-/src/components/marketplace/ContactButtons.tsx` lines 39-46 | 28 Nov 2026 |
| S4 | Listing expiry column exists, unused; public page shows no date | repo | Certain | `Oman-Housing-/prisma/schema.prisma` lines 290-291; no use in `src/lib`; `properties/[id]/page.tsx` | 28 Nov 2026 |
| S5 | Agency licence collected, not on public pages | repo | Certain | `prisma/schema.prisma` line 424; used only in agency/admin/sign-up files | 28 Nov 2026 |
| S6 | ITC-only ownership wording | repo | Certain | `messages/en.json` lines 162, 208-209 | 28 Nov 2026 |
| S7 | Five-persona test round and synthesis | repo doc | Certain | `Oman-Housing-/docs/user-testing/report.md` | 7-10 Sep 2026 |
| S8 | Competitor report (features missing, NCSI index, Oman Real pilot, traps) | repo doc | Certain that it says so; its web claims Likely | `Oman-Housing-/docs/competitors/competitor-report-2026-11-28.md` | 28 Nov 2026 |
| S9 | Fake rental ads, reservation deposits, "never send money before you have personally inspected the property" | fetched page | Certain | [Oman Observer — Beware of real estate scams](https://www.omanobserver.om/ampArticle/1173246) | 9 Jul 2025 |
| S10 | Unregistered "agent" skimming rent by avoiding registered contracts | fetched page | Certain | [Oman Observer — The rental fraud plaguing Oman's property market](https://www.omanobserver.om/ampArticle/1174056) | 26 Jul 2025 |
| S11 | Brokers not responding; Doorly request model | fetched page | Certain | [Oman Observer — Doorly](https://www.omanobserver.om/article/1169434/features/lifestyle/real-estate-challenges-in-oman-and-the-rise-of-tech-driven-solutions-like-doorly) | 22 Apr 2025 |
| S12 | Muscat buyer pitfalls: title, off-plan, launch prices, foreign ownership "tied to authorised locations" | fetched page | Certain | [Sands of Wealth — Muscat risks and pitfalls](https://sandsofwealth.com/blogs/news/muscat-risks-pitfalls) | updated 21 Sep 2026 |
| S13 | Developer licence, project licence, escrow, advertising permit; buyers told to check | fetched page | Certain | [Zawya — Oman reinforces property market rules](https://www.zawya.com/en/economy/gcc/oman-reinforces-property-market-rules-409553) | mid-2026 |
| S14 | Registry Law RD 56/2026 in force 18 May 2026; executive rules pending; economic-zone regulation 81/2026; residency decision 87/2026 | search snippets | Likely | [LexisNexis](https://www.lexisnexis.com/blogs/ae-legal/b/insights/posts/oman-new-real-estate-registry-law-comes-into-force) · [Trowers](https://www.trowers.com/insights/2026/july/oman-new-real-estate-register-law) · [IMI Daily](https://www.imidaily.com/mena/oman-opens-its-real-estate-market-to-foreigners-adds-sponsor-free-owners-residence-permit/) · [Zawya residency](https://www.zawya.com/en/economy/gcc/oman-amends-foreign-residency-regulations-to-ease-rules-for-property-owners-and-investors-tobgy3o4) | 2026 |
| S15 | "What foreign buyers get wrong about Oman's new property rules" | could not fetch (403) — title only | Likely (title) | [Muscat Daily](https://www.muscatdaily.com/2026/08/19/what-foreign-buyers-get-wrong-about-omans-new-property-rules/) | 19 Aug 2026 |
| S16 | Bayut Checked/TruCheck: documents + on-site photos, valid 30 days rent / 45 sale, dated | search snippet | Likely | [Bayut — TruCheck](https://www.bayut.com/mybayut/trucheck-bayut-uae) | n/d |
| S17 | Reviewers: reported fake listings stay up; "most of the properties listed are fake" | search snippet | Likely | [Trustpilot — Bayut](https://de.trustpilot.com/review/bayut.com) | n/d |
| S18 | Muscat tenancy registration, 3% landlord fee, Baladiyeti renewal, needed for disputes, fines | search snippets | Likely | [Zawya — registering rent contracts](https://zawya.com/en/world/middle-east/registering-rent-contracts-in-oman-consequences-for-non-compliance-vxkz7doh) · [Oman Observer — register to protect rights](https://www.omanobserver.om/article/1123943/oman/register-rental-agreement-to-protect-rights) | 2024-2025 |
| S19 | Renting documents; deposit 1-2 months | search snippet | Likely | [Expat Exchange — How to rent a home in Oman](https://www.expatexchange.com/ctryguide/18343/210/Oman/How-to-Rent-a-Home-in-Oman) | n/d |
| S20 | Utilities usually extra (OMR 30-80/month); some ads include them; rent ranges | search snippet | Likely | [expat.com — Accommodation in Muscat](https://www.expat.com/en/guide/middle-east/oman/19058-accommodation-in-muscat.html) | 2025 |
| S21 | Landlords asking 6-12 months up front (negotiable) | search snippet, old | Likely | [expat.com forum — rent a flat in Muscat](https://www.expat.com/en/forum/middle-east/oman/muscat/100535-rent-a-flat-or-a-house-in-muscat.html) | old |
| S22 | Broker licensing via Ministry of Housing; 190+ firms registered by June 2026; RO 3,000 / 6 months | search snippets | Likely | [Times of Oman — regulations](https://timesofoman.com/article/174814-oman-strengthens-real-estate-regulations-to-boost-investor-confidence) · [Oman Observer — unlicensed brokers](https://www.omanobserver.om/article/76517/Front%20Stories/unlicensed-realty-brokers-to-get-6-months-jail-ro3000-fine) | 2026 / older |
| S23 | Population June 2026: 56.75% Omani, 43.25% expatriate | search snippet | Likely | [Times of Oman — population](https://timesofoman.com/article/175478-total-population-of-oman-exceeds-53-million) | 2026 |
| S24 | 3.66m social-media identities, Oct 2026; no WhatsApp figure found | search snippet | Likely | [DataReportal — Digital 2027: Oman](https://datareportal.com/reports/digital-2027-oman) | Oct 2026 |
| S25 | Expat forum scams thread has no concrete stories | fetched page | Certain | [expat.com — accommodation scams in Oman](https://www.expat.com/en/forum/middle-east/oman/845678-accommodation-in-oman-scams-you-should-look-out-for.html) | ~7 years old |
| S26 | Prior art: licence on agent page, unlicensed label, safety banners, area-trend feed | Mobbin screens | Certain (seen) | Redfin, Angi, Vinted, GetYourGuide, Opendoor, Redfin feed — links in §3 | — |
| S27 | (kept from 7 Sep) dubizzle Oman fraud help category | search snippet | Likely | [dubizzle Oman help](https://help.dubizzle.com.om/hc/en-us/categories/4406242955791-Fraud-Reporting-Security-Tips) | n/d |
| S28 | Fraudsters operate mainly through WhatsApp and avoid meeting | search snippet | Likely | [Oman Observer — scammers target online buyers](https://www.omanobserver.om/ampArticle/1189344) | 2026 |

**Claim count in this file** (counted by tagged lines, legend and source table left out, so lines holding two tags count once): about 55 lines tagged [Certain] (repo files or pages I read in full), about 24 tagged [Likely] (search snippets or old sources), about 12 tagged [reasoning].

---

## History

- **7 Sep 2026** — first version: three personas (buyer, agency, admin), 46 sources, mostly UAE/US snippets; Oman legal and behaviour claims largely unsourced.
- **10 Sep 2026** — `report.md` synthesis reconciled the research with five-persona testing (phone and Arabic stronger than predicted; photos and editing missing).
- **28 Nov 2026** — this refresh: five personas (added renter, private landlord, foreign buyer; dropped admin); Oman-sourced fraud evidence fetched; foreign-ownership facts updated for the 2026 law; wishlist re-checked against the code.
