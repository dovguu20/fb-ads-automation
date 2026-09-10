import type { Metadata } from 'next';
import { Manrope } from 'next/font/google';
import MetaPixel from '@/components/MetaPixel';
import AnalyticsConsentBanner from '@/components/AnalyticsConsent';
import './globals.css';

const manrope = Manrope({ variable: '--font-manrope', subsets: ['latin', 'cyrillic'] });

export const metadata: Metadata = {
  metadataBase: new URL('https://models.voltquay.com'),
  title: 'Europe Agency — работа на Онлике',
  description: 'Онлайн-сотрудничество в сфере создания фото- и видеоконтента с обучением и поддержкой команды.',
  robots: { index: false, follow: false },
  openGraph: {
    title: 'Europe Agency — работа на Онлике',
    description: 'Создание фото- и видеоконтента с обучением и поддержкой Europe Agency.',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'Europe Agency — работа на Онлике',
    description: 'Создание фото- и видеоконтента с обучением и поддержкой Europe Agency.',
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body className={manrope.variable}>
        {children}
        <MetaPixel />
        <AnalyticsConsentBanner />
      </body>
    </html>
  );
}
