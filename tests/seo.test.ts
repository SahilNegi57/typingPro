import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { expect, it } from "vitest";

const html = readFileSync("index.html", "utf8");
const { document } = new JSDOM(html).window;
const meta = (key: string) => document.head.querySelector<HTMLMetaElement>(
  `meta[name="${key}"], meta[property="${key}"]`,
)?.content;
const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href;

it("exposes one verified, indexable homepage before React runs", () => {
  expect(document.head.querySelectorAll('meta[name="google-site-verification"]')).toHaveLength(1);
  expect(document.head.children[1].getAttribute("name")).toBe("google-site-verification");
  expect(meta("google-site-verification")).toBeTruthy();
  expect(meta("robots")).toBe("index, follow");
  expect(document.title).toBe("hillType – Free Typing Test & Typing Practice");
  expect(canonical).toMatch(/^https:\/\/[^?#]+\/$/);
  const sitemap = new JSDOM(readFileSync("public/sitemap.xml", "utf8"), {
    contentType: "application/xml",
  }).window.document;
  expect(sitemap.documentElement.namespaceURI).toBe("http://www.sitemaps.org/schemas/sitemap/0.9");
  expect([...sitemap.querySelectorAll("loc")].map((loc) => loc.textContent)).toEqual([canonical]);
});

it("keeps social previews and application data aligned with the homepage", () => {
  expect(meta("og:url")).toBe(canonical);
  expect(meta("twitter:card")).toBe("summary_large_image");
  expect(meta("description")).toBeTruthy();
  for (const prefix of ["og", "twitter"]) {
    expect(meta(prefix + ":title")).toBe(document.title);
    expect(meta(prefix + ":description")).toBe(meta("description"));
    expect(meta(prefix + ":image")).toBe(new URL("hilltype-preview.jpg", canonical).href);
  }
  const data = JSON.parse(document.querySelector('script[type="application/ld+json"]')!.textContent!);
  expect(data).toMatchObject({
    "@type": "WebApplication", name: "hillType", url: canonical,
    description: meta("description"), isAccessibleForFree: true,
    offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
  });
});
