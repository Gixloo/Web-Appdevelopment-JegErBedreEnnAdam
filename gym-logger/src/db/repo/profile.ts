import { db, now } from '../dexie';
import type { Profile } from '../types';
import { SWATCHES } from '../../lib/theme';
import { touched } from './shared';

// ---------- Profil ----------

/** Appfargene brukeren kan velge (samme som avatarfargen). Se src/lib/theme.ts. */
export const PROFILE_COLORS = SWATCHES.map((s) => s.hex);

export async function getProfile(userId: string): Promise<Profile | undefined> {
  const p = await db.profiles.get(userId);
  return p && !p.deleted ? p : undefined;
}

export async function saveProfile(userId: string, patch: Partial<Omit<Profile, 'id'>>): Promise<Profile> {
  const prev = await db.profiles.get(userId);
  const next = touched<Profile>({
    name: '',
    color: PROFILE_COLORS[0],
    goal: 'hypertrophy',
    weekly_target: 3,
    experience: 'beginner',
    bodyweight_kg: null,
    height_cm: null,
    birth_year: null,
    created_at: now(),
    onboarded_at: null,
    deleted: 0,
    ...prev,
    ...patch,
    id: userId,
    updated_at: '',
    dirty: 1,
  });
  await db.profiles.put(next);
  return next;
}
