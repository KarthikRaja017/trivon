import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import Providers from './providers';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta',
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'Trivon Stay - Smart PG Management Platform',
  description:
    'Smart and automated PG accommodation management platform for the Indian co-living ecosystem.',
  icons: {
    icon: '/head.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={plusJakartaSans.variable}>
      <body className="bg-background text-textPrimary antialiased min-h-screen">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
