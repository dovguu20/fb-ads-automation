import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import FunnelOne from '@/components/FunnelOne';
import FunnelQuiz from '@/components/FunnelQuiz';
import FunnelPreview from '@/components/FunnelPreview';
import FunnelPriority from '@/components/FunnelPriority';
import FunnelApplyFirst from '@/components/FunnelApplyFirst';
import './funnel.css';
import './quiz.css';
import './preview.css';
import './priority.css';
import './apply-first.css';
import './mobile-preview.css';

export const metadata: Metadata = {
  title: 'Europe Agency — ищем моделей для Онлифанс',
  description: 'З/П от 3000$ до 10000$ в месяц и больше. Гибкий график, поддержка 24/7, полная анонимность.',
  robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function FunnelVariantPage({ params, searchParams }: { params: Promise<{ variant: string }>; searchParams: SearchParams }) {
  const { variant } = await params;
  const query = await searchParams;
  const supportedVariants = new Set(['f1-a', 'f1-b', 'f2-a', 'f2-b', 'f3-a', 'f3-b', 'f4-a', 'f4-b', 'f5-a', 'f5-b']);
  if (!supportedVariants.has(variant)) notFound();

  const device = Array.isArray(query.device) ? query.device[0] : query.device;
  if (device === 'mobile') {
    const forwarded = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (key === 'device' || value === undefined) return;
      if (Array.isArray(value)) value.forEach((item) => forwarded.append(key, item));
      else forwarded.set(key, value);
    });
    const source = `/f/${variant}${forwarded.size ? `?${forwarded.toString()}` : ''}`;
    return (
      <main className="mobile-preview-page">
        <div className="mobile-preview-label"><strong>Mobile preview</strong><span>390 × 844</span></div>
        <div className="mobile-preview-device">
          <div className="mobile-preview-island" />
          <iframe title={`Мобильный просмотр ${variant.toUpperCase()}`} src={source} />
        </div>
      </main>
    );
  }

  if (variant === 'f1-a' || variant === 'f1-b') return <FunnelOne variant={variant} />;
  if (variant === 'f2-a' || variant === 'f2-b') return <FunnelQuiz variant={variant} />;
  if (variant === 'f3-a' || variant === 'f3-b') return <FunnelPreview variant={variant} />;
  if (variant === 'f4-a' || variant === 'f4-b') return <FunnelPriority variant={variant} />;
  if (variant === 'f5-a' || variant === 'f5-b') return <FunnelApplyFirst variant={variant} />;
  notFound();
}
