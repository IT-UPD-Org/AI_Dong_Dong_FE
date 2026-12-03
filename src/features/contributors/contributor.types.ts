export const CONTRIBUTOR_ROLES = [
  "manager",
  "developer",
  "designer",
  "supporter",
  "datalistor",
  "idealer",
  "visioner",
] as const;

export type ContributorRole = (typeof CONTRIBUTOR_ROLES)[number];

export interface ContributorRecord {
  id: string;
  name: string;
  avatar: string;
  role: ContributorRole;
  specialty: string;
  description: string;
  department: string;
  badges: string[];
  order: number;
}

export interface ContributorsDataFile {
  main_dev: ContributorRecord[];
  other_contributors: ContributorRecord[];
}

export interface ValidatedContributorsData {
  mainDev: ContributorRecord[];
  otherContributors: ContributorRecord[];
  warnings: string[];
}

/**
 * Single centralized mapping from JSON role enum values to human-readable labels.
 */
export const ROLE_LABELS: Record<ContributorRole, string> = {
  manager: "Manager",
  developer: "Developer",
  designer: "Designer",
  supporter: "Supporter",
  datalistor: "Datalistor",
  idealer: "Idealer",
  visioner: "Visioner",
};
