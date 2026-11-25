export const CATEGORY_ORDER = [
  'finance',
  'health',
  'insurance',
  'legal',
  'identity',
  'property',
  'digital',
  'travel',
];

export const CATEGORY_IMAGES: Record<string, any> = {
  finance: require('../../assets/Cards/Finance.jpeg'),
  health: require('../../assets/Cards/health.jpeg'),
  insurance: require('../../assets/Cards/Insurance&Pollicies.jpeg'),
  legal: require('../../assets/Cards/Legal identity.jpeg'),
  identity: require('../../assets/Cards/personal Identity.jpeg'),
  property: require('../../assets/Cards/Property and vehicles.jpeg'),
  digital: require('../../assets/Cards/Digital.jpeg'),
  travel: require('../../assets/Cards/Travels&Visas.jpeg'),
};

export const CATEGORY_SUBTITLES: Record<string, string> = {
  finance: 'Keep your financial documents safe and organized.',
  health: 'Store prescriptions, lab reports, and health records safely.',
  insurance: 'Track policy certificates, coverage terms, and renewals.',
  legal: 'Safeguard agreements, deeds, and legal filings.',
  identity: 'Protect passports, IDs, and essential civil records.',
  property: 'Organize land titles, RC books, and ownership papers.',
  digital: 'Secure recovery keys, licenses, and digital credentials.',
  travel: 'Keep visas, tickets, and travel clearances ready.',
};
