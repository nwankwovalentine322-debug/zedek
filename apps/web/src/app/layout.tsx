import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Zedek — Solana AI Trading Agent',
  description: 'Real-time Solana memecoin intelligence with AI analysis, durable conversation threads, and live token monitoring.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-gray-950 text-gray-100 antialiased">{children}</body>
    </html>
  );
}
