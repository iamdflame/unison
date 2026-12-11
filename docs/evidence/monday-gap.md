# The Monday Gap #1: the NVDA pool on Monad, 20 to 23 November 2026

> **Corrected 11 December 2026.** Friday evening's loss was first published as $60, and the close-to-open total as $3,905.
> - **The cause:** the script read Chainlink's rounds backwards from the newest and stopped after 5,000. Run on 29 November, it missed the prints from 16:00 to 16:37 ET on Friday, so swaps in those minutes were valued at a later print.
> - **The fix:** it now finds the window's first round by binary search.
> - **Corrected:** $32 and $3,877. The weekend ($30) and the jump ($3,527) are unchanged.

**Script:** `apps/web/scripts/research/monday-gap.mjs`. It is read-only, and its defaults reproduce every number on this page. `--out` saves the run; `--in` re-analyses a saved run without the chain.

**Data, all from Monad mainnet:**
- Every `Swap` event of the Uniswap v4 wNVDAx/USDC pool (PoolManager `0x188d586ddcf52439676ca21a244753fa19f9ea8e`, pool id `0xfec2b24d…fd088a88`) from Friday 20 November 21:00 UTC (16:00 ET, the close) to Monday 23 November 18:00 UTC. That's 60,680 swaps.
- Every round of Chainlink's wNVDAx-USD feed (`0x03ffa4673c060339E6a8E5Ba1a12B3301c966bf0`) over the same window.

The event reports the swapper's side of each trade. That's checked on every swap that moved the price: 60,679 agree, 0 disagree.

**Method:** each swap's side for the liquidity providers (the opposite of the swapper's) is valued two ways.
- **At Chainlink's next print after the swap.** This counts what the swapper knew that the pool's price didn't show yet. It's the part a pricing rule can prevent, and it's how Unison prices its auctions: at the first observation after the seal.
- **At the first print after Monday's open:** $166.16, observed 14:30:19 UTC. This is the total. It adds the plain cost of having sold stock before it rose.

Both are net of the pool's 0.01% fee, which is inside the swap amounts.

## Result

| Phase (ET) | Swaps | Volume | Fees | LPs, at the next print | LPs, at the open |
|---|---:|---:|---:|---:|---:|
| Fri 16:00 to 19:59, after the close, feed still printing | 4,208 | $170,707 | $17 | −$32 | −$3,041 |
| Fri 19:59 to Sun 20:00, the weekend, feed frozen for 48.0 h | 21,570 | $781,203 | $78 | −$30 | −$1,879 |
| Sun 20:00 to Mon 08:55, feed back, before the jump | 14,552 | $442,615 | $44 | −$97 | −$2,630 |
| Mon 08:55:44 to 09:06:50, the jump | 206 | $58,640 | $6 | −$3,527 | −$7,052 |
| Mon 09:06 to 09:30, after the jump, before the open | 2,227 | $133,809 | $13 | −$191 | −$308 |
| **Friday's close to Monday's open** | **42,763** | **$1,586,975** | **$159** | **−$3,877** | **−$14,910** |

- **The weekend was cheap.** Liquidity providers lost $30 over the 48 hours the feed was frozen.
  - The feed froze at $130.25 on Friday at 19:59 ET and reopened at $133.58 on Sunday at 20:00 ET.
  - The pool's last price before the reopen was $133.05, 0.4% away.
- **Eleven minutes on Monday were not.**
  - Between 08:53:48 and 09:04:49 ET, Chainlink's feed went from $136.17 to $165.33 (+21%).
  - The pool fell behind: by as much as 7.85% ($147.73 against $160.32 at 09:00:50 ET), and by more than 1% for 11.1 minutes.
  - Those 206 swaps cost the liquidity providers $3,527 at the next print. That's 91% of the whole period's $3,877, and 22 times the $159 in fees the pool earned from Friday's close to the open.
  - $3,000 of it (85%) was already visible before each swap: the gap between the pool and Chainlink's latest print. The other $527 came from the next print moving further.
- **Most of the at-the-open total is inventory.** On net, the liquidity providers sold 722 wNVDAx on the way up. No pricing rule prevents that.

## Limits

- One weekend and one pool.
- **The fee:** read from each swap's own fee field. All 60,680 paid 0.01%.
- **"Next print" counts only what the next official observation revealed.** The feed prints about every 30 seconds while it's live. A slower drift after that isn't counted, so this measures the stale-price loss, not every loss.

## What it means for Unison

- **For these pools, the danger wasn't the closed weekend.** It was a fast move while the feed was live, and the minutes the pool trailed it.
- **The answer: a Uniswap v4 hook for these pools**, built and tested on a fork of Monad mainnet since this was first published. See [HOOK.md](../HOOK.md).
  - Live market: a swap that moves the pool toward the feed's latest print pays the gap between them, so it goes to the liquidity providers instead of the arbitrageur.
  - Frozen feed: trading stays inside a band around the last print that widens with time, the rule Unison's weekend auctions already use.
- The weekend's own risk shows up across many weekends, not one: see [weekend-gaps.md](weekend-gaps.md).
- **The next week was quiet:** [the Monday Gap #2](monday-gap-2.md).
