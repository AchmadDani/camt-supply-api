const { TronWeb } = require('tronweb')
import { CAMT, RESERVED_WALLETS } from './camt';

// Init TronWeb
// Note: TronWeb might have issues with some Next.js server environments regarding 'window'.
// Ensure this runs only on server.
const fullNode = process.env.TRON_FULLNODE || 'https://api.trongrid.io';
const solidityNode = process.env.TRON_FULLNODE || 'https://api.trongrid.io';
const eventServer = process.env.TRON_FULLNODE || 'https://api.trongrid.io';

const tronWeb = new TronWeb({
    fullHost: fullNode,
    headers: { 'TRON-PRO-API-KEY': process.env.TRONGRID_API_KEY || '' },
});
tronWeb.setAddress('TTLVdtBYipLVqVbPaaQb2Zbcubbpddtxu7');

// Cache interface
interface CacheData {
    decimals: number | null;
    totalSupply: string | null;
    reservedBalances: { label: string; address: string; balance: string }[];
    timestamp: number;
}

let cache: CacheData = {
    decimals: null,
    totalSupply: null,
    reservedBalances: [],
    timestamp: 0,
};

const CACHE_DURATION_MS = 60 * 1000; // 60 seconds

// Minimal ABI
const ABI = [
    {
        inputs: [],
        name: 'decimals',
        outputs: [{ name: '', type: 'uint8' }],
        type: 'function',
    },
    {
        inputs: [],
        name: 'totalSupply',
        outputs: [{ name: '', type: 'uint256' }],
        type: 'function',
    },
    {
        inputs: [{ name: 'account', type: 'address' }],
        name: 'balanceOf',
        outputs: [{ name: '', type: 'uint256' }],
        type: 'function',
    },
];

async function getCamtContract() {
    return tronWeb.contract(ABI, CAMT.contractAddress);
}

export async function getDecimals(): Promise<number> {
    if (cache.decimals !== null) return cache.decimals;
    const contract = await getCamtContract();
    const decimals = await contract.decimals().call();
    // We don't verify cache timestamp for decimals as it is constant, but for consistency we can refresh if needed.
    // Actually decimals rarely change, so we can keep it cached longer or forever.
    cache.decimals = parseInt(decimals.toString());
    return cache.decimals;
}

async function updateCacheIfNeeded() {
    const now = Date.now();
    if (now - cache.timestamp < CACHE_DURATION_MS && cache.totalSupply) {
        return;
    }

    const contract = await getCamtContract();

    // Fetch data in parallel
    const [decimals, totalSupply, ...balances] = await Promise.all([
        cache.decimals !== null ? Promise.resolve(cache.decimals) : contract.decimals().call(),
        contract.totalSupply().call(),
        ...RESERVED_WALLETS.map(w => contract.balanceOf(w.address).call())
    ]);

    const reservedBalances = RESERVED_WALLETS.map((w, i) => ({
        label: w.label,
        address: w.address,
        balance: balances[i].toString()
    }));

    cache = {
        decimals: parseInt(decimals.toString()),
        totalSupply: totalSupply.toString(),
        reservedBalances,
        timestamp: now
    };
}

export async function getMetrics() {
    await updateCacheIfNeeded();

    if (cache.decimals === null || cache.totalSupply === null) {
        throw new Error("Failed to fetch metrics");
    }

    const total = BigInt(cache.totalSupply);
    let reserved = BigInt(0);

    const formattedBreakdown = cache.reservedBalances.map(b => {
        reserved += BigInt(b.balance);
        return {
            ...b,
            balance: formatFromRaw(b.balance, cache.decimals!)
        };
    });

    const circulating = total - reserved;

    return {
        symbol: CAMT.symbol,
        contract: CAMT.contractAddress,
        decimals: cache.decimals,
        updated_at: new Date(cache.timestamp).toISOString(),
        total_supply: formatFromRaw(total.toString(), cache.decimals),
        reserved_supply: formatFromRaw(reserved.toString(), cache.decimals),
        circulating_supply: formatFromRaw(circulating.toString(), cache.decimals),
        reserved_breakdown: formattedBreakdown
    };
}

function formatFromRaw(raw: string | number, decimals: number): string {
    if (!raw) return '0';
    // Use BigInt for precision safe string manipulation if possible, 
    // but for simple division by power of 10, string slicing is robust or parseFloat for "close enough" if not fractional.
    // Given the user wants "1000000000" (integer like), parseFloat might be fine, but let's be precise.
    const str = raw.toString();
    if (decimals === 0) return str;

    // Handle small numbers (length <= decimals)
    if (str.length <= decimals) {
        const padded = str.padStart(decimals + 1, '0');
        return '0.' + padded.slice(1).replace(/0+$/, '');
    }

    const integerPart = str.slice(0, str.length - decimals);
    let fractionalPart = str.slice(str.length - decimals);

    // Remove trailing zeros
    fractionalPart = fractionalPart.replace(/0+$/, '');

    if (fractionalPart.length > 0) {
        return integerPart + '.' + fractionalPart;
    }
    return integerPart;
}
