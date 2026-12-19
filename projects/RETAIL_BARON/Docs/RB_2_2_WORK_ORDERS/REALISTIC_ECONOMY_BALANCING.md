# RB-C05-BAL — Realistic retail economy and progression balance
Genesis Entertainment | 2026-12-19 | CEO-directed requirement; open; GPT code/balance scope.
Applies to C05 (economics), C06 (company valuation) and C07 (progression). Art/scene changes are out of scope. Do not reprice the incomplete source baseline; integrate Muse 2.1 first. This is a proposed balance profile, not released game values.

## Governing standard
Make familiar goods, wages, suppliers, fixtures, operating expenses, company valuations and profit believable in modern US dollars. Accelerate game time and progression, not arbitrary dollar inflation. Keep the five-button phone UI, simple words, sensible defaults, optional ? help and expandable Details. A child can play without doing accounting. An experienced player can inspect actual costs and adjust business policy. Offline remains offline, with existing eight-hour cap and 50% efficiency unless CEO approves a change.

## Actual baseline reviewed
WO5 Prototype 2.1 Assets/_Project/Data/Economy.asset and Scripts/Simulation/EconomyDefaults.cs agree on 23 products. Prices are whole-dollar ints and broadly follow ~50% gross margin. Starting cash $200, cashier hire $220, stocker hire $550; expansion 750/2,800/9,500/28,000; fixtures commonly $55-$75. Existing wage model has hire upgrades but no recurring payroll. These values were prototype pacing numbers, not a realistic economic benchmark. Do not just slash retail prices while leaving all progression costs/goal rewards, combo bonuses, customer basket sizes and traffic unchanged.

## Reference data
- BLS Average Retail Food and Energy Prices (U.S. and Midwest), November 2026: US average dry pasta $1.398/lb, white bread $1.875/lb, romaine $3.750/lb, strawberries $3.526/12 oz, ice cream $5.744/half gallon, natural cheddar $5.783/lb. https://www.bls.gov/regions/mid-atlantic/data/averageretailfoodandenergyprices_usandmidwest_table.htm
- BLS Food and Beverage Stores NAICS 445, 2025 median hourly wages: cashier $16.45, stock clerk $17.25, first-line retail supervisor $24.09. https://www.bls.gov/iag/tgs/iag445.htm
- FMI Food Industry Facts: 2025 food retailers average net profit 2.1%; average in-store supermarket transaction $49.06. These are established supermarket benchmarks, not mandatory targets for the starter shop or every department. https://www.fmi.org/our-research/food-industry-facts
All other target prices/costs below are provisional designer estimates, not individually verified retail quotes. Verify specifications/units, wholesale price and plausible ranges from current public US sources before freezing the catalog; no live internet dependency in game.

## Initial product balance table
Same product IDs and order as 2.1. Each sale unit is a stated package, not an unspecified crate. Wholesale target is a proposed landed acquisition cost, not a sourced supplier quote. Retail base prices are ordinary value-to-midrange examples, with premium where the SKU name implies it. Gross margin = (retail - landed cost)/retail. Candidate values are not yet applied to Unity data.

| ID | Sale unit | Current cost / retail | Candidate cost / retail |
|---|---|---:|---:|
| apples | 1 lb bag | 4 / 9 | 1.20 / 1.99 |
| greens | 1 lb romaine | 6 / 13 | 2.45 / 3.79 |
| berries | 12 oz berries | 8 / 17 | 2.35 / 3.79 |
| soda | 12 oz artisan bottle/can | 11 / 23 | 1.35 / 2.49 |
| cereal | 12-16 oz box | 13 / 27 | 2.80 / 4.49 |
| pasta | 1 lb box | 15 / 31 | 0.95 / 1.49 |
| bread | 1 lb loaf | 18 / 37 | 1.25 / 2.19 |
| pastry | single artisan pastry | 22 / 45 | 1.80 / 3.49 |
| cake | small whole layer cake | 26 / 53 | 13.00 / 21.99 |
| honey | 12 oz jar | 30 / 62 | 4.40 / 6.99 |
| nectar | 12 oz premium drink | 34 / 70 | 1.90 / 3.49 |
| cheese | 8 oz specialty truffle cheese | 40 / 82 | 6.40 / 9.99 |
| headphones | entry-level wireless pair | 24 / 49 | 30.00 / 44.99 |
| phone | unlocked budget smartphone | 38 / 79 | 115.00 / 149.99 |
| speaker | compact Bluetooth speaker | 30 / 62 | 25.00 / 39.99 |
| tire | one standard passenger touring tire | 28 / 58 | 80.00 / 109.99 |
| battery | standard automotive battery | 22 / 45 | 105.00 / 149.99 |
| oil | 5 qt motor oil | 14 / 29 | 19.00 / 27.99 |
| seedlings | one starter plant | 9 / 19 | 1.75 / 3.49 |
| tools | one hand garden tool | 17 / 35 | 8.00 / 13.99 |
| blooms | one small bouquet | 12 / 25 | 6.00 / 11.99 |
| icecream | half gallon tub | 12 / 26 | 3.85 / 5.79 |
| frostpeas | 12 oz bag | 6 / 14 | 0.95 / 1.69 |

## Payroll, costs and business scale
Proposed hourly wage bands: cashier $15–19 (default $16.50), stocker $16–21 (default $17.25), manager $22–32 (default $24.00). Training and seniority can increase productivity and wages, but no recurring staff charges before the employee is hired. Hire cost represents onboarding/training, not the lifetime wage. Display hourly wage and next payroll total; automate routine payroll with a warning before funds become insufficient. Allow staff reduction/reassignment with confirmation, owner operation and safe recovery; no sudden invisible charges or debt trap.
Use one explicit simulated business clock: wage = hourly rate × actual paid simulated work hours. Test time compression together with volume/basket size; do not charge an hour of wages for a few seconds of unrelated animation time. Offline payroll and sales use the same compatible operating period, efficiency and stock limits; apply exactly once. No fabricated income or bypass of protected cash for discretionary purchases.
Add modest rent/lease, utilities, spoilage/shrink, delivery fees, maintenance and advertising as identifiable costs. Start with a small owner-run premises and explicitly subsidized/used fixtures or starter capital sufficient for opening. Realistic reference costs differ between used, leased and new equipment (e.g., a commercial fridge is not a $75 new appliance). Scale costs by store tier, space, region and equipment type. Use documented US reference ranges and distinguish new vs used/lease before setting actual amounts. No real bills during setup unless disclosed. Acquisition valuations reflect net operating earnings, assets, liabilities and growth, rather than minutes since start. Tune larger stores via volume, product mix, efficiency and location demand; do not increase the price of a bag of apples merely because the store ranked up.

## Technical implementation
- Inspect whole-dollar fields, BagValue, PriceOf/MarginOf, events, UiKit.Money, serialized Economy asset/defaults, checkout combo/franchise multipliers, SaveData and all offline/goal paths before selecting exact fixed-point money representation (prefer integer cents with adequate range). Keep consistent units across all transactions; migrate old dollar saves once, preserve IDs/inventory/cash and reconcile existing goal totals. If interim whole-dollar support is necessary, use explicit larger package units rather than silently rounding $1.49 to $1.
- Account for revenue, cost of goods sold, payroll, rent/utilities, delivery/maintenance, advertising, depreciation only if modeled, one-time rewards and acquisitions separately. Net profit is revenue minus applicable costs; replacement value and potential item profit are not cash or earned net profit. Inventory costs recognized once, no double-deduction at checkout.
- Replace indiscriminate per-tier product price inflation with believable quality, demand, service or volume benefits. Combo rewards, if retained, are distinct bonus income rather than false customer receipt prices. Price ranges and demand response are department-specific. High-ticket goods sell less often and tie up inventory cash.
- Keep user-visible UI compact: Sales | Costs | Profit. Details expands stock, wages and overhead; ? explains what counts; manual vs automatic pricing and purchasing remain available, default fair market prices. Do not move approved controls or add a main button.

## Balance acceptance
1. Preserve 2.1 as regression profile and compare candidate on deterministic seeds. Verify asset and defaults agree, all 23 IDs, supported units and reasonable margins; no rounding/cents/migration errors.
2. Starter cash plus disclosed startup support buys a fixture and stock and permits opening and a first sale. A child can operate owner-run without touching advanced settings. Quick Layout, tutorial, save migration and initial 26-goal chain remain viable.
3. Test manual, balanced automation and high-growth strategies at every tier: per-session sales, basket, labor cost, stock costs, net earnings, refill budget, time to hire/expand, zero-stock recovery and 8h offline. No runaway profit, starvation, duplicate income or forced ads. Adjust traffic, basket quantities, clock, startup funding, progression costs and goal rewards together, not sticker prices alone.
4. Record before/after and explicit deviations from real-world benchmarks for fun. Keep early wins in minutes and substantial longer-term growth without imposing real-world waiting. Mature grocery net margins benchmark low single digits, but choose and justify playable margins by tier/mix rather than force a 2.1% target on every store.
5. No integration or build claim before complete Muse source and Unity/device validation. Work can proceed in isolated balance data/model/tests without altering Muse's assets or UI layout.
