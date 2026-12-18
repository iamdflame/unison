# The Monday Gap #2: the NVDA pool on Monad, Thanksgiving, 27 to 30 November 2026

**Script:** `apps/web/scripts/research/monday-gap.mjs`, the same as [#1](monday-gap.md), with the window set by flags:

```bash
node apps/web/scripts/research/monday-gap.mjs --from 2026-11-27T18:00:00Z --to 2026-11-30T18:00:00Z --open 2026-11-30T14:30:00Z
```

**Window:** Friday 27 November's early close, 13:00 ET, after Thanksgiving, to Monday 30 November. The pool and the feed are the same as #1.

**Swaps:** 29,356. The event reports the swapper's side: checked on every swap that moved the price, 29,355 agree, 0 disagree. Every swap paid the pool's 0.01% fee.

**Method:** the same as #1. Each swap's side for the liquidity providers is valued two ways:
- at Chainlink's next print after the swap;
- at the first print after Monday's open: $148.75, observed 14:30:23 UTC.

## Result

| Phase (ET) | Swaps | Volume | Fees | LPs, at the next print | LPs, at the open |
|---|---:|---:|---:|---:|---:|
| Fri 13:00 to 16:46, after the close, feed still printing | 707 | $32,318 | $3 | −$7 | −$22 |
| Fri 16:46 to Sun 20:00, the weekend, feed frozen for 51.2 h | 13,415 | $800,804 | $80 | +$58 | +$141 |
| Sun 20:00 to Mon 09:30, feed back, before the open | 8,840 | $527,659 | $53 | +$31 | −$15 |
| **Friday's close to Monday's open** | **22,962** | **$1,360,781** | **$136** | **+$83** | **+$105** |

- **The freeze:**
  - The feed froze at $150.08 on Friday at 16:46 ET and reopened at $151.69 on Sunday at 20:00 ET, 1.1% higher.
  - The pool's last price before the reopen was $151.75, 0.04% away.
- **No jump.** While the feed was printing, the pool was never more than 1.68% from its latest print.
  - It passed 1% four times, all within 40 seconds on Sunday at 20:33 ET, just after the reopen.
  - The feed then moved toward the pool. The LPs gained $24 on the 183 swaps in that minute.
- **LPs came out ahead:** +$83 at the next print, after earning $136 in fees.

## What it means

**Two weekends, two outcomes:**
- **#1:** the pool's LPs lost $3,527 in eleven minutes of a 21% pre-market jump, 22 times what they earned in fees over the whole period.
- **#2:** nothing moved, and they earned their fees.

The cost is rare and concentrated in fast moves, so it takes many weekends to see. That's why the series runs every week.

**The next weekend:** [the Monday Gap #3](monday-gap-3.md), the busiest frozen weekend so far.

## Limits

- One pool.
- **"Next print" counts only what the next official observation revealed.** See [#1](monday-gap.md) for the rest of the method's limits.
