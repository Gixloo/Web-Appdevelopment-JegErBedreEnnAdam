import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import Dexie from 'dexie';
import { hashPassword, ITERATIONS, LEGACY_ITERATIONS, newSalt, passwordStrength, safeEqual } from './crypto';
import { createLocalBackend } from './local';
import { EmailTakenError } from './types';

describe('crypto', () => {
  it('samme passord og salt gir samme hash, annet passord gir annen', async () => {
    const salt = newSalt();
    const a = await hashPassword('hemmelig123', salt, 1000);
    expect(await hashPassword('hemmelig123', salt, 1000)).toBe(a);
    expect(await hashPassword('hemmelig124', salt, 1000)).not.toBe(a);
  });
  it('safeEqual', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'ab')).toBe(false);
  });
  it('passordstyrke', () => {
    expect(passwordStrength('')).toBe(0);
    expect(passwordStrength('kort')).toBe(1);
    expect(passwordStrength('Langtpassord2026!')).toBe(4);
  });
});

describe('lokal konto', () => {
  it('registrering, innlogging, feil passord, bytte og sletting', async () => {
    const auth = createLocalBackend();
    const u = await auth.signUp('Ola', 'Ola@Eksempel.no', 'sterkt-passord');
    expect(u).toMatchObject({ name: 'Ola', email: 'ola@eksempel.no', kind: 'local' });
    expect((await auth.current())?.email).toBe('ola@eksempel.no');

    await expect(auth.signUp('Ola', 'ola@eksempel.no', 'annet-passord')).rejects.toThrow(/allerede/);
    await expect(auth.signUp('Ola', 'ola@eksempel.no', 'annet-passord')).rejects.toBeInstanceOf(EmailTakenError);
    await auth.signOut();
    expect(await auth.current()).toBeNull();

    await expect(auth.signIn('ola@eksempel.no', 'feil-passord')).rejects.toThrow('Feil e-post eller passord.');
    await expect(auth.signIn('ingen@eksempel.no', 'sterkt-passord')).rejects.toThrow('Feil e-post eller passord.');
    await auth.signIn(' OLA@eksempel.no ', 'sterkt-passord');

    await expect(auth.changePassword('feil', 'nytt-passord-1')).rejects.toThrow(/Nåværende/);
    await auth.changePassword('sterkt-passord', 'nytt-passord-1');
    await auth.signOut();
    await expect(auth.signIn('ola@eksempel.no', 'sterkt-passord')).rejects.toThrow();
    await auth.signIn('ola@eksempel.no', 'nytt-passord-1');

    await auth.deleteAccount('nytt-passord-1');
    expect(await auth.current()).toBeNull();
    await expect(auth.signIn('ola@eksempel.no', 'nytt-passord-1')).rejects.toThrow();
  }, 20000);

  it('avviser ugyldig registrering', async () => {
    const auth = createLocalBackend();
    await expect(auth.signUp('', 'a@b.no', 'passord123')).rejects.toThrow(/navnet/);
    await expect(auth.signUp('A', 'ikke-epost', 'passord123')).rejects.toThrow(/E-post/);
    await expect(auth.signUp('A', 'a@b.no', 'kort')).rejects.toThrow(/minst 8/);
  });

  it('nye passord bruker 600 000 runder, og antallet lagres per konto', async () => {
    expect(ITERATIONS).toBe(600_000);
    const auth = createLocalBackend({ iterations: 1000 });
    await auth.signUp('Kari', 'kari@eksempel.no', 'sterkt-passord');
    expect((await account('kari@eksempel.no'))?.iterations).toBe(1000);
  });

  it('eldre hash oppgraderes ved innlogging, og passordet virker fortsatt', async () => {
    const old = createLocalBackend({ iterations: 1000 });
    await old.signUp('Per', 'per@eksempel.no', 'sterkt-passord');
    const before = (await account('per@eksempel.no'))!;

    const auth = createLocalBackend({ iterations: 2000 });
    await expect(auth.signIn('per@eksempel.no', 'feil-passord')).rejects.toThrow();
    expect((await account('per@eksempel.no'))?.hash).toBe(before.hash);
    await auth.signIn('per@eksempel.no', 'sterkt-passord');
    const after = (await account('per@eksempel.no'))!;
    expect(after.iterations).toBe(2000);
    expect(after.salt).not.toBe(before.salt);
    expect(after.hash).toBe(await hashPassword('sterkt-passord', after.salt, 2000));
    await auth.signOut();
    await auth.signIn('per@eksempel.no', 'sterkt-passord');
    // En høyere verdi enn appens senkes aldri
    await createLocalBackend({ iterations: 1500 }).signIn('per@eksempel.no', 'sterkt-passord');
    expect((await account('per@eksempel.no'))?.iterations).toBe(2000);
  });

  it('kontoer uten lagret antall (før 1.4) leses som 210 000 runder', async () => {
    const salt = newSalt();
    const adb = new Dexie('gym-accounts');
    adb.version(1).stores({ accounts: 'id, &email', session: 'key' });
    await adb.table('accounts').add({
      id: 'legacy-1',
      email: 'gammel@eksempel.no',
      name: 'Gammel',
      salt,
      hash: await hashPassword('sterkt-passord', salt, LEGACY_ITERATIONS),
      created_at: '2025-01-01T00:00:00.000Z',
    });
    adb.close();
    // Uten oppgradering (samme antall): passordet virker med 210 000 runder
    expect((await createLocalBackend({ iterations: LEGACY_ITERATIONS }).signIn('gammel@eksempel.no', 'sterkt-passord')).id).toBe(
      'legacy-1',
    );
    expect((await account('gammel@eksempel.no'))?.iterations).toBeUndefined();
    // Med flere runder enn før: hashen lages på nytt
    await createLocalBackend({ iterations: LEGACY_ITERATIONS + 1 }).signIn('gammel@eksempel.no', 'sterkt-passord');
    expect((await account('gammel@eksempel.no'))?.iterations).toBe(LEGACY_ITERATIONS + 1);
  }, 20000);
});

async function account(email: string) {
  const adb = new Dexie('gym-accounts');
  adb.version(1).stores({ accounts: 'id, &email', session: 'key' });
  const a = await adb.table('accounts').where('email').equals(email).first();
  adb.close();
  return a as { salt: string; hash: string; iterations?: number } | undefined;
}
