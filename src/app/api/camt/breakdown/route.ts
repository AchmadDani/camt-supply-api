import { NextResponse } from 'next/server';
import { getMetrics } from '@/lib/tron';

export const revalidate = 60;

export async function GET() {
    try {
        const metrics = await getMetrics();

        return NextResponse.json({
            symbol: metrics.symbol,
            contract: metrics.contract,
            decimals: metrics.decimals,
            total_supply: metrics.total_supply,
            reserved_supply: metrics.reserved_supply,
            circulating_supply: metrics.circulating_supply,
            breakdown: metrics.reserved_breakdown,
            updated_at: metrics.updated_at
        }, {
            headers: {
                'Cache-Control': 's-maxage=60, stale-while-revalidate=60'
            }
        });
    } catch (error) {
        console.error(error);
        return NextResponse.json({
            error: 'Failed to fetch data',
            updated_at: new Date().toISOString()
        }, { status: 503 });
    }
}
