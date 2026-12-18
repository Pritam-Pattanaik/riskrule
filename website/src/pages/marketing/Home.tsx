import HeroSection from '../../components/marketing/HeroSection';
import {
  HomeAnalyticsSection,
  HomeCalculatorsIntroSection,
  HomeDisciplineCheckSection,
  HomeDisciplineSection,
  HomeHowItWorksSection,
  HomeIntegrationsSection,
  HomeLunarAiSection,
  HomeMarketEventsSection,
  HomePricingSection,
  HomeTradeBlockingSection,
  HomeWorkspaceSection,
} from '../../components/marketing/HomeSeoSections';
import RiskCalculator from '../../components/marketing/RiskCalculator';
import RiskRewardCalculator from '../../components/marketing/RiskRewardCalculator';
import FAQSection from '../../components/marketing/FAQSection';
import FinalCTASection from '../../components/marketing/FinalCTASection';
import { Reveal } from '../../components/ui/Motion';

export default function Home() {
  return (
    <div className="landing-home w-full bg-canvas font-sans text-primary">
      <HeroSection />
      <HomeWorkspaceSection />
      <HomeHowItWorksSection />
      <HomeIntegrationsSection />
      <HomeAnalyticsSection />
      <HomeTradeBlockingSection />
      <HomeDisciplineSection />
      <HomeLunarAiSection />
      <HomeMarketEventsSection />
      <HomeCalculatorsIntroSection />
      <Reveal>
        <RiskCalculator />
      </Reveal>
      <Reveal>
        <RiskRewardCalculator />
      </Reveal>
      <HomeDisciplineCheckSection />
      <HomePricingSection />
      <FAQSection />
      <FinalCTASection />
    </div>
  );
}
