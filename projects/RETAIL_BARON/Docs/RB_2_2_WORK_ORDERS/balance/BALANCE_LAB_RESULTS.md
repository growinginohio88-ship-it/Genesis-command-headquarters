# C05-BAL — executable economic balance laboratory
2026-12-19 | Candidate, isolated from Unity runtime.

Run `node realistic-economy-lab.cjs`. The exact function definitions and data were executed before committing; 47 assertions passed. These are independent model tests, NOT Unity gameplay tests. All amounts in outputs are integer cents.

The model covers all 23 WO5 SKUs, explicit sale units, realistic candidate retail and landed prices, wage rates, stock purchases/COGS, price-sensitive demand, protected cash for auto purchases, unpaid expenses and cash/inventory reconciliation. Payroll uses paid business minutes, not frames. Suggested clock (30 business minutes per real minute) is a tuning input, not integrated. The model assumes explicitly supplied units/hour and immediate replenishment; no simulated queues, deliveries, actual offline sales or employee pathing. Fixed overhead ($40/day for subsidized starter) is a provisional tuning assumption, not a quoted lease. It does not change the existing 8h/50% offline policy or save schema. Staff scenarios begin with hired staff; no onboarding cost included. A low-traffic staffed store intentionally loses money.

## Executed results (USD)
| Scenario | Sales | COGS | Payroll | Overhead | Operating profit | Unpaid expenses |
|---|---:|---:|---:|---:|---:|---:|---:|
| Owner-run starter | $583.68 | $365.60 | $0.00 | $40.00 | $178.08 | $0.00 |
| Same traffic, cashier+stocker | $583.68 | $365.60 | $270.00 | $40.00 | $-91.92 | $0.00 |
| Double traffic, cashier+stocker | $1167.36 | $731.20 | $270.00 | $40.00 | $126.16 | $0.00 |
| Electronics example | $2919.52 | $2040.00 | $132.00 | $60.00 | $687.52 | $0.00 |

Opening test: $200, one $55 starter fixture, six pounds of apples; 6 units sold, ending cash $149.74. This assumes used/subsidized fixture pricing. Capital purchases excluded from operating profit but reflected in cash. Unpaid expenses are exposed as a liability in this reference model, not silently forgiven; live game recovery policy is still open.

## Integration gate
Muse's complete 2.1 source is still not present on either remote or in the listed handoff folder. Actual WO5 StoreSimulation uses whole-dollar ProductDef costs, integer PriceOf/MarginOf, integer BagValue, restock/sale event amounts, combo-multiplied checkout revenue and offline margin estimates. Direct repricing alone would break pacing and accounting. Next: integrate complete baseline, audit all money and save paths, implement consistent cents migration and recurring payroll in engine, tune real traffic/baskets against this lab, distinguish bonus income from sales, then connect optional details UI. No Unity code, scene, art or APK changed in this increment.
