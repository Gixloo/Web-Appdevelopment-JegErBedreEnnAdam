import { t } from '../i18n';
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  /** local = lagret på denne enheten, cloud = Supabase-konto. */
  kind: 'local' | 'cloud';
  created_at: string;
}

export interface AuthBackend {
  kind: AuthUser['kind'];
  current(): Promise<AuthUser | null>;
  signUp(name: string, email: string, password: string): Promise<AuthUser | { needsConfirmation: true }>;
  signIn(email: string, password: string): Promise<AuthUser>;
  signOut(): Promise<void>;
  changePassword(oldPassword: string, newPassword: string): Promise<void>;
  deleteAccount(password: string): Promise<void>;
  resetPassword?(email: string): Promise<void>;
  /** Send bekreftelses-e-posten på nytt (lenken var utløpt/brukt, eller e-posten kom aldri). */
  resendConfirmation?(email: string): Promise<void>;
  /**
   * Lenken i bekreftelses-e-posten åpner appen med ?token_hash=…&type=email, og appen bekrefter selv
   * (så e-postfiltre som åpner lenken for å skanne den, ikke bruker den opp). Logger inn ved suksess.
   */
  completeEmailLink?(href: string): Promise<'ok' | 'failed' | null>;
  /** Varsler ved endringer som skjer utenfor appen (f.eks. utløpt sesjon). */
  subscribe?(cb: () => void): () => void;
}

/** Feil med en melding som kan vises direkte til brukeren. */
export class AuthError extends Error {}
/** Det finnes allerede en konto med e-posten (skjemaet viser «Logg inn» og «Glemt passord?»). */
export class EmailTakenError extends AuthError {}
/** Kontoen finnes, men e-posten er ikke bekreftet ennå (innloggingen viser «Send bekreftelsen på nytt»). */
export class NotConfirmedError extends AuthError {}

export const MIN_PASSWORD = 8;

export function validateSignUp(name: string, email: string, password: string) {
  if (!name.trim()) throw new AuthError(t('Skriv inn navnet ditt.', 'Enter your name.'));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
    throw new AuthError(t('E-postadressen ser ikke riktig ut.', "That email address doesn't look right."));
  if (password.length < MIN_PASSWORD)
    throw new AuthError(t(`Passordet må ha minst ${MIN_PASSWORD} tegn.`, `The password must be at least ${MIN_PASSWORD} characters.`));
}
