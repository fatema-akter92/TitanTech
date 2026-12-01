import { Link } from 'react-router-dom'

import { useCategories } from '@/features/catalog/api'

/*
 * Site footer.
 *
 * The department column is built from the live category tree rather than a
 * hardcoded list, for the same reason the mega-menu is: a category added in
 * the admin should appear everywhere the taxonomy is shown, without a code
 * change.
 *
 * The static columns are genuinely static -- they are policy and contact
 * links, and inventing a data model for six hrefs would be worse than
 * writing them here.
 */

const HELP_LINKS = [
  { label: 'Delivery information', to: '/pages/delivery' },
  { label: 'Warranty and returns', to: '/pages/warranty' },
  { label: 'Payment methods', to: '/pages/payment' },
  { label: 'Contact us', to: '/pages/contact' },
]

const COMPANY_LINKS = [
  { label: 'About TitanTech', to: '/pages/about' },
  { label: 'Terms and conditions', to: '/pages/terms' },
  { label: 'Privacy policy', to: '/pages/privacy' },
]

const SHOP_LINKS = [
  { label: 'Today’s offers', to: '/offers' },
  { label: 'PC Builder', to: '/pc-builder' },
  { label: 'Compare products', to: '/compare' },
  { label: 'All brands', to: '/brands' },
]

function Column({ title, children }) {
  return (
    <div>
      <h2 className="mb-3.5 text-xs font-semibold uppercase tracking-wider text-white/90">{title}</h2>
      {children}
    </div>
  )
}

function LinkList({ links }) {
  return (
    <ul className="space-y-1">
      {links.map((link) => (
        <li key={link.to}>
          <Link
            to={link.to}
            className="flex min-h-[32px] items-center text-sm text-ink-inverse hover:text-white hover:underline"
          >
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  )
}

export default function StorefrontFooter() {
  const { data: categories } = useCategories()
  const departments = (categories ?? []).slice(0, 8)

  return (
    <footer className="mt-16 border-t-4 border-brand/80 bg-chrome text-ink-inverse">
      {/* Service promises. Each one is a claim this store can actually keep. */}
      <div className="border-b border-white/10 bg-white/[0.03]">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Nationwide delivery', 'Dhaka in 24-48 hours, the rest of Bangladesh in 2-4 days.'],
            ['Cash on delivery', 'Pay when it reaches you, or online with bKash, Nagad or a card.'],
            ['Official warranty', 'Every product carries the manufacturer’s warranty.'],
            ['Real support', 'Talk to someone who knows the products, not a script.'],
          ].map(([title, body]) => (
            <div key={title} className="flex gap-3.5">
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-white/10 text-brand"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none"
                     stroke="currentColor" strokeWidth="2">
                  <path d="M4 12.5l5 5L20 6.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <div>
                <p className="text-sm font-semibold text-white">{title}</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-inverse/85">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:grid-cols-2 lg:grid-cols-5">
        <div className="sm:col-span-2 lg:col-span-1">
          <Link to="/" className="flex items-center gap-1.5 text-lg font-semibold text-white">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6 text-brand"
                 fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M12 2.5l8 4.6v9.8l-8 4.6-8-4.6V7.1z" strokeLinejoin="round" />
              <path d="M8.5 9.5h7M12 9.5v6" strokeLinecap="round" />
            </svg>
            Titan<span className="text-brand">Tech</span>
          </Link>
          <p className="mt-3 text-sm leading-relaxed">
            Computers, components and electronics, delivered across Bangladesh.
          </p>
          <address className="mt-3 not-italic text-sm">
            <a href="tel:+8809600000000" className="block hover:text-white hover:underline">
              &#2547; 09600 000 000
            </a>
            <a
              href="mailto:support@titantech.example"
              className="block hover:text-white hover:underline"
            >
              support@titantech.example
            </a>
          </address>
        </div>

        <Column title="Shop">
          <LinkList links={SHOP_LINKS} />
        </Column>

        <Column title="Departments">
          <ul className="space-y-1">
            {departments.map((category) => (
              <li key={category.id}>
                <Link
                  to={`/c/${category.slug}`}
                  className="flex min-h-[32px] items-center text-sm text-ink-inverse hover:text-white hover:underline"
                >
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </Column>

        <Column title="Help">
          <LinkList links={HELP_LINKS} />
        </Column>

        <Column title="Company">
          <LinkList links={COMPANY_LINKS} />
        </Column>
      </div>

      <div className="border-t border-white/10 bg-black/15">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-ink-inverse/80 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {new Date().getFullYear()} TitanTech. All rights reserved.</p>
          <p>Cash on Delivery · bKash · Nagad · Rocket · Cards</p>
        </div>
      </div>
    </footer>
  )
}
