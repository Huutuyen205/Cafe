import type { Metadata } from 'next';
import { PublicMenuView } from '@/components/menu/public-menu-view';

export const metadata: Metadata = {
  title: 'Thực đơn quán',
  description: 'Thực đơn đồ uống, bánh ngọt và topping dành cho khách tại quán.',
};

export default function PublicMenuPage() {
  return <PublicMenuView />;
}
