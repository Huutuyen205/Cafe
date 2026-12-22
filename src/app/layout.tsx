import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Hệ thống Quản lý Quán Cafe — POS & KDS',
  description: 'Hệ thống bán hàng tại quầy POS, sơ đồ 20 bàn, quầy pha chế KDS và chốt ca',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
