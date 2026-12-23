import Container from "../../components/container/Container";
import PricingPlan, { PricingHighlights } from "../../components/PricingPlan/PricingPlan";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useSiteSettings } from "../../hooks/useSiteSettings";

const PricingPage = () => {
  const { brand } = useSiteSettings();
  usePageMeta({
    title: `Plans & Pricing — ${brand}`,
    description: `Choose your live sports streaming pass on ${brand}. Instant activation, multi-device access, and PPV events included.`,
  });

  return (
    <Container>
      <div className="mx-auto max-w-[1000px] py-4 sm:py-6">
        <div className="grid grid-cols-1 md:grid-cols-[430px_minmax(0,510px)] justify-center items-start gap-4 sm:gap-5">
          <div className="order-2 md:order-1">
            <PricingHighlights />
          </div>
          <div className="order-1 md:order-2">
            <PricingPlan />
          </div>
        </div>
      </div>
    </Container>
  );
};

export default PricingPage;
