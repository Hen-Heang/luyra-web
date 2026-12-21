import { CategoriesSection } from "@/components/finance/settings/categories-section";
import { SettingsSubpage } from "@/components/finance/settings/settings-subpage";

export default function CategoriesSettingsPage() {
  return (
    <SettingsSubpage title="Categories" description="Group transactions and set budgets against them. A category still in use can't be deleted.">
      <CategoriesSection />
    </SettingsSubpage>
  );
}
