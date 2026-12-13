const WEBSITE_URL = 'https://irvingdp.github.io/live-translator-chrome-ext/';

// The site has an English root and a Traditional Chinese /zh-tw/ copy.
export function websiteUrl(uiLanguage: string): string {
  return uiLanguage.toLowerCase().startsWith('zh') ? `${WEBSITE_URL}zh-tw/` : WEBSITE_URL;
}

// The store page's reviews tab. A store rating (GLOSSARY.md) can only be left
// there, by the viewer, signed in: no API sends one for them.
export const STORE_REVIEWS_URL =
  'https://chromewebstore.google.com/detail/ehgfnhdncllgdojcgchaehioknjloikn/reviews';
