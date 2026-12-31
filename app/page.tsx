import React from 'react';
import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingFeatures } from '@/components/marketing/MarketingFeatures';
import { MarketingProof } from '@/components/marketing/MarketingProof';
import { MarketingFrameworks } from '@/components/marketing/MarketingFrameworks';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';

export const dynamic = 'force-dynamic';

export default async function Home(): Promise<React.JSX.Element> {
  return (
    <div className="dark min-h-screen bg-[#080B0E] text-[#F0F3F6] selection:bg-accent-structure selection:text-white flex flex-col [color-scheme:dark]">
      <MarketingNav cloudEnabled={Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY)} />
      <main className="flex-1">
        <MarketingHero />
        <MarketingFeatures />
        <MarketingProof />
        <MarketingFrameworks />
      </main>
      <MarketingFooter />
    </div>
  );
}