import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../contexts/AuthContext', () => ({ AuthProvider: ({ children }: React.PropsWithChildren) => children }));
vi.mock('../components/theme/ThemeProvider', () => ({ ThemeProvider: ({ children }: React.PropsWithChildren) => children }));
vi.mock('../contexts/LanguageContext', () => ({ LanguageProvider: ({ children }: React.PropsWithChildren) => children }));
vi.mock('../router/AppRouter', () => ({ default: () => <main>Application ready</main> }));

import App from '../App';

describe('app startup', () => {
  it('renders the application immediately without a loading overlay or inert wrapper', () => {
    const { container } = render(<App />);
    expect(screen.getByText('Application ready')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(container.querySelector('[inert], [aria-busy="true"], .page-loader')).toBeNull();
  });
});
