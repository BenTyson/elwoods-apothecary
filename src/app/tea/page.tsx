import type { Metadata } from 'next';
import { TeaGrove } from '@/components/woods/tea/TeaGrove';

export const metadata: Metadata = {
  title: 'The Tea Grove | El Woods',
  description: 'Small-batch loose-leaf tea and herbal blends from El Woods, blended by hand.',
};

export default function TeaPage() {
  return <TeaGrove />;
}
