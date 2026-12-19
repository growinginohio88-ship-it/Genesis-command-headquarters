# C06 — Company competition reference lab
2026-12-19 | Isolated executable reference model; not integrated into Unity.

Run `node company-competition-lab.cjs`. 33 assertions executed and passed on the same function definitions and shared catalog/wage data. The earlier 128 checks across the other three labs are unchanged, not rerun here.

Persistent companies own independent stores, locations, SKU inventory, staff and reputation. Shared location/SKU demand is allocated deterministically according to reputation and price/service policy; no fabricated duplicate customers. Store sales are limited by actual inventory and capacity, purchases use available corporate cash and set aside liabilities and overhead, and daily payroll/overhead use the earlier wage basis. Unpaid expenses remain liabilities; a cashless company with debt and no stock closes as distressed. Net asset ranking = cash + modeled store asset value + inventory cost − liabilities; sales and profit rank on up to 30 days of recorded performance. Store count is also available. Net assets are a provisional valuation floor, not an earnings-multiple valuation. Acquisition requires approval and sufficient cash, rejects unresolved seller liabilities, transfers each store and target cash once, and excludes the acquired entity from trading. Acquisition payment exits to former owners. No duplicated revenue. All companies use same rules, no player-only multiplier. Market demand is an input; price policy, operating costs, fixtures and customer capacity assumptions require calibration. No autonomous strategic expansion yet; AI decisions beyond policy need a separate layer. No actual offline simulation, multi-SKU store, goodwill pricing, debt recovery or real Unity save migration yet.

## Executed scenario (7 business days)
| Company | Net assets | Recorded sales | Operating profit | Open stores | Status |
|---|---:|---:|---:|---:|---|
| Town Market | $746.47 | $1442.07 | $246.47 | 1 | active |
| Baron Retail | $702.77 | $1518.37 | $202.77 | 2 | active |
| Grand Goods | $-18.93 | $52.67 | $-318.93 | 0 | distressed |

Scenario began with two owner-operated competitors and one overstaffed premium rival. Two owner-run businesses remain viable, while the overstaffed rival closes under actual operating costs. Player opens an independent second location with no local demand on the last test day, so it incurs overhead with no sales. This is a deliberate adverse scenario, not a forecast of ordinary game pacing. Acquisition, deterministic JSON save/restore, finite shared demand, store isolation, liability and rank tests pass. Rankings UI proposal: one compact company card with rank, stores, sales and profit; existing Town/More page only, optional Details, no additional dock button. Actual C# integration requires complete Muse source, shared ledger and cents migration. No production UI/art/build files modified.
