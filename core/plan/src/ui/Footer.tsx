import { MarketingFooter, Link } from '@inventory-platform/ui-kit';
import { LEGAL_LINKS } from '../model/legal';

export function Footer() {
  return (
    <MarketingFooter
      brand={<img src="/assets/logo/STOCKKART-3x.png" alt="StockKart" height={40} width={150} />}
      tagline="Complete inventory management solution for modern businesses."
      copyright="© 2026 StockKart. All rights reserved."
      meta={
        <>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/contact">Contact</Link>
        </>
      }
      columns={[
        {
          title: 'Product',
          links: (
            <>
              <Link href="/#features">Features</Link>
              <Link href="/plans">Pricing</Link>
              <Link href="/download">Desktop app</Link>
              <Link href="/signup">Free trial</Link>
            </>
          ),
        },
        {
          title: 'Company',
          links: (
            <>
              <Link href="/about">About</Link>
              <Link href="/contact">Contact</Link>
            </>
          ),
        },
        {
          title: 'Legal',
          links: (
            <>
              {LEGAL_LINKS.map((link) => (
                <Link key={link.href} href={link.href}>
                  {link.label}
                </Link>
              ))}
            </>
          ),
        },
      ]}
    />
  );
}
