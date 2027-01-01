/**
 * Text of the public legal pages (/privacy, /terms, /security, /refund-policy). Pre-registration
 * drafts: StockKart is described as software operated by its founders, with no company name,
 * registered office or statutory officer. Keep every factual claim true of the running product
 * (service providers, sign-in limits, referral numbers) and bump LEGAL_LAST_UPDATED on any change.
 */

export const LEGAL_LAST_UPDATED = '1 January 2027';
export const LEGAL_CONTACT_EMAIL = 'stockkartofficial@gmail.com';
export const LEGAL_CONTACT_PHONES = ['+91-9828606899', '+91-8800107393'] as const;

export interface LegalSection {
  title: string;
  paragraphs?: readonly string[];
  items?: readonly string[];
  /** Ends the section with the support email and phone numbers. */
  contact?: boolean;
}

export interface LegalDocument {
  path: string;
  title: string;
  /** About and Contact are not policies, so they show no "Last updated" line. */
  hideLastUpdated?: boolean;
  description: string;
  intro: readonly string[];
  sections: readonly LegalSection[];
}

export const PRIVACY_POLICY: LegalDocument = {
  path: '/privacy',
  title: 'Privacy Policy',
  description: 'What StockKart collects, why, who it is shared with and your rights over it.',
  intro: [
    'StockKart is ERP and POS software for businesses, operated by its founders. This policy explains what information StockKart collects when you use our website, web app and related services, why we collect it, how we protect it, and your rights over it.',
    'We handle personal data in line with applicable Indian law, including the Digital Personal Data Protection Act, 2023, as its provisions apply and come into force.',
  ],
  sections: [
    {
      title: 'What we collect',
      items: [
        'Account details: name, email, phone number, and your password (stored only as a one-way hash), or your Google account email if you sign in with Google.',
        'Shop details: shop name, address, GSTIN, drug licence number and expiry, logo and invoice settings.',
        'Business records you enter: products, stock, purchases, sales, invoices, returns, customers, vendors, staff, attendance, payroll and accounting entries.',
        'Staff attendance from the Stockkart Team app: check-in and check-out times, distance from the shop and phone model. If the business turns on Away alerts and the worker agrees, also when the phone leaves and comes back to the shop area while checked in. We do not store fingerprints, face data or exact location. The app has its own privacy policy at /privacy/team-app.',
        'Cafe guests who order from a table QR code: name, phone number and what they ordered.',
        'Brokers who sell StockKart: name, contact details, address, qualification, Aadhaar number and bank details. Aadhaar and bank account numbers are stored encrypted.',
        'Invoice images: photos or PDFs you upload to scan bills.',
        'Payment details: for StockKart purchases, the amount, order and payment ids, and payment method type. Card, UPI and bank details are handled by Razorpay; we never see or store them.',
        'Technical data: device and browser type, IP address, pages used, error logs and performance data.',
      ],
    },
    {
      title: 'Why we use it',
      items: [
        'To provide the service: billing, stock, GST reports, accounting, HR and the other features you use.',
        'To process plan purchases, add-ons, vouchers, wallet credit and referral rewards.',
        'To pass cafe guest orders to the cafe.',
        'To verify brokers and pay their commission.',
        'To send service emails such as sign-in, password reset, receipts and important notices.',
        'To keep the service secure, fix problems and improve it.',
        'To meet legal obligations.',
      ],
      paragraphs: [
        'We do not sell your data, and we do not use your business records for advertising.',
      ],
    },
    {
      title: 'Who we share it with',
      paragraphs: [
        'We share data only with providers that help us run StockKart, and only what each needs:',
      ],
      items: [
        'MongoDB Atlas: database hosting.',
        'DigitalOcean: application hosting.',
        'Cloudflare and Netlify: website hosting and delivery.',
        'Amazon Web Services: storage of uploaded files.',
        'Razorpay: payments.',
        'OpenAI and Google (Gemini): reading text from invoice images you upload for scanning.',
        'Resend: sending emails.',
        'Grafana Cloud: error logs and performance monitoring.',
        'Google: sign-in with Google, only if you choose it.',
        'We may also disclose data when the law requires it, for example under a court order.',
      ],
    },
    {
      title: 'Where it is stored',
      paragraphs: [
        'Data is stored on servers run by the providers above, some of which are outside India.',
      ],
    },
    {
      title: 'How long we keep it',
      paragraphs: [
        'We keep your data while your account is active. After you close your account, we delete or anonymise it within 90 days, except records we must keep by law.',
      ],
    },
    {
      title: 'Your rights',
      paragraphs: ['You can ask us to:'],
      items: [
        'access the personal data we hold about you;',
        'correct or update it;',
        'delete it, subject to legal retention;',
        'withdraw your consent, which may mean we can no longer provide the service.',
        'You may nominate another person to exercise these rights for you.',
      ],
    },
    {
      title: 'If a business holds your details',
      paragraphs: [
        'A business that uses StockKart decides what it records about its own customers, guests and staff, and can see those records. If you are one of them, please ask that business first; you can also write to us.',
      ],
    },
    {
      title: 'Browser storage',
      paragraphs: [
        'We use browser storage to keep you signed in and to remember settings such as your theme. We do not use advertising or tracking cookies.',
      ],
    },
    {
      title: 'Children',
      paragraphs: ['StockKart is for businesses and is not meant for anyone under 18.'],
    },
    {
      title: 'Changes',
      paragraphs: [
        'If we change this policy, we will update the date above and tell you in the app or by email when the change is significant.',
      ],
    },
    {
      title: 'Grievance and Privacy Contact',
      paragraphs: [
        'For questions, complaints, or requests to access, correct or delete your information, contact StockKart Support and Privacy Contact. We acknowledge requests within 2 working days and resolve them within 30 days.',
      ],
      contact: true,
    },
  ],
};

export const TERMS_OF_SERVICE: LegalDocument = {
  path: '/terms',
  title: 'Terms of Service',
  description:
    'The terms for using StockKart: accounts, trial, plans, payments, referrals and liability.',
  intro: [
    'These Terms govern your access to and use of StockKart, ERP and POS software for businesses, operated by its founders. By creating an account or using StockKart, you agree to these Terms and our Privacy Policy.',
    'If you use StockKart for a shop or business, you confirm that you are authorised to accept these Terms on its behalf.',
  ],
  sections: [
    {
      title: 'The service',
      paragraphs: [
        'StockKart is ERP and POS software. The POS part covers billing at the counter, cafe tables and ordering by QR code. The ERP part covers stock, purchases, GST records, accounting, customers, vendors and staff. A business that needs only staff management can use the HR part on its own. The features you can use depend on your plan.',
        'Goods, food and services sold through StockKart are sold by the business using it, not by StockKart. Orders, payments, returns and complaints are between that business and its customer.',
      ],
    },
    {
      title: 'Your account',
      items: [
        'Give accurate details and keep your password safe.',
        'You are responsible for everything done under your account, including by staff you add.',
        'You must be 18 or older.',
      ],
    },
    {
      title: 'Free trial',
      paragraphs: [
        'New shops get a free trial; its length is shown in the app. When the trial ends, plan features are locked until you buy a plan. Your data is not deleted when the trial ends.',
      ],
    },
    {
      title: 'Plans and payment',
      items: [
        'Plans are sold for one year. Prices are shown in Indian rupees and are the full amount payable.',
        'Payments are collected through Razorpay. The payee name shown at checkout and on your receipt is the StockKart founder who operates the payment account.',
        'Plans do not renew automatically; you choose when to renew.',
        'All payments are final and non-refundable. See the Refund and Cancellation Policy.',
        'You can upgrade to a higher plan during your term. The unused value of your current plan is credited against the new one. A lower plan can be chosen once the current plan ends.',
        'A plan may cover a set number of staff, shown with the plan. To add more, you need an extra staff add-on or a higher plan.',
        'Add-ons end with your plan term, except OCR scan credits, which do not expire.',
        'Prices may change. A change does not affect a plan you have already paid for.',
      ],
    },
    {
      title: 'Vouchers, wallet credit and referrals',
      items: [
        'StockKart vouchers apply only to the plan or add-on they name, within their dates and limits, and have no cash value.',
        'Vouchers that a business gives its own customers are offers of that business, which is responsible for honouring them.',
        'Wallet credit can be used only on StockKart purchases. It cannot be withdrawn, exchanged for cash or transferred.',
        'Referral rewards: when a shop you referred buys a plan, you earn 10% of that purchase as wallet credit, added to your wallet as soon as the payment succeeds. Rewards are limited to 20 per year. If the purchase is later refunded or reversed, we may take the reward back from your wallet. We may cancel rewards gained through fake accounts or abuse.',
      ],
    },
    {
      title: 'Brokers',
      items: [
        'Brokers sell StockKart only after we approve them. Commission earned and the balance are shown in the broker account.',
        'A broker must complete KYC before withdrawing commission. A minimum withdrawal amount applies.',
        'Commission on a purchase that is later refunded or reversed is taken back, including from future commission if it was already paid out.',
      ],
    },
    {
      title: 'Acceptable use',
      paragraphs: ['Do not:'],
      items: [
        'break any law, including tax and drug-licensing rules;',
        "upload unlawful data, or another person's data without permission;",
        "try to access other shops' data, disrupt the service or get around plan limits;",
        'copy, resell or reverse-engineer the software.',
        'We may suspend accounts that break these rules.',
      ],
    },
    {
      title: 'Your data',
      paragraphs: [
        'Your business records belong to you. You allow us to store and process them only to provide the service, as described in our Privacy Policy. You remain responsible for the accuracy of your invoices, tax returns and other filings. StockKart is a tool and does not give tax or legal advice.',
      ],
    },
    {
      title: 'Availability',
      paragraphs: [
        'We work to keep StockKart available but do not promise uninterrupted or error-free service. We may change or remove features with reasonable notice.',
      ],
    },
    {
      title: 'Liability',
      paragraphs: [
        'To the extent the law allows, our total liability for any claim is limited to the amount you paid us in the 12 months before it. We are not liable for indirect losses such as lost profit or lost data. Keep your own copies of important records.',
      ],
    },
    {
      title: 'Ending your account',
      paragraphs: [
        'You can stop using StockKart at any time. We may close accounts that break these Terms. After closing, data is handled as described in the Privacy Policy.',
      ],
    },
    {
      title: 'Law and Disputes',
      paragraphs: [
        'These Terms are governed by the laws of India. Any dispute arising from the use of StockKart is subject to the jurisdiction of the competent courts under applicable Indian law.',
      ],
    },
    { title: 'Contact', contact: true },
  ],
};

export const SECURITY_POLICY: LegalDocument = {
  path: '/security',
  title: 'StockKart Security',
  description:
    'How StockKart protects your business information, and how to report a security issue.',
  intro: [
    'Protecting your business information matters to us. These are the measures we use today.',
  ],
  sections: [
    {
      title: 'How we protect your data',
      items: [
        'Encrypted connections: all traffic between your device and StockKart uses HTTPS (TLS).',
        'Encrypted storage: our database provider, MongoDB Atlas, encrypts data at rest.',
        'Backups: daily database backups.',
        'Passwords: stored only as one-way BCrypt hashes. We cannot see your password.',
        "Shop separation: every request is checked against the shop you belong to, so one shop cannot see another shop's data.",
        'Roles and permissions: owners control what each staff member can see and do.',
        'Separate admin access: StockKart staff use separate admin accounts. Admin sign-ins are rate-limited with temporary lockout, and admin actions are recorded in an audit log.',
        'Payments: plan purchases are handled by Razorpay. We never store the card, UPI or bank details you pay with.',
        'Monitoring: we monitor errors and performance to find problems early.',
      ],
    },
    {
      title: 'Reporting a security issue',
      paragraphs: [
        'Email us with the subject "Security". Please do not share the issue publicly until we have fixed it. We reply within 2 working days.',
      ],
      contact: true,
    },
    {
      title: 'What you can do',
      items: [
        "Use a strong password and don't share it.",
        'Give staff only the permissions they need.',
        'Remove staff accounts when people leave.',
      ],
    },
  ],
};

export const REFUND_POLICY: LegalDocument = {
  path: '/refund-policy',
  title: 'Refund and Cancellation Policy',
  description: 'Refund and cancellation terms for StockKart plans, add-ons and OCR credits.',
  intro: [
    'This policy covers subscriptions, add-ons, OCR credits and other paid services offered through StockKart.',
  ],
  sections: [
    {
      title: 'Refunds and cancellation',
      items: [
        'Try first: every new shop gets a free trial before paying.',
        'All payments are final. Plans, add-ons and OCR credits are non-refundable, whether used or not.',
        'Wallet credit and voucher discounts have no cash value and are never refunded.',
        'Failed or double charges: if money leaves your account but the purchase fails, or you are charged twice for the same order, contact us and we will return the extra amount to the original payment method within 5 to 7 working days through Razorpay.',
        'Cancellation: plans do not renew automatically, so there is nothing to cancel. A plan ends at the end of its term.',
      ],
    },
    { title: 'Refund requests and questions', contact: true },
  ],
};

export const ABOUT_PAGE: LegalDocument = {
  path: '/about',
  title: 'About StockKart',
  description:
    'StockKart is ERP and POS software for shops and businesses in India, run by its founders.',
  hideLastUpdated: true,
  intro: [
    'StockKart is ERP and POS software for shops and businesses in India: medical stores, groceries, cafes, sports shops and other retailers, and any business that needs only staff management.',
    'It brings billing, stock, purchases, GST records, accounting and staff into one place, so a business can run its day from one screen. StockKart is built and run by its founders.',
  ],
  sections: [
    {
      title: 'What StockKart does',
      items: [
        'Billing: fast invoices on thermal, A4 and dot-matrix printers.',
        'Cafes: tables, kitchen tickets and ordering by QR code.',
        'Stock: batches, expiry dates, low-stock and expiry alerts.',
        'Purchases: vendor bills, returns, and scanning printed invoices into stock.',
        'GST: GSTR-1 and other return reports ready to file.',
        'Accounting: ledgers, journal entries and reports.',
        'Staff: roles and permissions, attendance, leave and payroll. Also available on its own.',
      ],
    },
    {
      title: 'Try it',
      paragraphs: [
        'Every new shop gets a free trial. See the plans, or get in touch for help getting started.',
      ],
      contact: true,
    },
  ],
};

export const CONTACT_PAGE: LegalDocument = {
  path: '/contact',
  title: 'Contact us',
  description: 'Call or email StockKart for help with setup, billing, plans or your account.',
  hideLastUpdated: true,
  intro: ['We help with setup, billing, plans, refunds and anything else about StockKart.'],
  sections: [
    { title: 'Call or email', contact: true },
    {
      title: 'To help us help you faster',
      items: [
        'your shop name and the phone number or email you sign in with;',
        'what you were doing and what went wrong;',
        'a screenshot, if you can.',
      ],
    },
  ],
};

/** Footer and sign-up links, in display order. */
export const LEGAL_LINKS = [
  { label: 'Privacy', href: PRIVACY_POLICY.path },
  { label: 'Terms', href: TERMS_OF_SERVICE.path },
  { label: 'Security', href: SECURITY_POLICY.path },
  { label: 'Refunds', href: REFUND_POLICY.path },
] as const;
