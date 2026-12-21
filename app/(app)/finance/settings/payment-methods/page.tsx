import { PaymentMethodsSection } from "@/components/finance/settings/payment-methods-section";
import { SettingsSubpage } from "@/components/finance/settings/settings-subpage";

export default function PaymentMethodsSettingsPage() {
  return (
    <SettingsSubpage title="Payment methods" description="Cards, cash and accounts you pay with.">
      <PaymentMethodsSection />
    </SettingsSubpage>
  );
}
