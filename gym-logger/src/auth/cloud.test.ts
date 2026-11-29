import { describe, expect, it } from 'vitest';
import { confirmRedirect } from './cloud';

describe('email confirmation redirect', () => {
  it('points back to the app with ?confirmed=1 and no hash', () => {
    expect(confirmRedirect('https://x.github.io/Web-Appdevelopment/app/#/signup')).toBe('https://x.github.io/Web-Appdevelopment/app/?confirmed=1');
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
    await expect(createCloudBackend(fake({ id: 'x', identities: [] })).signUp('Sam', 'sam@x.com', 'Strong-password-26')).rejects.toBeInstanceOf(EmailTakenError);
    await expect(createCloudBackend(fake(null, { message: 'User already registered' })).signUp('Sam', 'sam@x.com', 'Strong-password-26')).rejects.toBeInstanceOf(EmailTakenError);
    expect(await createCloudBackend(fake({ id: 'x', identities: [{}] })).signUp('Sam', 'sam@x.com', 'Strong-password-26')).toEqual({ needsConfirmation: true });
  });
});
