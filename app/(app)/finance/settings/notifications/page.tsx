import { NotificationsSettings } from "@/components/finance/settings/notifications-settings";
import { SettingsSubpage } from "@/components/finance/settings/settings-subpage";

export default function NotificationsSettingsPage() {
  return (
    <SettingsSubpage title="Notifications">
      <NotificationsSettings />
    </SettingsSubpage>
  );
}
