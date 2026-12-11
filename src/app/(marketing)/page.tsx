import { Navbar } from "@/features/landing/components/navbar";
import { Hero } from "@/features/landing/components/hero";
import { ProblemSection } from "@/features/landing/components/problem-section";
import { WorkflowSection } from "@/features/landing/components/workflow-section";
import { FeaturesSection } from "@/features/landing/components/features-section";
import { ProductPreview } from "@/features/landing/components/product-preview";
import { UseCases } from "@/features/landing/components/use-cases";
import { TrustSection } from "@/features/landing/components/trust-section";
import { FaqSection } from "@/features/landing/components/faq";
import { FinalCta } from "@/features/landing/components/final-cta";
import { Footer } from "@/features/landing/components/footer";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar />
      <main className="flex-1">
        <Hero />
        <ProblemSection />
        <WorkflowSection />
        <FeaturesSection />
        <ProductPreview />
        <UseCases />
        <TrustSection />
        <FaqSection />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
