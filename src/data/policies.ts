import rawPolicies from './policies.json';

export interface PolicyFact {
  label: string;
  value: string;
}

export interface PolicySection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface PolicyPageData {
  slug: string;
  path: string;
  navLabel: string;
  title: string;
  description: string;
  lead: string;
  facts: PolicyFact[];
  sections: PolicySection[];
}

export interface PoliciesBundle {
  brandName: string;
  initiative: string;
  siteUrl: string;
  email: string;
  country: string;
  founders: string;
  lastUpdated: string;
  pages: PolicyPageData[];
}

export const POLICIES_DATA = rawPolicies as PoliciesBundle;

export function findPolicyByPath(pathname: string): PolicyPageData | null {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return POLICIES_DATA.pages.find((p) => p.path === normalized) || null;
}
