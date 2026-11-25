export interface QuickCashOption {
  label: string;
  value: number | 'exact';
}

export function getQuickCashOptions(subtotal: number): QuickCashOption[] {
  if (subtotal <= 0) {
    return [
      { label: 'Pas', value: 'exact' },
      { label: '20k', value: 20000 },
      { label: '50k', value: 50000 },
      { label: '100k', value: 100000 },
    ];
  }

  const standardPool = [
    20000, 50000, 100000, 200000, 300000, 400000, 500000, 1000000,
  ];

  const next20k = Math.ceil(subtotal / 20000) * 20000;
  const next50k = Math.ceil(subtotal / 50000) * 50000;
  const next100k = Math.ceil(subtotal / 100000) * 100000;
  const next200k = Math.ceil(subtotal / 200000) * 200000;

  const validIncrements = new Set<number>();
  if (next20k > subtotal) validIncrements.add(next20k);
  if (next50k > subtotal) validIncrements.add(next50k);
  if (next100k > subtotal) validIncrements.add(next100k);
  if (next200k > subtotal) validIncrements.add(next200k);

  standardPool.forEach((val) => {
    if (val > subtotal) {
      validIncrements.add(val);
    }
  });

  const sorted = Array.from(validIncrements).sort((a, b) => a - b);
  const picked = sorted.slice(0, 3);

  while (picked.length < 3) {
    const last = picked.length > 0 ? picked[picked.length - 1] : subtotal;
    picked.push(last + 50000);
  }

  const options: QuickCashOption[] = [{ label: 'Pas', value: 'exact' }];
  for (const amount of picked) {
    const label =
      amount >= 1000 && amount % 1000 === 0
        ? `${amount / 1000}k`
        : `Rp ${amount.toLocaleString('id-ID')}`;
    options.push({ label, value: amount });
  }

  return options;
}
