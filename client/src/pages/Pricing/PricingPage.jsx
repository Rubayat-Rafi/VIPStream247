import Container from "../../components/container/Container";
import PricingPlan from "../../components/PricingPlan/PricingPlan";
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
      <div className="mx-auto max-w-[1242px] py-2 sm:py-4">
        <PricingPlan />
      </div>
    </Container>
  );
};

export default PricingPage;
