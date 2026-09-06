import type { Metadata } from 'next';
import ConceptGallery from '@/components/ConceptGallery';
import './concepts.css';

export const metadata: Metadata = {
  title: 'Europe Agency — дизайн-концепти',
  description: 'Три mobile-first напрямки дизайну для нового лендингу Europe Agency.',
  robots: { index: false, follow: false },
};

export default function ConceptsPage() {
  return <ConceptGallery />;
}
