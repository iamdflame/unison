// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {IHooks} from "@uniswap/v4-core/src/interfaces/IHooks.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {Hooks} from "@uniswap/v4-core/src/libraries/Hooks.sol";
import {LPFeeLibrary} from "@uniswap/v4-core/src/libraries/LPFeeLibrary.sol";
import {StateLibrary} from "@uniswap/v4-core/src/libraries/StateLibrary.sol";
import {FullMath} from "@uniswap/v4-core/src/libraries/FullMath.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {PoolId, PoolIdLibrary} from "@uniswap/v4-core/src/types/PoolId.sol";
import {Currency, CurrencyLibrary} from "@uniswap/v4-core/src/types/Currency.sol";
import {BalanceDelta} from "@uniswap/v4-core/src/types/BalanceDelta.sol";
import {BeforeSwapDelta, BeforeSwapDeltaLibrary} from "@uniswap/v4-core/src/types/BeforeSwapDelta.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {AggregatorV3Interface} from "../interfaces/external/AggregatorV3Interface.sol";

/// @title UnisonHook
/// @notice A Uniswap v4 hook for tokenized-stock pools priced by a Chainlink 24/5 feed (docs/HOOK.md).
///
///         While the feed is live, a swap that moves the pool toward the feed's latest print pays the gap between
///         them as its LP fee, less a small allowance that keeps arbitrageurs moving the pool. The value of a stale
///         pool price goes to the pool's LPs instead of to whoever closes the gap. Swaps the other way pay the base fee.
///
///         While the feed is frozen (weekends, holidays: no print for longer than `maxAge`), no swap can push the pool
///         outside a band around the last print. The band widens with √(time since that print), the rule Unison's
///         weekend auctions use. When the feed prints again, the first rule prices the gap to the new print.
///
///         The fee is charged on the swap's input, like every v4 LP fee, and is paid to the LPs in range. The hook
///         holds no funds and takes no cut.
contract UnisonHook is IHooks {
    using PoolIdLibrary for PoolKey;
    using StateLibrary for IPoolManager;
    using LPFeeLibrary for uint24;

    /// @dev hundredths of a basis point, the unit of a v4 LP fee: 1e6 = 100%
    uint256 internal constant PIPS = 1e6;
    /// @dev the gap fee never exceeds 50%
    uint24 public constant MAX_GAP_FEE = 500_000;
    uint256 internal constant Q96 = 2 ** 96;

    /// @notice A pool's settings. The decimals are read from the tokens and the feed when the pool is registered.
    struct Config {
        AggregatorV3Interface feed; // the stock's price in USD
        bool stockIs0; // the feed prices currency0; otherwise currency1. The other currency is a dollar token
        uint24 baseFee; // pips: what every swap pays at least
        uint24 allowance; // pips: the part of the gap left to whoever moves the pool, so the pool still gets moved
        uint32 maxAge; // seconds: a print older than this means the feed is frozen
        uint16 bandFloorBps; // the frozen band's half-width just after the last print
        uint16 bandCapBps; // ...and from `bandHorizon` on
        uint32 bandHorizon; // seconds over which the band widens with √t
        uint8 dec0; // filled in by register
        uint8 dec1;
        uint8 feedDec;
    }

    IPoolManager public immutable poolManager;
    /// @notice The only address that can register pools: listing a pool sets which feed prices it.
    address public immutable admin;
    mapping(PoolId => Config) internal _configs;

    /// @dev the pool's price before a swap made while the feed is frozen, for afterSwap's band check
    uint256 private transient _frozenBefore;

    event Registered(PoolId indexed id, address feed, bool stockIs0, uint24 baseFee, uint24 allowance);
    /// @notice A swap paid more than the base fee because the pool trailed the feed.
    event GapFee(PoolId indexed id, uint24 fee, uint256 gapPips);

    error NotPoolManager();
    error NotAdmin();
    error NotRegistered();
    error AlreadyRegistered();
    error BadKey();
    error BadConfig();
    error FeedUnavailable();
    error OutsideBand(uint256 priceX96, uint256 lowX96, uint256 highX96);
    error HookNotImplemented();

    modifier onlyPoolManager() {
        if (msg.sender != address(poolManager)) revert NotPoolManager();
        _;
    }

    constructor(IPoolManager manager, address admin_) {
        poolManager = manager;
        admin = admin_;
        Hooks.validateHookPermissions(
            IHooks(address(this)),
            Hooks.Permissions({
                beforeInitialize: true,
                afterInitialize: false,
                beforeAddLiquidity: false,
                afterAddLiquidity: false,
                beforeRemoveLiquidity: false,
                afterRemoveLiquidity: false,
                beforeSwap: true,
                afterSwap: true,
                beforeDonate: false,
                afterDonate: false,
                beforeSwapReturnDelta: false,
                afterSwapReturnDelta: false,
                afterAddLiquidityReturnDelta: false,
                afterRemoveLiquidityReturnDelta: false
            })
        );
    }

    // ------------------------------------------------------------------ listing

    /// @notice Lists a pool before it is initialized. The key must name this hook and a dynamic fee.
    function register(PoolKey calldata key, Config calldata cfg) external {
        if (msg.sender != admin) revert NotAdmin();
        if (address(key.hooks) != address(this) || !key.fee.isDynamicFee()) revert BadKey();
        PoolId id = key.toId();
        if (address(_configs[id].feed) != address(0)) revert AlreadyRegistered();
        if (
            address(cfg.feed) == address(0) || cfg.baseFee > MAX_GAP_FEE || cfg.allowance > MAX_GAP_FEE
                || cfg.maxAge == 0 || cfg.bandFloorBps == 0 || cfg.bandCapBps < cfg.bandFloorBps
                || cfg.bandCapBps >= 10_000
        ) revert BadConfig();
        Config memory c = cfg;
        c.dec0 = _decimals(key.currency0);
        c.dec1 = _decimals(key.currency1);
        c.feedDec = cfg.feed.decimals();
        _configs[id] = c;
        emit Registered(id, address(cfg.feed), cfg.stockIs0, cfg.baseFee, cfg.allowance);
    }

    function configOf(PoolKey calldata key) external view returns (Config memory) {
        return _configs[key.toId()];
    }

    // ------------------------------------------------------------------ what a swap pays

    /// @notice The pool's price and the feed's latest print, both as raw currency1 per raw currency0 in Q96, and the
    ///         print's age in seconds.
    function prices(PoolKey calldata key) public view returns (uint256 poolX96, uint256 feedX96, uint256 age) {
        PoolId id = key.toId();
        Config memory c = _configs[id];
        if (address(c.feed) == address(0)) revert NotRegistered();
        (uint160 sqrtP,,,) = poolManager.getSlot0(id);
        poolX96 = FullMath.mulDiv(sqrtP, sqrtP, Q96);
        (feedX96, age) = _feed(c);
    }

    /// @notice What a swap in this direction pays right now, whether the feed is live, and the frozen band's
    ///         half-width (0 while live). For routers, quoters and arbitrageurs.
    function quote(PoolKey calldata key, bool zeroForOne) external view returns (uint24 fee, bool live, uint256 bandBps) {
        Config memory c = _configs[key.toId()];
        (uint256 poolX96, uint256 feedX96, uint256 age) = prices(key);
        live = age <= c.maxAge;
        fee = c.baseFee;
        if (live) {
            (uint256 gapFee,) = _gapFee(zeroForOne, poolX96, feedX96, c.allowance);
            if (gapFee > fee) fee = uint24(gapFee);
        } else {
            bandBps = _bandBps(c, age);
        }
    }

    // ------------------------------------------------------------------ hooks

    function beforeInitialize(address, PoolKey calldata key, uint160) external view onlyPoolManager returns (bytes4) {
        if (address(_configs[key.toId()].feed) == address(0)) revert NotRegistered();
        return IHooks.beforeInitialize.selector;
    }

    function beforeSwap(address, PoolKey calldata key, IPoolManager.SwapParams calldata params, bytes calldata)
        external
        onlyPoolManager
        returns (bytes4, BeforeSwapDelta, uint24)
    {
        PoolId id = key.toId();
        Config memory c = _configs[id];
        (uint256 poolX96, uint256 feedX96, uint256 age) = prices(key);
        uint24 fee = c.baseFee;
        if (age <= c.maxAge) {
            (uint256 gapFee, uint256 gapPips) = _gapFee(params.zeroForOne, poolX96, feedX96, c.allowance);
            if (gapFee > fee) {
                fee = uint24(gapFee);
                emit GapFee(id, fee, gapPips);
            }
        } else {
            _frozenBefore = poolX96; // nonzero: a valid sqrt price squares to more than zero
        }
        return (IHooks.beforeSwap.selector, BeforeSwapDeltaLibrary.ZERO_DELTA, fee | LPFeeLibrary.OVERRIDE_FEE_FLAG);
    }

    function afterSwap(address, PoolKey calldata key, IPoolManager.SwapParams calldata, BalanceDelta, bytes calldata)
        external
        onlyPoolManager
        returns (bytes4, int128)
    {
        uint256 before = _frozenBefore;
        if (before != 0) {
            _frozenBefore = 0;
            (uint256 afterX96, uint256 feedX96, uint256 age) = prices(key);
            uint256 w = _bandBps(_configs[key.toId()], age);
            uint256 low = (feedX96 * (10_000 - w)) / 10_000;
            uint256 high = (feedX96 * (10_000 + w)) / 10_000;
            // a swap may move the pool back toward the band, never further out of it
            if ((afterX96 > high && afterX96 > before) || (afterX96 < low && afterX96 < before)) {
                revert OutsideBand(afterX96, low, high);
            }
        }
        return (IHooks.afterSwap.selector, 0);
    }

    // ------------------------------------------------------------------ the rules

    /// @dev The fee that leaves the first unit of a swap toward the feed a margin of exactly `allowance`.
    ///      Selling into a pool priced `hi` worth `lo` (or buying from one priced `lo` worth `hi`) earns hi/lo per unit
    ///      before the fee; the fee f on the input solves (hi/lo)(1 - f) = 1 + allowance. Swaps away from the feed: 0.
    function _gapFee(bool zeroForOne, uint256 poolX96, uint256 feedX96, uint24 allowance)
        internal
        pure
        returns (uint256 fee, uint256 gapPips)
    {
        // zeroForOne lowers the price (currency1 per currency0); it moves toward the feed when the feed is lower
        bool toward = zeroForOne ? feedX96 < poolX96 : feedX96 > poolX96;
        if (!toward) return (0, 0);
        (uint256 lo, uint256 hi) = feedX96 < poolX96 ? (feedX96, poolX96) : (poolX96, feedX96);
        gapPips = FullMath.mulDiv(hi - lo, PIPS, lo);
        uint256 keep = FullMath.mulDiv(lo, PIPS + allowance, hi);
        if (keep >= PIPS) return (0, gapPips);
        fee = PIPS - keep;
        if (fee > MAX_GAP_FEE) fee = MAX_GAP_FEE;
    }

    /// @dev Unison's discovery band (ExchangeClearing._regimeBandBps): cap·√(min(t, horizon)/horizon), at least the floor.
    function _bandBps(Config memory c, uint256 age) internal pure returns (uint256 bps) {
        uint256 h = c.bandHorizon;
        if (h == 0) return c.bandCapBps;
        uint256 e = age < h ? age : h;
        bps = (uint256(c.bandCapBps) * Math.sqrt((e * 1e18) / h)) / 1e9;
        if (bps < c.bandFloorBps) bps = c.bandFloorBps;
    }

    /// @dev The feed's latest print as raw currency1 per raw currency0 (Q96), and its age. A feed that answers
    ///      nothing usable stops the pool rather than letting it trade unprotected.
    function _feed(Config memory c) internal view returns (uint256 feedX96, uint256 age) {
        (, int256 answer,, uint256 updatedAt,) = c.feed.latestRoundData();
        if (answer <= 0 || updatedAt == 0 || updatedAt > block.timestamp) revert FeedUnavailable();
        age = block.timestamp - updatedAt;
        uint256 p = uint256(answer);
        if (c.stockIs0) {
            // currency1 is dollars: raw1/raw0 = p / 10^feedDec · 10^dec1 / 10^dec0
            feedX96 = FullMath.mulDiv(p * Q96, 10 ** c.dec1, 10 ** (uint256(c.feedDec) + c.dec0));
        } else {
            // currency0 is dollars: raw1/raw0 = 10^feedDec / p · 10^dec1 / 10^dec0
            feedX96 = FullMath.mulDiv(Q96, 10 ** (uint256(c.dec1) + c.feedDec), p * 10 ** c.dec0);
        }
    }

    function _decimals(Currency c) private view returns (uint8) {
        return c.isAddressZero() ? 18 : IERC20Metadata(Currency.unwrap(c)).decimals();
    }

    // ------------------------------------------------------------------ the hooks this contract doesn't use

    function afterInitialize(address, PoolKey calldata, uint160, int24) external pure returns (bytes4) {
        revert HookNotImplemented();
    }

    function beforeAddLiquidity(address, PoolKey calldata, IPoolManager.ModifyLiquidityParams calldata, bytes calldata)
        external
        pure
        returns (bytes4)
    {
        revert HookNotImplemented();
    }

    function afterAddLiquidity(
        address,
        PoolKey calldata,
        IPoolManager.ModifyLiquidityParams calldata,
        BalanceDelta,
        BalanceDelta,
        bytes calldata
    ) external pure returns (bytes4, BalanceDelta) {
        revert HookNotImplemented();
    }

    function beforeRemoveLiquidity(address, PoolKey calldata, IPoolManager.ModifyLiquidityParams calldata, bytes calldata)
        external
        pure
        returns (bytes4)
    {
        revert HookNotImplemented();
    }

    function afterRemoveLiquidity(
        address,
        PoolKey calldata,
        IPoolManager.ModifyLiquidityParams calldata,
        BalanceDelta,
        BalanceDelta,
        bytes calldata
    ) external pure returns (bytes4, BalanceDelta) {
        revert HookNotImplemented();
    }

    function beforeDonate(address, PoolKey calldata, uint256, uint256, bytes calldata) external pure returns (bytes4) {
        revert HookNotImplemented();
    }

    function afterDonate(address, PoolKey calldata, uint256, uint256, bytes calldata) external pure returns (bytes4) {
        revert HookNotImplemented();
    }
}
