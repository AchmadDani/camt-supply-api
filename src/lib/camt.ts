export const CAMT = {
  symbol: 'CAMT',
  name: 'Camell',
  contractAddress: 'TTLVdtBYipLVqVbPaaQb2Zbcubbpddtxu7',
};

export const RESERVED_WALLETS = [
  { label: 'Ecosystem', address: 'TNDcxm95uDiensNHpfHfn7q5kt2x1vtMfD' },
  { label: 'Marketing', address: 'TBxkfDYrezZfyjpwFfRNPnvyqBaQua1HHS' },
  { label: 'Sales', address: 'TKE9Pv53NFCGocVs1X7vCkopfV2uzK3XaQ' },
  { label: 'Team', address: 'TSRvxHMoKqAwcpKHTKTQYKYBbwTfqVKJPD' },
  { label: 'Partners', address: 'TDgSDFSEK5ieF56NRKQHyskohGXsdDbUh4' },
];

export function formatFromRaw(raw: string | number, decimals: number): string {
  if (!raw) return '0';
  const val = typeof raw === 'string' ? parseFloat(raw) : raw;
  return (val / Math.pow(10, decimals)).toString();
}
