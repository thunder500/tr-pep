/**
 * Meta (Facebook) Pixel helper.
 *
 * COMPLIANCE (non-negotiable): payloads carry NUMBERS ONLY (value + currency).
 * Never include product names, category names, or product IDs in any event
 * parameter or custom event. Meta scans pixel data for flagged research
 * compounds and will ban the ad account / domain. Purchase carries value +
 * currency only.
 *
 * The pixel ID is read from VITE_META_PIXEL_ID (statically inlined by Vite),
 * defaulting to the primary pixel. Set that env var to swap in a backup pixel.
 */

const ENV = import.meta.env as Record<string, string | undefined>;
export const META_PIXEL_ID = ENV.VITE_META_PIXEL_ID || "1687846248933433";

// Base loader that boots fbq and fires PageView. Injected once into the root
// document <head> (SSR-rendered, so it runs on the first load of every route).
export const metaPixelBootScript = `!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${META_PIXEL_ID}');
fbq('track', 'PageView');`;

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

// Round to cents so we never emit long floats.
const money = (n: number) => Math.round(n * 100) / 100;

// Internal: fire a standard event. No-ops during SSR or before fbq loads.
// Only value + currency are ever sent; no identifying fields.
function track(event: string, value?: number, currency = "USD") {
  if (typeof window === "undefined") return;
  const fbq = window.fbq;
  if (typeof fbq !== "function") return;
  if (typeof value === "number" && Number.isFinite(value)) {
    fbq("track", event, { value: money(value), currency });
  } else {
    fbq("track", event);
  }
}

export const trackViewContent = (value: number) => track("ViewContent", value);
export const trackAddToCart = (value: number) => track("AddToCart", value);
export const trackInitiateCheckout = (value: number) => track("InitiateCheckout", value);
export const trackPurchase = (value: number, currency = "USD") => track("Purchase", value, currency);
