import type { Metadata } from 'next';
import { Manrope } from 'next/font/google';
import './globals.css';

const manrope = Manrope({ variable: '--font-manrope', subsets: ['latin', 'cyrillic'] });

export const metadata: Metadata = {
  metadataBase: new URL('https://studio-models-foundation.equal-flint-3356.chatgpt.site'),
  title: 'Studio Models — віддалена співпраця для креаторів',
  description: 'SFW-контент, підтримка команди та віддалений формат для повнолітніх креаторів у Європі.',
  robots: { index: false, follow: false },
  openGraph: {
    title: 'Studio Models — віддалена співпраця для креаторів',
    description: 'SFW-контент, підтримка команди та віддалений формат для повнолітніх креаторів у Європі.',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'Studio Models — віддалена співпраця для креаторів',
    description: 'Підготовча версія SFW-воронки для повнолітніх креаторів у Європі.',
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="uk">
      <body className={manrope.variable}>{children}</body>
    </html>
  );
}
