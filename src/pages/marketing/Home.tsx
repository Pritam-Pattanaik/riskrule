import HeroSection from '../../components/marketing/HeroSection';
import TrustTicker from '../../components/marketing/TrustTicker';
import LandingTagline from '../../components/marketing/LandingTagline';
import LeakCalculatorSection from '../../components/marketing/LeakCalculatorSection';
import WhoItsForSection from '../../components/marketing/WhoItsForSection';
import TraderJourneySection from '../../components/marketing/TraderJourneySection';
import RiskCalculator from '../../components/marketing/RiskCalculator';
import BentoGridSection from '../../components/marketing/BentoGridSection';
import AICoachSection from '../../components/marketing/AICoachSection';
import PricingSection from '../../components/marketing/PricingSection';
import FAQSection from '../../components/marketing/FAQSection';
import FinalCTASection from '../../components/marketing/FinalCTASection';

// SocialProofSection is left out on purpose: its testimonials and headline figures
// are unverified. Add it back once they are real and sourced.

export default function Home() {
  return (
    <div className="landing-home w-full bg-canvas font-sans text-primary">
      <HeroSection />
      <TrustTicker centered />
      <BentoGridSection />
      <LandingTagline />
      <TraderJourneySection />
      <RiskCalculator />
      <AICoachSection />
      <WhoItsForSection />
      <LeakCalculatorSection />
      <PricingSection />
      <FAQSection />
      <FinalCTASection />
    </div>
  );
}
