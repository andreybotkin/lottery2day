"use client";

import Script from "next/script";
import { useEffect } from "react";
import { forgetAnalytics, useConsent } from "./store";

/** Google Tag Manager, loaded only after the visitor agreed. Advertising stays off for everyone. */
export function Analytics({ containerId }: { containerId: string }) {
  const consent = useConsent();

  // Google Analytics writes its cookies once more while a page closes, so they are removed on
  // the page that follows the withdrawal.
  useEffect(() => {
    if (consent === "denied" || consent === "undecided") forgetAnalytics();
  }, [consent]);

  if (consent !== "granted") return null;
  return (
    <>
      <Script id="google-tag" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('consent', 'default', {
  analytics_storage: 'granted',
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied'
});
gtag('js', new Date());`}
      </Script>
      <Script
        src={`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(containerId)}`}
        strategy="afterInteractive"
      />
    </>
  );
}
