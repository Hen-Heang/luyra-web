"use client";

import { useEffect } from "react";
import { NotificationPreferencesForm } from "@/components/finance/settings/notification-preferences-form";
import { PushNotificationSettings } from "@/components/finance/settings/push-notification-settings";
import { TelegramLinkSection } from "@/components/finance/settings/telegram-link-section";
import { usePreferences } from "@/lib/query/finance-queries";

/**
 * Every notification channel on one screen: email reports and the monthly
 * review (saved together), then Telegram and browser push, which keep their
 * own controls. Push permission is asked only when the user turns it on.
 */
export function NotificationsSettings() {
  const { data } = usePreferences();

  // Old deep links (/finance/settings#settings-telegram) land here with their
  // hash; scroll once the section exists.
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash || !data) return;
    document.querySelector(hash)?.scrollIntoView({ block: "start" });
  }, [data]);

  return (
    <div className="space-y-8">
      <NotificationPreferencesForm />

      <section id="settings-telegram" aria-labelledby="telegram-title" className="space-y-2">
        <div className="px-1">
          <h3 id="telegram-title" className="text-sm font-semibold">Telegram</h3>
          <p className="text-xs text-muted-foreground">Link a chat to receive reports there.</p>
        </div>
        <TelegramLinkSection />
      </section>

      <section id="settings-push-notifications" aria-labelledby="push-title" className="space-y-2">
        <div className="px-1">
          <h3 id="push-title" className="text-sm font-semibold">Push notifications</h3>
          <p className="text-xs text-muted-foreground">Browser alerts for budget and spending changes on this device.</p>
        </div>
        <PushNotificationSettings />
      </section>
    </div>
  );
}
