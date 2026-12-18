# The Monday Gap #3: the NVDA pool on Monad, 4 to 7 December 2026

**Script:** `apps/web/scripts/research/monday-gap.mjs`, the same as [#1](monday-gap.md), with the window set by flags:

```bash
node apps/web/scripts/research/monday-gap.mjs --from 2026-12-04T21:00:00Z --to 2026-12-07T18:00:00Z --open 2026-12-07T14:30:00Z
```

**Window:** Friday 4 December's close, 16:00 ET, to Monday 7 December. The pool and the feed are the same as #1.

**Swaps:** 51,694.
- The event reports the swapper's side: checked on every swap that moved the price, 51,693 agree, 0 disagree.
- Every swap paid the pool's 0.01% fee.

**Method:** the same as #1. Each swap's side for the liquidity providers is valued two ways:
- at Chainlink's next print after the swap;
- at the first print after Monday's open: $129.16, observed 14:30:23 UTC.

## Result

| Phase (ET) | Swaps | Volume | Fees | LPs, at the next print | LPs, at the open |
|---|---:|---:|---:|---:|---:|
| Fri 16:00 to 19:59, after the close, feed still printing | 5,291 | $403,743 | $40 | −$74 | −$712 |
| Fri 19:59 to Sun 20:00, the weekend, feed frozen for 48.0 h | 27,172 | $1,695,591 | $170 | +$58 | +$675 |
| Sun 20:00 to Mon 09:30, feed back, before the open | 10,841 | $805,938 | $81 | +$36 | −$675 |
| **Friday's close to Monday's open** | **43,304** | **$2,905,272** | **$291** | **+$20** | **−$713** |

- **The freeze:**
  - The feed froze at $134.05 on Friday at 19:59 ET and reopened at $137.49 on Sunday at 20:00 ET, 2.6% higher.
  - The pool's last price before the reopen was $137.87, 0.3% away.
- **The weekend ran hot.**
  - It was the busiest frozen weekend of the three: $1,695,591 traded while the feed said nothing.
  - The pool rose as far as 7.50% above the frozen print: $144.11 against $134.05, on Sunday at 15:09 ET. It came back before the reopen.
  - The LPs still came out ahead over the weekend: +$58 at the next print.
- **No jump.** While the feed was printing, the pool was never more than 1.63% from its latest print.
  - It passed 1% three times, all within 12 seconds on Friday at 16:46 ET.
  - After Sunday's reopen, it stayed within 0.73%.
- **Monday opened lower.**
  - The first print after the open was $129.16, 6.1% below Sunday's reopen.
  - On net, the LPs bought 184 wNVDAx before the open as the price fell. That's most of the −$713 at the open; no pricing rule prevents it.
- **At the next print, the LPs came out ahead:** +$20, after earning $291 in fees.

## UnisonHook's frozen band against this weekend

[UnisonHook](../HOOK.md)'s rule 2 was held against the pool's own path, swap by swap, with NVDA's settings: a 1% floor, widening with √time to 7.26% at 48 hours. The rule applies once the last print is over 65 minutes old.

- **Under the band:** 25,414 swaps came while the band applied.
- **Refused:** the rule would have refused 142 of them ($7,356 of volume), the swaps that left the pool outside the band and further from the print than before.
- **The furthest:** Sunday at 15:09 ET, when the pool sat 7.50% above the print and the band, 43.2 hours in, was 6.88% wide.

The weekend market keeps trading under the band, just not arbitrarily far from the last price. On the same terms, #1's weekend would have had 48 swaps refused, and #2's none.

This counts what the rule would have refused on the path that happened. It doesn't model the path the hook would have caused.

## What it means

**Three weekends, three outcomes:**
- **#1:** a 21% pre-market jump cost the LPs $3,527 in eleven minutes.
- **#2:** a quiet holiday weekend; they earned their fees.
- **#3:** the busiest frozen weekend so far. The pool overshot the frozen price by 7.50%, and the next print still left the LPs slightly ahead.

Held against all three paths, the hook's band would have refused 190 of the 59,314 swaps made while the feed was frozen (0.3%).

## Limits

- One pool.
- **"Next print" counts only what the next official observation revealed.** See [#1](monday-gap.md) for the rest of the method's limits.
- **The band count is static:** it reads the path that happened, not the one the hook would have caused.
