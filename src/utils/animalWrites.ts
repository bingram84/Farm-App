import { Capacitor } from '@capacitor/core';
import type { User } from 'firebase/auth';
import type { Animal } from '../types/farm';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  (Capacitor.isNativePlatform() ? 'https://qklabs.us' : '')
).replace(/\/$/, '');

export async function writeAnimals(
  user: User,
  animals: Array<Partial<Animal> & { id: string }>,
  operation: 'create' | 'restore',
  merge = false,
  actorName?: string,
  ownerId?: string
): Promise<void> {
  const token = await user.getIdToken();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/animals/${operation}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ animals, merge, actorName, ownerId }),
      signal: controller.signal,
    });
  } catch (error) {
    throw new Error('Could not confirm the animal save. Check your connection and your herd before retrying.', { cause: error });
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const message = body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
      ? body.error : `Animal service returned HTTP ${response.status}`;
    throw new Error(message);
  }
}
