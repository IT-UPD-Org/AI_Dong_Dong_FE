import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BrandLogo } from '../components/brand/BrandLogo';

const BASE = '/assets/brand/';

describe('UPD brand resources', () => {
  it('exposes one accessible name and local theme variants', () => {
    const { container } = render(<BrandLogo />);
    expect(screen.getByRole('img', { name: 'UPD AI' })).toBeInTheDocument();
    const images = container.querySelectorAll('img');
    expect(images).toHaveLength(2);
    expect(images[0]).toHaveAttribute('src', `${BASE}upd-logo-3d.png`);
    expect(images[0]).toHaveClass('dark:hidden');
    expect(images[1]).toHaveAttribute('src', `${BASE}upd-logo-3d-light.png`);
    expect(images[1]).toHaveClass('dark:block');
    expect(images[0]).toHaveAttribute('alt', '');
    expect(images[1]).toHaveAttribute('alt', '');
  });

  it('uses compact marks for space-constrained shells', () => {
    const { container } = render(<BrandLogo compact />);
    expect(container.querySelectorAll('img')[0]).toHaveAttribute('src', `${BASE}upd-mark-2d-green.png`);
    expect(container.querySelectorAll('img')[1]).toHaveAttribute('src', `${BASE}upd-mark-2d-white.png`);
  });

  it('uses the light logo on permanently dark surfaces regardless of theme', () => {
    const { container } = render(<BrandLogo onDark />);
    expect(container.querySelectorAll('img')).toHaveLength(1);
    expect(container.querySelector('img')).toHaveAttribute('src', `${BASE}upd-logo-3d-light.png`);
  });
});
