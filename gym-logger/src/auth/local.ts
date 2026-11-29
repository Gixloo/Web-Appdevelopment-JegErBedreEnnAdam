import Dexie, { type EntityTable } from 'dexie';
import { AuthError, MIN_PASSWORD, validateSignUp, type AuthBackend, type AuthUser, EmailTakenError } from './types';
import { hashPassword, ITERATIONS, LEGACY_ITERATIONS, newSalt, safeEqual } from './crypto';
import { userDbName } from '../db/dexie';
import { t } from '../i18n';

interface Account {
  id: string;
  email: string;
  name: string;
  salt: string;
  hash: string;
  /** PBKDF2-runder for denne hashen. Mangler på kontoer fra før 1.4 (= LEGACY_ITERATIONS). */
  iterations?: number;
  created_at: string;
}

class AccountsDB extends Dexie {
  accounts!: EntityTable<Account, 'id'>;
  session!: EntityTable<{ key: string; user_id: string }, 'key'>;
  constructor() {
    super('gym-accounts');
    this.version(1).stores({ accounts: 'id, &email', session: 'key' });
  }
}

const toUser = (a: Account): AuthUser => ({ id: a.id, email: a.email, name: a.name, kind: 'local', created_at: a.created_at });
const norm = (email: string) => email.trim().toLowerCase();

/**
 * Kontoer som bare finnes på denne enheten. Brukes når appen ikke har en server.
 * `iterations` kan settes lavere i tester; appen bruker alltid ITERATIONS.
 */
export function createLocalBackend(opts: { iterations?: number } = {}): AuthBackend {
  const adb = new AccountsDB();
  const rounds = opts.iterations ?? ITERATIONS;

  /** Ny hash med nytt salt og dagens antall runder. */
  async function credentials(password: string): Promise<Pick<Account, 'salt' | 'hash' | 'iterations'>> {
    const salt = newSalt();
    return { salt, hash: await hashPassword(password, salt, rounds), iterations: rounds };
  }

  async function verify(email: string, password: string): Promise<Account> {
    const acc = await adb.accounts.where('email').equals(norm(email)).first();
    // Regn ut en hash også når kontoen ikke finnes, så svartiden ikke røper hvilke e-poster som er registrert.
    const hash = await hashPassword(password, acc?.salt ?? newSalt(), acc ? (acc.iterations ?? LEGACY_ITERATIONS) : rounds);
    if (!acc || !safeEqual(hash, acc.hash)) throw new AuthError(t('Feil e-post eller passord.', 'Wrong email or password.'));
    // Riktig passord på en eldre hash: lag en ny med dagens antall runder (passordet har vi bare nå).
    // Correct password on an older hash: rehash with the current iteration count.
    if ((acc.iterations ?? LEGACY_ITERATIONS) < rounds) {
      const upgraded = { ...acc, ...(await credentials(password)) };
      await adb.accounts.put(upgraded);
      return upgraded;
    }
    return acc;
  }

  return {
    kind: 'local',

    async current() {
      const s = await adb.session.get('current');
      if (!s) return null;
      const acc = await adb.accounts.get(s.user_id);
      return acc ? toUser(acc) : null;
    },

    async signUp(name, email, password) {
      validateSignUp(name, email, password);
      if (await adb.accounts.where('email').equals(norm(email)).count()) {
        throw new EmailTakenError(
          t(
            'Det finnes allerede en konto med denne e-posten på denne enheten.',
            'There is already an account with this email on this device.',
          ),
        );
      }
      const acc: Account = {
        id: crypto.randomUUID(),
        email: norm(email),
        name: name.trim(),
        ...(await credentials(password)),
        created_at: new Date().toISOString(),
      };
      await adb.accounts.add(acc);
      await adb.session.put({ key: 'current', user_id: acc.id });
      return toUser(acc);
    },

    async signIn(email, password) {
      const acc = await verify(email, password);
      await adb.session.put({ key: 'current', user_id: acc.id });
      return toUser(acc);
    },

    async signOut() {
      await adb.session.delete('current');
    },

    async changePassword(oldPassword, newPassword) {
      const s = await adb.session.get('current');
      const acc = s && (await adb.accounts.get(s.user_id));
      if (!acc) throw new AuthError(t('Du er ikke logget inn.', "You're not logged in."));
      await verify(acc.email, oldPassword).catch(() => {
        throw new AuthError(t('Nåværende passord er feil.', 'Your current password is wrong.'));
      });
      if (newPassword.length < MIN_PASSWORD)
        throw new AuthError(
          t(`Nytt passord må ha minst ${MIN_PASSWORD} tegn.`, `The new password must be at least ${MIN_PASSWORD} characters.`),
        );
      await adb.accounts.put({ ...(await adb.accounts.get(acc.id))!, ...(await credentials(newPassword)) });
    },

    async deleteAccount(password) {
      const s = await adb.session.get('current');
      const acc = s && (await adb.accounts.get(s.user_id));
      if (!acc) throw new AuthError(t('Du er ikke logget inn.', "You're not logged in."));
      await verify(acc.email, password).catch(() => {
        throw new AuthError(t('Passordet er feil.', 'The password is wrong.'));
      });
      await adb.accounts.delete(acc.id);
      await adb.session.delete('current');
      await Dexie.delete(userDbName(acc.id));
    },
  };
}
