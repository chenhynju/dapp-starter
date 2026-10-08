import './globals.css';
import type { Metadata } from 'next';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'DApp Starter - 多租户 DApp 底座',
  description: 'SIWE 钱包登录 · 多租户 RBAC · 链上合约与交易跟踪',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
