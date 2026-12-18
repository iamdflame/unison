# UnisonHook: a Uniswap v4 hook for tokenized-stock pools

**Status:** built and tested on a fork of Monad mainnet, against Monad's own v4 PoolManager. Not audited, not deployed.

**Code:** [`contracts/src/hooks/UnisonHook.sol`](../contracts/src/hooks/UnisonHook.sol). **Tests:** [`contracts/test/fork/UnisonHookFork.t.sol`](../contracts/test/fork/UnisonHookFork.t.sol).

## Why

On 23 November 2026, NVDA jumped 21% in eleven minutes of pre-market trading. The wNVDAx/USDC pool on Monad fell up to 7.85% behind Chainlink's feed. Its liquidity providers lost $3,527, measured swap by swap from the chain ([the Monday Gap #1](evidence/monday-gap.md)). The 48 hours the feed was frozen that weekend cost them $30.

**85% of that loss was a gap anyone could see on chain:** the pool's price against Chainlink's latest print at the moment of each swap. That's the part rule 1 below charges for.
- $3,000 of the jump's $3,527, over its 206 swaps.
- The other $527 came from the next print moving further.

## The two rules

**1. While the feed is live, the swap that closes a gap pays for it.**
- A swap that moves the pool toward Chainlink's latest print pays the gap as its LP fee.
- It pays the gap less a small allowance (0.1% here), so arbitrageurs still move the pool, in smaller steps.
- The fee solves `(hi / lo) × (1 − fee) = 1 + allowance`, where `hi / lo` is the ratio between the pool's price and the feed's.
- A swap the other way pays the base fee (0.01%, the real pool's fee).
- The fee goes to the LPs in range, like any v4 LP fee. The hook holds no funds and takes no cut.

**2. While the feed is frozen, the pool stays inside a band.**
- "Frozen" means no print for 65 minutes: weekends and holidays.
- No swap can push the pool outside a band around the last print. A swap that moves it back toward the band is always allowed.
- The band widens with √(time since the last print), from 1% up to 7.26% after 48 hours. That's the rule and the settings Unison's own NVDA market ran on mainnet; 7.26% is NVDA's 99th-percentile weekend gap over five years.
- When the feed prints again, rule 1 prices the gap to the new print.

**Who decides what:**
- An admin lists each pool and its feed before the pool is created.
- A pool must use a dynamic fee and this hook.
- A feed that returns no usable answer stops the pool's swaps instead of letting it trade unprotected.

## What the tests show

The tests run on Monad mainnet's PoolManager, `0x188d…9Ea8e`.

**Setup:**
- Each test builds a plain 0.01% pool like the real one, and the same pool with the hook.
- Both get the real pool's in-range liquidity on 23 November: 63,148,259,920,903,344, unchanged through all 673 swaps between 08:50 and 09:10 ET.
- Tokens and feed are stand-ins with the real decimals, so the test sets every price.
- The arbitrageur knows only the feed's latest print. On each print it trades each pool as far as pays, net of that pool's fee. On the hooked pool that takes several swaps, because each step leaves it only the allowance.

| What the arbitrageur took from the LPs | Plain 0.01% pool | With the hook |
|---|---:|---:|
| Closing the worst gap: pool $147.73, feed $160.32 | $1,334.03 | $16.61 |
| 23 Nov replay, valued at the print each swap could see | $1,173.21 | $52.41 |
| 23 Nov replay, valued at the next print | $2,602.22 | $1,481.60 |

The replay covers Chainlink's 34 prints from 08:49:48 to 09:10:19 ET, as they were, read by [`hook-prints.mjs`](../apps/web/scripts/research/hook-prints.mjs). It took 288 swaps on the hooked pool. After every print, both pools sit within 0.2% of the feed, so the hooked pool still tracks the market.

**Other tests:**
- The fee matches its formula.
- The other direction pays the base fee.
- While frozen, the band refuses drift and widens with time.
- A swap back toward the band is allowed.
- At the reopen, the first print is priced in.
- Only listed, dynamic-fee pools can use the hook.
- A feed with no answer stops the pool.
- The hook's reading of the real Chainlink feed matches the real pool's units.

**Rule 2 against three real weekends.** The research script holds the band, with these settings, against the real pool's path, swap by swap ([the Monday Gap #3](evidence/monday-gap-3.md)).
- Across the three weekends from 20 November to 7 December, 59,314 swaps came while the band applied.
- It would have refused 190 of them (0.3%): 48 on #1's weekend, none on #2's, 142 on #3's.
- The furthest overshoot: the pool 7.50% above the frozen print on Sunday 6 December, when the band was 6.88% wide.
- So the weekend market keeps trading, just not arbitrarily far from the last price. This counts refusals on the path that happened; it doesn't model the path the hook would cause.

## Limits

- **Between prints.** The feed prints about every 30 seconds in a fast market. In a steady climb, an arbitrageur who expects the next print still earns the move between prints. That's most of what the replay leaves: $1,430 of $1,482. A rule that reads the latest print can't see it.
  - The fix is a faster price: Chainlink Data Streams, about once a second. Unison's Streams adapter is built and tested against Chainlink's verifier on a Monad fork.
  - The other option is a surcharge on swaps that follow the feed's trend. It has to be measured first.
- **A model, not a counterfactual.** Real arbitrageurs on 23 November were slower than this one: the real pool fell 7.85% behind, and its LPs lost $3,527 at the next print. The replay compares two pools under the same model.
- **Ordinary traders pay the gap too.** Someone buying toward the feed pays about the feed's price instead of the stale one. That is the point, but routers will see a higher fee on those swaps.
- **New pools only.** A v4 pool's hook is fixed when the pool is created. The existing wNVDAx/USDC pool can't add it; its LPs would move to a new pool.
- **One admin key** lists pools, as every Unison admin power does today.

## Run it

From `contracts/`:

```bash
forge test --fork-url https://rpc.monad.xyz --match-contract UnisonHookForkTest -vv
```

Without a fork, the suite skips: it needs Monad's PoolManager.
