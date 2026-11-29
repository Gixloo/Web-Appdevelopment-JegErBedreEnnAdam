import { describe, expect, it } from 'vitest';
import { confirmRedirect } from './cloud';

describe('email confirmation redirect', () => {
  it('points back to the app with ?confirmed=1 and no hash', () => {
    expect(confirmRedirect('https://x.github.io/Web-Appdevelopment/app/#/signup')).toBe(
      'https://x.github.io/Web-Appdevelopment/app/?confirmed=1',
    );
  });
});

describe('email already in use', () => {
  it('recognises Supabase’s fake success (no identities) as an existing account', async () => {
    const { isExistingUser } = await import('./cloud');
    expect(isExistingUser({ identities: [] })).toBe(true);
    expect(isExistingUser({ identities: [{ provider: 'email' }] })).toBe(false);
    expect(isExistingUser({})).toBe(false);
    expect(isExistingUser(null)).toBe(false);
  });

  it('sign-up with a taken email throws EmailTakenError instead of asking for confirmation', async () => {
    const { createCloudBackend } = await import('./cloud');
    const { EmailTakenError } = await import('./types');
    const fake = (user: unknown, error: unknown = null) =>
      ({ auth: { signUp: async () => ({ data: { user, session: null }, error }) } }) as never;
    await expect(
      createCloudBackend(fake({ id: 'x', identities: [] })).signUp('Sam', 'sam@x.com', 'Strong-password-26'),
    ).rejects.toBeInstanceOf(EmailTakenError);
    await expect(
      createCloudBackend(fake(null, { message: 'User already registered' })).signUp('Sam', 'sam@x.com', 'Strong-password-26'),
    ).rejects.toBeInstanceOf(EmailTakenError);
    expect(await createCloudBackend(fake({ id: 'x', identities: [{}] })).signUp('Sam', 'sam@x.com', 'Strong-password-26')).toEqual({
      needsConfirmation: true,
    });
  });
});

describe('confirmation link outcome', () => {
  it('reads success and failure from the address Supabase sends people back to', async () => {
    const { confirmLanding } = await import('./cloud');
    const base = 'https://repgrade.app/app/?confirmed=1';
    expect(confirmLanding(`${base}#access_token=abc&type=signup`)).toBe('ok');
    expect(confirmLanding(base)).toBe('ok');
    expect(
      confirmLanding(`${base}#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired`),
    ).toBe('failed');
    expect(confirmLanding(`${base}&error=access_denied&error_code=otp_expired`)).toBe('failed');
    expect(confirmLanding('https://repgrade.app/app/#/login')).toBeNull();
  });

  it('login with an unconfirmed email throws NotConfirmedError, and a new confirmation can be sent', async () => {
    const { createCloudBackend } = await import('./cloud');
    const { NotConfirmedError } = await import('./types');
    let resent: unknown = null;
    const sb = {
      auth: {
        signInWithPassword: async () => ({ data: { user: null, session: null }, error: { message: 'Email not confirmed' } }),
        resend: async (args: unknown) => ((resent = args), { error: null }),
      },
    } as never;
    const b = createCloudBackend(sb);
    await expect(b.signIn('sam@x.com', 'Strong-password-26')).rejects.toBeInstanceOf(NotConfirmedError);
    await b.resendConfirmation!(' sam@x.com ');
    expect(resent).toMatchObject({ type: 'signup', email: 'sam@x.com' });
  });
});

describe('confirmation link handled by the app', () => {
  it('reads token_hash and type from the link', async () => {
    const { emailLinkParams } = await import('./cloud');
    expect(emailLinkParams('https://repgrade.app/app/?token_hash=abc123&type=email')).toEqual({ token_hash: 'abc123', type: 'email' });
    expect(emailLinkParams('https://repgrade.app/app/?token_hash=abc123')).toEqual({ token_hash: 'abc123', type: 'email' });
    expect(emailLinkParams('https://repgrade.app/app/?token_hash=abc&type=evil')).toBeNull();
    expect(emailLinkParams('https://repgrade.app/app/#/login')).toBeNull();
  });

  it('confirms with verifyOtp and reports success or failure', async () => {
    const { createCloudBackend } = await import('./cloud');
    let asked: unknown = null;
    const backend = (ok: boolean) =>
      createCloudBackend({
        auth: {
          verifyOtp: async (p: unknown) => (
            (asked = p),
            ok
              ? { data: { session: { access_token: 'x' } }, error: null }
              : { data: { session: null }, error: { message: 'Token has expired or is invalid' } }
          ),
        },
      } as never);
    expect(await backend(true).completeEmailLink!('https://repgrade.app/app/?token_hash=abc&type=email')).toBe('ok');
    expect(asked).toEqual({ token_hash: 'abc', type: 'email' });
    expect(await backend(false).completeEmailLink!('https://repgrade.app/app/?token_hash=abc&type=email')).toBe('failed');
    expect(await backend(true).completeEmailLink!('https://repgrade.app/app/#/')).toBeNull();
  });
});
