# C05 — Supplier competition and purchasing lab
2026-12-19 | Candidate reference model, not integrated gameplay.

Run `node supplier-purchasing-lab.cjs` in this folder. 34 independent assertions passed on these function definitions and existing catalog before commit. Prior economy lab remains unchanged (47 checks). No Unity tests executed.

Three fictional supplier profiles: Local Express (110% cost + $1.50 freight, 20 min lead, 98% on-time), Regional Wholesale (100% + $2, 45 min, 94%), Bulk Direct (88% + $4.50, 120 min, 88%, min 12). Minutes are simulated business minutes. Delay roll is an injected deterministic test input; actual seeded RNG integration pending. Full refund before delivery is a provisional design choice. No real supplier quotes claimed.

## Executed apple-order quotes
| Quantity | Local | Regional | Bulk |
|---:|---:|---:|---:|
| 6 | $9.42 | $9.20 | Below minimum |
| 24 | $33.18 | $30.80 | $29.94 |
| 60 | $80.70 | $74.00 | $68.10 |

## Verified behavior
Manual leaves purchasing with player. Balanced estimates cost plus delay risk; Economy minimizes landed cost within deadline; Urgent minimizes worst-case lead. Automated choices respect cash reserve, capacity, minimum quantity and deadline. Selection does not spend money; actual order revalidates budget/space. Pay once, reserve incoming shelf capacity, prevent sales of undelivered stock, handle delayed delivery exactly once. Pre-delivery cancellation refunds once. FIFO landed cost allocates every freight cent; selling recognizes cost once. Cash and inventory/in-transit identities tested; JSON serialization retains pending order state.

Keep phone UI simple: existing Restock action stays; optional purchasing Details shows supplier, total cost and estimated arrival; ? explains cost/speed tradeoff. Default Balanced when delegation is enabled; Manual/Economy/Urgent optional, no extra main button. Warehouse, partial deliveries, spoilage, actual staff transport, offline orders and Unity save migration not implemented here. Full source is still outstanding in visible handoff folder. Adapt to C# after cents migration and complete baseline verification; no art, UI files or APK changed.
