export function farmCacheKey(key: string, ownerId: string | null, viewerId: string | null): string {
  if (ownerId && viewerId && ownerId !== viewerId) {
    return `qk_shared_farm_cache__${JSON.stringify([viewerId, ownerId, key])}`;
  }
  return ownerId ? `${key}__${ownerId}` : `${key}__local_guest_v1`;
}

export function mutationBelongsToFarm(
  mutation: { ownerId: string | null; actorId?: string },
  ownerId: string | null,
  actorId: string | null,
): boolean {
  return mutation.ownerId === ownerId && (mutation.actorId ?? mutation.ownerId) === actorId;
}

export function legacyQueuedMutationAction(
  mutation: { ownerId: string | null; actorId?: string; collectionName: string; docId: string; type: 'set' | 'update' | 'delete' },
): { discard: boolean; docId: string } {
  const ownMutation = mutation.ownerId !== null && (mutation.actorId ?? mutation.ownerId) === mutation.ownerId;
  if (ownMutation && mutation.type !== 'delete') {
    if (mutation.collectionName === 'subscriptions' && mutation.docId === mutation.ownerId) {
      return { discard: true, docId: mutation.docId };
    }
    if (mutation.collectionName === 'farmSettings' && (mutation.docId === 'general' || mutation.docId === 'icon')) {
      return { discard: false, docId: `${mutation.ownerId}__${mutation.docId}` };
    }
  }
  return { discard: false, docId: mutation.docId };
}

export function combineQueuedMutation<T extends {
  type: 'set' | 'update' | 'delete';
  data?: Record<string, unknown>;
}>(previous: T, next: T): T {
  if (next.type === 'update' && (previous.type === 'set' || previous.type === 'update')) {
    return { ...next, type: previous.type, data: { ...previous.data, ...next.data } };
  }
  return next;
}

export function overlayPendingRecords<T extends { id: string }>(
  records: T[],
  previous: T[],
  mutations: { docId: string; type: 'set' | 'update' | 'delete'; data?: Partial<T> }[],
): T[] {
  const result = new Map(records.map((record) => [record.id, record]));
  const previousById = new Map(previous.map((record) => [record.id, record]));
  for (const mutation of mutations) {
    if (mutation.type === 'delete') {
      result.delete(mutation.docId);
    } else if (mutation.type === 'set' && mutation.data) {
      result.set(mutation.docId, { ...mutation.data, id: mutation.docId } as T);
    } else if (mutation.type === 'update' && mutation.data) {
      const base = result.get(mutation.docId) ?? previousById.get(mutation.docId);
      if (base) result.set(mutation.docId, { ...base, ...mutation.data, id: mutation.docId });
    }
  }
  return Array.from(result.values());
}
