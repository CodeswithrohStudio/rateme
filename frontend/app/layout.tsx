import type { Metadata } from 'next';
import './globals.css';
import { PrivyProviderWrapper } from '@/components/PrivyProviderWrapper';

export const metadata: Metadata = {
  title: 'RateMe — Put Your Money Where Your Rating Is',
  description:
    'A financially-staked anonymous friend rating app on Starknet. Stake STRK, rate your friends, expose the delulu.',
  openGraph: {
    title: 'RateMe — Rate Me or Pay Me',
    description: 'Anonymous friend ratings with real STRK stakes. Built on Starknet.',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <PrivyProviderWrapper>{children}</PrivyProviderWrapper>
      </body>
    </html>
  );
}
