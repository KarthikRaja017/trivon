import type { Metadata } from 'next';
import { Outfit, Public_Sans } from 'next/font/google';
import Providers from './providers';
import ToastViewport from '../components/ui/Toasts';
import './globals.css';

/** Centralised fonts: Outfit (display) + Public Sans (body). */
const outfit = Outfit({
  subsets: ['latin'],
  variable: '--font-outfit',
  weight: ['500', '600', '700', '800'],
  display: 'swap',
});

const publicSans = Public_Sans({
  subsets: ['latin'],
  variable: '--font-public-sans',
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Trivon Stay — Smart PG Management Platform',
  description:
    'Smart PG management for Indian co-living: residents, food tokens, billing, maintenance, inventory, staff and analytics in one platform.',
  icons: { icon: '/head.png' },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${outfit.variable} ${publicSans.variable}`}>
      <body className="bg-background text-textPrimary font-sans antialiased min-h-screen">
        <Providers>{children}</Providers>
        <ToastViewport />
      </body>
    </html>
  );
}
