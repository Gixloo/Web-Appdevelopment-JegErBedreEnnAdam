// Hjelpere for komponenttester (jsdom + fake-indexeddb). Hver test får sin egen lokale database.
// Helpers for component tests. Each test gets its own local database.
import 'fake-indexeddb/auto';
import { cleanup, render, type RenderOptions } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach } from 'vitest';
import { openUserDb } from '../db/dexie';
import type { AuthUser } from '../auth/types';

export const TEST_USER: AuthUser = {
  id: 'test-user',
  name: 'Ola',
  email: 'ola@example.com',
  kind: 'local',
  created_at: '2025-01-01T00:00:00.000Z',
};

// jsdom mangler noen nettleser-API-er appen bruker.
if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};

let n = 0;
/** Ny tom database for neste test. */
export function freshDb() {
  return openUserDb(`component-${Date.now()}-${++n}`);
}

export function renderWithRouter(ui: ReactElement, opts: RenderOptions & { path?: string } = {}) {
  return render(<MemoryRouter initialEntries={[opts.path ?? '/']}>{ui}</MemoryRouter>, opts);
}

afterEach(() => cleanup());
