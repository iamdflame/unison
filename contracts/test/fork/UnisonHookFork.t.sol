// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {Test, console} from "forge-std/Test.sol";
import {IHooks} from "@uniswap/v4-core/src/interfaces/IHooks.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {LPFeeLibrary} from "@uniswap/v4-core/src/libraries/LPFeeLibrary.sol";
import {StateLibrary} from "@uniswap/v4-core/src/libraries/StateLibrary.sol";
import {FullMath} from "@uniswap/v4-core/src/libraries/FullMath.sol";
import {CustomRevert} from "@uniswap/v4-core/src/libraries/CustomRevert.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {PoolId, PoolIdLibrary} from "@uniswap/v4-core/src/types/PoolId.sol";
import {Currency} from "@uniswap/v4-core/src/types/Currency.sol";
import {BalanceDelta} from "@uniswap/v4-core/src/types/BalanceDelta.sol";
import {PoolSwapTest} from "@uniswap/v4-core/src/test/PoolSwapTest.sol";
import {PoolModifyLiquidityTest} from "@uniswap/v4-core/src/test/PoolModifyLiquidityTest.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {UnisonHook} from "../../src/hooks/UnisonHook.sol";
import {AggregatorV3Interface} from "../../src/interfaces/external/AggregatorV3Interface.sol";
import {MockERC20} from "../mocks/MockERC20.sol";
import {Nov23Prints} from "./data/Nov23Prints.sol";

/// @dev A Chainlink feed the test sets by hand: 8 decimals, like wNVDAx-USD.
contract HandFeed is AggregatorV3Interface {
    int256 internal _answer;
    uint256 internal _at;
    uint80 internal _round;

    function set(int256 answer, uint256 at) external {
        _answer = answer;
        _at = at;
        _round++;
    }

    function decimals() external pure returns (uint8) {
        return 8;
    }

    function description() external pure returns (string memory) {
        return "hand-set wNVDAx / USD";
    }

    function version() external pure returns (uint256) {
        return 1;
    }

    function latestRoundData() external view returns (uint80, int256, uint256, uint256, uint80) {
        return (_round, _answer, _at, _at, _round);
    }

    function getRoundData(uint80) external view returns (uint80, int256, uint256, uint256, uint80) {
        return (_round, _answer, _at, _at, _round);
    }
}

/// @notice UnisonHook on Monad mainnet's own Uniswap v4 PoolManager (chain 143):
///           forge test --fork-url https://rpc.monad.xyz --match-contract UnisonHookForkTest -vv
///         Each test builds two pools with the same liquidity as the real wNVDAx/USDC pool had on 23 Nov 2026
///         (63,148,259,920,903,344 in range, constant through the jump): a plain 0.01% pool like the real one, and the
///         same pool with the hook. Tokens and the feed are stand-ins with the real decimals (USDC 6, wNVDAx 18,
///         feed 8), so every price is set by the test. One test reads the real feed and the real pool.
contract UnisonHookForkTest is Test {
    using PoolIdLibrary for PoolKey;
    using StateLibrary for IPoolManager;

    IPoolManager internal constant PM = IPoolManager(0x188d586Ddcf52439676Ca21A244753fA19F9Ea8e);
    address internal constant REAL_USDC = 0x754704Bc059F8C67012fEd69BC8A327a5aafb603;
    address internal constant REAL_WNVDAX = 0xa8ddb5Cd96b5222AFe198316E9A57CAA642850D5;
    address internal constant REAL_FEED = 0x03ffa4673c060339E6a8E5Ba1a12B3301c966bf0;
    bytes32 internal constant REAL_POOL = 0xfec2b24da703c99e209abd38a9d473f85ecde77bca61d9e99129bfd1fd088a88;

    uint128 internal constant LIQUIDITY = 63148259920903344;
    uint256 internal constant Q96 = 2 ** 96;
    // the hook's address carries its permissions: beforeInitialize, beforeSwap, afterSwap
    address internal constant HOOK = address(uint160(0x4444 << 144) | uint160((1 << 13) | (1 << 7) | (1 << 6)));

    UnisonHook internal hook;
    HandFeed internal feed;
    MockERC20 internal usdc;
    MockERC20 internal stock;
    PoolSwapTest internal swapper;
    PoolModifyLiquidityTest internal lp;
    PoolKey internal plainKey;
    PoolKey internal hookKey;

    function setUp() public {
        if (block.chainid != 143) vm.skip(true);
        // USDC is currency0 in the real pool: give the stand-ins the same order
        deployCodeTo("test/mocks/MockERC20.sol:MockERC20", abi.encode("USD Coin (stand-in)", "USDC", uint8(6)), address(0xA0000000000000000000000000000000000000a1));
        deployCodeTo("test/mocks/MockERC20.sol:MockERC20", abi.encode("wNVDAx (stand-in)", "wNVDAx", uint8(18)), address(0xB0000000000000000000000000000000000000B2));
        usdc = MockERC20(address(0xA0000000000000000000000000000000000000a1));
        stock = MockERC20(address(0xB0000000000000000000000000000000000000B2));
        feed = new HandFeed();
        deployCodeTo("src/hooks/UnisonHook.sol:UnisonHook", abi.encode(PM, address(this)), HOOK);
        hook = UnisonHook(HOOK);
        swapper = new PoolSwapTest(PM);
        lp = new PoolModifyLiquidityTest(PM);

        usdc.mint(address(this), 1e30);
        stock.mint(address(this), 1e40);
        usdc.approve(address(swapper), type(uint256).max);
        stock.approve(address(swapper), type(uint256).max);
        usdc.approve(address(lp), type(uint256).max);
        stock.approve(address(lp), type(uint256).max);

        plainKey = PoolKey(Currency.wrap(address(usdc)), Currency.wrap(address(stock)), 100, 1, IHooks(address(0)));
        hookKey = PoolKey(Currency.wrap(address(usdc)), Currency.wrap(address(stock)), LPFeeLibrary.DYNAMIC_FEE_FLAG, 1, IHooks(HOOK));
        hook.register(hookKey, _nvdaConfig(AggregatorV3Interface(address(feed))));
    }

    /// The settings Unison's own NVDA market ran on mainnet (deploy/monad-mainnet-beta.json): frozen after 65 minutes
    /// without a print; the band starts at 1% and widens with √t to 7.26% (NVDA's 5-year p99 weekend gap) over 48 h.
    /// Base fee 0.01% like the real pool; 0.1% of each gap left to whoever moves the pool.
    function _nvdaConfig(AggregatorV3Interface f) internal pure returns (UnisonHook.Config memory c) {
        c.feed = f;
        c.stockIs0 = false;
        c.baseFee = 100;
        c.allowance = 1000;
        c.maxAge = 3900;
        c.bandFloorBps = 100;
        c.bandCapBps = 726;
        c.bandHorizon = 172800;
    }

    // ------------------------------------------------------------------ the live rule

    /// 23 Nov, 09:00:50 ET: the pool at $147.73, Chainlink at $160.32. Someone closes the gap on each pool.
    function test_fork_liveGap_theSwapThatClosesItPaysTheLPs() public {
        _open(147_73000000, 160_32000000);
        int256 plainTake = _arb(plainKey, 160_32000000, false);
        int256 hookTake = _arb(hookKey, 160_32000000, true);
        console.log("pool $147.73, feed $160.32: whoever closes the gap takes from the LPs");
        console.log("  plain pool  (USD cents)", _cents(plainTake));
        console.log("  with hook   (USD cents)", _cents(hookTake));
        console.log("  pool price after, plain / hook (cents)", _usd8(plainKey) / 1e6, _usd8(hookKey) / 1e6);
        assertGt(plainTake, 0);
        assertLt(hookTake * 20, plainTake, "the hook leaves under 5% of the gap to the arbitrageur");
        // the hooked pool still gets moved to the feed: arbitrage is smaller, not gone
        assertApproxEqRel(_usd8(hookKey), 160_32000000, 0.005e18);
    }

    function test_fork_quote_isTheFormula() public {
        _open(147_73000000, 160_32000000);
        // buying the stock moves this pool toward the feed: (hi/lo)(1 - f) = 1 + 0.1%
        (uint24 toward, bool live,) = hook.quote(hookKey, true);
        (uint24 away,,) = hook.quote(hookKey, false);
        (uint256 poolX96, uint256 feedX96,) = hook.prices(hookKey);
        uint256 expect = 1e6 - FullMath.mulDiv(poolX96 < feedX96 ? poolX96 : feedX96, 1e6 + 1000, poolX96 < feedX96 ? feedX96 : poolX96);
        assertTrue(live);
        assertEq(toward, expect);
        // 160.32 / 147.73 = 1.0852: f = 1 - 1.001 / 1.0852 = 7.76%
        assertApproxEqAbs(toward, 77_606, 50, "about 7.76% for a pool 7.85% under the feed");
        assertEq(away, 100, "the other way pays the base fee");
    }

    // ------------------------------------------------------------------ the frozen rule

    function test_fork_frozen_bandStopsDriftAndWidensWithTime() public {
        _open(130_25000000, 130_25000000); // Friday 19:59 ET: the last print
        vm.warp(block.timestamp + 2 hours);
        (uint24 fee, bool live, uint256 band) = hook.quote(hookKey, true);
        assertFalse(live);
        assertEq(fee, 100);
        assertEq(band, 148, "726 bp x sqrt(2 h / 48 h)");

        // inside the band: trades
        _swapTo(hookKey, 131_50000000);
        // past it: refused
        vm.expectPartialRevert(CustomRevert.WrappedError.selector);
        swapper.swap(hookKey, IPoolManager.SwapParams(true, -1e30, _sqrtAt(134_00000000)), PoolSwapTest.TestSettings(false, false), "");

        // two days on, the band is at its cap and the same trade goes through
        vm.warp(block.timestamp + 46 hours);
        (,, band) = hook.quote(hookKey, true);
        assertEq(band, 726);
        _swapTo(hookKey, 134_00000000);
    }

    function test_fork_frozen_aSwapBackTowardTheBandIsAllowed() public {
        _open(130_25000000, 130_25000000);
        vm.warp(block.timestamp + 48 hours); // band 7.26%: the pool can drift to $138
        _swapTo(hookKey, 138_00000000);
        // the feed's last print is unchanged, but suppose it had printed lower before freezing: model it by a new
        // frozen print far below, so the pool sits outside the band
        feed.set(120_00000000, block.timestamp - 48 hours);
        (,, uint256 band) = hook.quote(hookKey, true);
        assertEq(band, 726);
        // further out: refused; back toward the band: fine
        vm.expectPartialRevert(CustomRevert.WrappedError.selector);
        swapper.swap(hookKey, IPoolManager.SwapParams(true, -1e30, _sqrtAt(139_00000000)), PoolSwapTest.TestSettings(false, false), "");
        _swapTo(hookKey, 135_00000000);
    }

    /// Sunday 20:00 ET: the feed prints again, far from Friday. The first swap toward it pays the gap.
    function test_fork_reopen_theFirstPrintIsPricedIn() public {
        _open(130_25000000, 130_25000000);
        vm.warp(block.timestamp + 48 hours);
        feed.set(133_58000000, block.timestamp);
        (uint24 fee, bool live,) = hook.quote(hookKey, true);
        assertTrue(live);
        // 133.58 / 130.25 = 1.02557: f = 1 - 1.001 / 1.02557 = 2.40%
        assertApproxEqAbs(fee, 23_954, 50, "a 2.56% gap pays about 2.40%");
    }

    // ------------------------------------------------------------------ listing

    function test_fork_onlyListedDynamicFeePools() public {
        PoolKey memory k = hookKey;
        k.tickSpacing = 10;
        vm.expectPartialRevert(CustomRevert.WrappedError.selector);
        PM.initialize(k, _sqrtAt(130_00000000)); // not registered

        k.fee = 100;
        vm.expectRevert(UnisonHook.BadKey.selector);
        hook.register(k, _nvdaConfig(AggregatorV3Interface(address(feed))));

        vm.expectRevert(UnisonHook.AlreadyRegistered.selector);
        hook.register(hookKey, _nvdaConfig(AggregatorV3Interface(address(feed))));

        vm.prank(address(0xBAD));
        vm.expectRevert(UnisonHook.NotAdmin.selector);
        hook.register(hookKey, _nvdaConfig(AggregatorV3Interface(address(feed))));
    }

    function test_fork_aFeedWithNoAnswerStopsThePool() public {
        _open(130_25000000, 130_25000000);
        feed.set(0, block.timestamp);
        vm.expectPartialRevert(CustomRevert.WrappedError.selector);
        swapper.swap(hookKey, IPoolManager.SwapParams(true, -1e6, _sqrtAt(131_00000000)), PoolSwapTest.TestSettings(false, false), "");
    }

    // ------------------------------------------------------------------ the real feed and the real pool

    /// The hook's reading of the real Chainlink feed lands on the real pool's price: the units are right.
    function test_fork_realFeed_readsLikeTheRealPool() public {
        PoolKey memory real =
            PoolKey(Currency.wrap(REAL_USDC), Currency.wrap(REAL_WNVDAX), LPFeeLibrary.DYNAMIC_FEE_FLAG, 1, IHooks(HOOK));
        hook.register(real, _nvdaConfig(AggregatorV3Interface(REAL_FEED)));
        (, uint256 feedX96, uint256 age) = hook.prices(real);
        (uint160 sqrtP,,,) = PM.getSlot0(PoolId.wrap(REAL_POOL));
        uint256 poolX96 = FullMath.mulDiv(sqrtP, sqrtP, Q96);
        console.log("real feed, as the hook reads it (USD cents)", _usd8FromX96(feedX96) / 1e6);
        console.log("real pool now (USD cents)", _usd8FromX96(poolX96) / 1e6);
        console.log("print age (s)", age);
        assertGt(feedX96, 0);
        assertApproxEqRel(feedX96, poolX96, 0.1e18, "within 10%");
    }

    // ------------------------------------------------------------------ 23 November, replayed

    /// Chainlink's prints from 08:50 to 09:10 ET on 23 Nov 2026, as they were. At each print an arbitrageur moves each
    /// pool as far as pays, net of the fee that pool charges. Each pool's result is valued two ways, as in
    /// docs/evidence/monday-gap.md: at the print the swap could see, and at the next print.
    function test_fork_replay_23Nov() public {
        (uint256[] memory t, uint256[] memory p) = Nov23Prints.prints();
        _openAt(_firstSwapSqrt(), t[0], p[0]);
        int256[4] memory r; // plain at latest, plain at next, hook at latest, hook at next
        uint256 hookSwaps;
        for (uint256 k = 0; k + 1 < t.length; k++) {
            vm.warp(t[k]);
            feed.set(int256(p[k]), t[k]);
            (int256 d0, int256 d1,) = _arbDeltas(plainKey, p[k], false);
            r[0] += _value(d0, d1, p[k]);
            r[1] += _value(d0, d1, p[k + 1]);
            uint256 n;
            (d0, d1, n) = _arbDeltas(hookKey, p[k], true);
            hookSwaps += n;
            r[2] += _value(d0, d1, p[k]);
            r[3] += _value(d0, d1, p[k + 1]);
            // the hooked pool still follows the market: within 0.2% of each print once the arbitrageur is done
            assertApproxEqRel(_usd8(hookKey), p[k], 0.002e18, "hooked pool tracks the feed");
            assertApproxEqRel(_usd8(plainKey), p[k], 0.002e18, "plain pool tracks the feed");
        }
        console.log("23 Nov, 08:50-09:10 ET, prints replayed:", t.length);
        console.log("arbitrageur's take from the LPs, USD cents");
        console.log("  plain 0.01% pool, at the print it saw", _cents(r[0]));
        console.log("  plain 0.01% pool, at the next print  ", _cents(r[1]));
        console.log("  with the hook,    at the print it saw", _cents(r[2]));
        console.log("  with the hook,    at the next print  ", _cents(r[3]));
        console.log("  swaps the arbitrageur made on the hooked pool", hookSwaps);
        assertLt(r[2], r[0], "less of the visible gap leaves the LPs");
        assertLt(r[3], r[1], "less leaves them at the next print too");
    }

    // ------------------------------------------------------------------ helpers

    /// Both pools at `pool8`, the same liquidity, and the feed live at `feed8`.
    function _open(uint256 pool8, uint256 feed8) internal {
        _openAt(_sqrtAt(pool8), block.timestamp, feed8);
    }

    function _openAt(uint160 sqrtP, uint256 at, uint256 feed8) internal {
        vm.warp(at);
        feed.set(int256(feed8), at);
        PM.initialize(plainKey, sqrtP);
        PM.initialize(hookKey, sqrtP);
        IPoolManager.ModifyLiquidityParams memory m = IPoolManager.ModifyLiquidityParams(218_000, 236_000, int256(uint256(LIQUIDITY)), 0);
        lp.modifyLiquidity(plainKey, m, "");
        lp.modifyLiquidity(hookKey, m, "");
    }

    /// The real pool's price at its first swap after 08:50 ET on 23 Nov (block 124734961 on).
    function _firstSwapSqrt() internal pure returns (uint160) {
        return 6787153327544260523682210210375385;
    }

    /// An arbitrageur who knows only the feed's latest print moves the pool as far as pays and returns its take,
    /// valued at that print, in USDC units (6 decimals).
    function _arb(PoolKey memory key, uint256 feed8, bool hooked) internal returns (int256) {
        (int256 d0, int256 d1,) = _arbDeltas(key, feed8, hooked);
        return _value(d0, d1, feed8);
    }

    function _arbDeltas(PoolKey memory key, uint256 feed8, bool hooked) internal returns (int256 d0, int256 d1, uint256 n) {
        uint256 feedX96 = _x96(feed8);
        for (n = 0; n < 400; n++) {
            (uint160 sqrtP,,,) = PM.getSlot0(key.toId());
            uint256 poolX96 = FullMath.mulDiv(sqrtP, sqrtP, Q96);
            bool zeroForOne = feedX96 < poolX96;
            uint256 fee = hooked ? _hookFee(key, zeroForOne) : 100;
            // where the last unit stops paying: selling token0 nets price·(1 - f), buying it costs price/(1 - f)
            uint256 stopX96 = zeroForOne ? FullMath.mulDiv(feedX96, 1e6, 1e6 - fee) : FullMath.mulDiv(feedX96, 1e6 - fee, 1e6);
            uint160 limit = uint160(Math.sqrt(stopX96 << 96));
            if (zeroForOne ? limit >= sqrtP : limit <= sqrtP) break;
            BalanceDelta d = swapper.swap(key, IPoolManager.SwapParams(zeroForOne, -1e30, limit), PoolSwapTest.TestSettings(false, false), "");
            if (d.amount0() == 0 && d.amount1() == 0) break;
            d0 += d.amount0();
            d1 += d.amount1();
        }
    }

    function _hookFee(PoolKey memory key, bool zeroForOne) internal view returns (uint256 fee) {
        (fee,,) = hook.quote(key, zeroForOne);
    }

    function _swapTo(PoolKey memory key, uint256 price8) internal {
        uint160 target = _sqrtAt(price8);
        (uint160 sqrtP,,,) = PM.getSlot0(key.toId());
        swapper.swap(key, IPoolManager.SwapParams(target < sqrtP, -1e30, target), PoolSwapTest.TestSettings(false, false), "");
    }

    /// A swapper's USDC and wNVDAx change, valued at `price8` dollars per share, in USDC units.
    function _value(int256 d0, int256 d1, uint256 price8) internal pure returns (int256) {
        return d0 + (d1 * int256(price8)) / 1e20;
    }

    /// USD per share (8 decimals) → raw wNVDAx per raw USDC, Q96
    function _x96(uint256 price8) internal pure returns (uint256) {
        return FullMath.mulDiv(Q96, 1e20, price8);
    }

    function _sqrtAt(uint256 price8) internal pure returns (uint160) {
        return uint160(Math.sqrt(_x96(price8) << 96));
    }

    function _usd8FromX96(uint256 x96) internal pure returns (uint256) {
        return FullMath.mulDiv(Q96, 1e20, x96);
    }

    function _usd8(PoolKey memory key) internal view returns (uint256) {
        (uint160 sqrtP,,,) = PM.getSlot0(key.toId());
        return _usd8FromX96(FullMath.mulDiv(sqrtP, sqrtP, Q96));
    }

    function _cents(int256 usdc6) internal pure returns (int256) {
        return usdc6 / 1e4;
    }
}
