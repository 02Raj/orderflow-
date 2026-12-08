/** Public site identity. Product name: OrderNFlow; domain: ordernflow.com */
export const SITE_DOMAIN = "ordernflow.com";
export const SITE_URL = `https://www.${SITE_DOMAIN}`;
export const MAIL = {
  hello: `hello@${SITE_DOMAIN}`,
  privacy: `hello@${SITE_DOMAIN}`,
  security: `hello@${SITE_DOMAIN}`,
  sender: `OrderNFlow <hello@${SITE_DOMAIN}>`,
} as const;
