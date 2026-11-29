export type SoftwareVersion = {
  releaseDate: string;
  changes: string[];
  description: string;
};

/** Current product build shown in the About popup. */
export const CURRENT_SOFTWARE = {
  product: 'IFRS Metrics',
  version: '1',
  buildDate: '2026-11-24',
} as const;

export const SOFTWARE_VERSIONS: SoftwareVersion[] = [
  {
    releaseDate: '2026-11-24',
    description: 'Initial Workspace Lab release with invitation flow, project create API wiring, and account menu About.',
    changes: [
      'Workspace Lab project manager and local project store',
      'Confirm invitation → sign-up with invited email',
      'Create project via VITE_PROJECTS_API_URL',
      'Account menu About popup and software versions page',
      'Pricing section card layout',
    ],
  },
  {
    releaseDate: '2026-10-15',
    description: 'Early preview of IFRS Lab landing, marketplace checkout draft, and Clerk auth shell.',
    changes: [
      'IFRS Metrics landing and illustrative lease schedule',
      'Loans & Deposits marketplace cart',
      'Clerk sign-in / sign-up routes',
      'Shared checkout review page',
    ],
  },
];

export type SoftwareLicense = {
  name: string;
  license: string;
  note?: string;
};

export const SOFTWARE_LICENSES: SoftwareLicense[] = [
  { name: 'IFRS Metrics (Stat Lab)', license: 'Proprietary', note: 'Property of IFRS Metrics. All rights reserved.' },
  { name: 'React', license: 'MIT' },
  { name: 'Vite', license: 'MIT' },
  { name: 'Clerk', license: 'Commercial / proprietary SDK terms' },
  { name: 'Lucide React', license: 'ISC' },
  { name: 'Wouter', license: 'MIT' },
  { name: 'Radix UI', license: 'MIT' },
];
