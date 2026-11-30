// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '../test/render';
import { Stamp } from './Stamp';

describe('Stamp', () => {
  it('viser «Fullført», datoen og rekordene', () => {
    render(<Stamp date="2026-03-02T16:00:00.000Z" prs={3} />);
    const stamp = screen.getByRole('img', { name: 'Fullført 02.03.26, 3 rekorder' });
    expect(stamp.textContent).toContain('★ 3 PR');
  });
  it('uten rekorder står det bare dato', () => {
    render(<Stamp date="2026-03-02T16:00:00.000Z" prs={0} />);
    expect(screen.getByRole('img', { name: 'Fullført 02.03.26' }).textContent).not.toContain('PR');
  });
});
