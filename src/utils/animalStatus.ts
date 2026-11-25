import type { Animal, AnimalStatus, AnimalStatusRecord } from '../types/farm';

export function localDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function currentStatusRecord(animal: Pick<Animal, 'status' | 'statusHistory'>): AnimalStatusRecord | undefined {
  const last = animal.statusHistory?.[animal.statusHistory.length - 1];
  return last?.status === animal.status ? last : undefined;
}

export function recordStatus(
  animal: Pick<Animal, 'status' | 'statusHistory'>,
  status: AnimalStatus,
  details?: { date: string; saleAmount?: number; soldTo?: string },
): AnimalStatusRecord[] | undefined {
  const history = [...(animal.statusHistory ?? [])];
  const current = currentStatusRecord(animal);
  if (status === animal.status && !details) return animal.statusHistory;
  const hasDetails = Boolean(details?.date || details?.saleAmount !== undefined || details?.soldTo);
  if (!current && status === animal.status && !hasDetails) return animal.statusHistory;
  if (!current && status !== animal.status) {
    history.push({ status: animal.status, date: '' });
  }
  const entry: AnimalStatusRecord = {
    status,
    date: details?.date ?? localDate(),
    ...(status === 'Sold' && details?.saleAmount !== undefined ? { saleAmount: details.saleAmount } : {}),
    ...(status === 'Sold' && details?.soldTo ? { soldTo: details.soldTo } : {}),
  };
  if (status !== animal.status || !current) history.push(entry);
  else history[history.length - 1] = entry;
  return history.length ? history : undefined;
}
