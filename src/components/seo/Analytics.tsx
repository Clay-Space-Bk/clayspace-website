import Script from "next/script";
import { analytics } from "@/lib/integrations";

/* Site analytics — renders nothing unless configured (see .env.example).
   Plausible is cookieless and needs no consent banner. GA4 sets cookies: if
   you turn it on, add a consent banner first and say so in /privacy. */
export default function Analytics() {
    const { plausibleDomain, ga4Id } = analytics;
    return (
        <>
            {plausibleDomain && (
                <Script defer data-domain={plausibleDomain} src="https://plausible.io/js/script.js" strategy="afterInteractive" />
            )}
            {ga4Id && (
                <>
                    <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga4Id}`} strategy="afterInteractive" />
                    <Script id="ga4" strategy="afterInteractive">
                        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga4Id}',{anonymize_ip:true});`}
                    </Script>
                </>
            )}
        </>
    );
}
