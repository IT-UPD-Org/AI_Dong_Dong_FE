import {
  CONTRIBUTOR_ROLES,
  ROLE_LABELS,
  type ContributorRecord,
  type ContributorRole,
  type ValidatedContributorsData,
} from "./contributor.types";

const VALID_ROLE_SET = new Set<string>(CONTRIBUTOR_ROLES);

export function isContributorRole(value: unknown): value is ContributorRole {
  return typeof value === "string" && VALID_ROLE_SET.has(value);
}

export function getRoleLabel(role: ContributorRole): string {
  return ROLE_LABELS[role];
}

/**
 * Theme-safe role badge classes aligned with UPD AI's Color of Jade tokens
 * (Moonlit Cream light mode & Black Jade dark mode).
 */
export const ROLE_BADGE_STYLES: Record<ContributorRole, string> = {
  manager: "border-brand/35 bg-brand-soft text-brand-text",
  developer: "border-brand/25 bg-brand/10 text-brand-text",
  designer: "border-border bg-elevated text-foreground",
  supporter: "border-border bg-surface text-fg-secondary",
  datalistor: "border-brand/20 bg-brand-soft/70 text-brand-text",
  idealer: "border-border bg-muted text-fg-secondary",
  visioner: "border-brand/30 bg-brand-soft/85 text-brand-text",
};

/**
 * Computes up to 2 uppercase initials from a contributor's name.
 * Strips common academic honorifics when multiple words are present.
 */
export function getInitials(name: string): string {
  const cleaned = name
    .trim()
    .replace(/^(Thầy|Cô|TS\.|ThS\.|PGS\.|GS\.|Sinh viên)\s+/i, "")
    .trim();

  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function sortByOrder(list: ContributorRecord[]): ContributorRecord[] {
  return [...list].sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return a.name.localeCompare(b.name, "vi");
  });
}

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export function filterContributors(
  list: ContributorRecord[],
  options: { query: string; role: ContributorRole | "all" },
): ContributorRecord[] {
  const normalizedQuery = normalizeSearchText(options.query);

  return list.filter((item) => {
    if (options.role !== "all" && item.role !== options.role) {
      return false;
    }

    if (!normalizedQuery) return true;

    const searchableFields = [
      item.name,
      item.specialty,
      item.department,
      getRoleLabel(item.role),
      ...item.badges,
    ];

    return searchableFields.some((field) =>
      normalizeSearchText(field).includes(normalizedQuery),
    );
  });
}

function validateSection(
  rawList: unknown,
  sectionName: "main_dev" | "other_contributors",
  seenIds: Set<string>,
  warnings: string[],
): ContributorRecord[] {
  if (!Array.isArray(rawList)) {
    warnings.push(
      `[contributors.json] Expected "${sectionName}" to be an array.`,
    );
    return [];
  }

  const validRecords: ContributorRecord[] = [];

  rawList.forEach((entry, index) => {
    const label = `${sectionName}[${index}]`;

    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      warnings.push(`[contributors.json] ${label} must be an object.`);
      return;
    }

    const record = entry as Record<string, unknown>;

    const id = typeof record.id === "string" ? record.id.trim() : "";
    if (!id) {
      warnings.push(`[contributors.json] ${label} is missing a valid string "id".`);
      return;
    }

    if (seenIds.has(id)) {
      warnings.push(
        `[contributors.json] Duplicate contributor id "${id}" at ${label}.`,
      );
      return;
    }

    const name = typeof record.name === "string" ? record.name.trim() : "";
    if (!name) {
      warnings.push(
        `[contributors.json] Contributor "${id}" at ${label} is missing a required "name".`,
      );
      return;
    }

    if (!isContributorRole(record.role)) {
      warnings.push(
        `[contributors.json] Contributor "${id}" (${name}) has invalid role "${String(record.role)}". Allowed roles: ${CONTRIBUTOR_ROLES.join(", ")}.`,
      );
      return;
    }

    let avatar = "";
    if (record.avatar !== undefined) {
      if (typeof record.avatar === "string") {
        avatar = record.avatar.trim();
      } else {
        warnings.push(
          `[contributors.json] Contributor "${id}" has non-string "avatar"; falling back to initials.`,
        );
      }
    }

    let specialty = "";
    if (record.specialty !== undefined) {
      if (typeof record.specialty === "string") {
        specialty = record.specialty.trim();
      } else {
        warnings.push(
          `[contributors.json] Contributor "${id}" has non-string "specialty".`,
        );
      }
    }

    let description = "";
    if (record.description !== undefined) {
      if (typeof record.description === "string") {
        description = record.description.trim();
      } else {
        warnings.push(
          `[contributors.json] Contributor "${id}" has non-string "description".`,
        );
      }
    }

    let department = "";
    if (record.department !== undefined) {
      if (typeof record.department === "string") {
        department = record.department.trim();
      } else {
        warnings.push(
          `[contributors.json] Contributor "${id}" has non-string "department".`,
        );
      }
    }

    let badges: string[] = [];
    if (record.badges !== undefined) {
      if (Array.isArray(record.badges)) {
        const invalidBadge = record.badges.some((b) => typeof b !== "string");
        if (invalidBadge) {
          warnings.push(
            `[contributors.json] Contributor "${id}" contains non-string entries in "badges".`,
          );
        }
        badges = record.badges
          .filter((b): b is string => typeof b === "string")
          .map((b) => b.trim())
          .filter(Boolean);
      } else {
        warnings.push(
          `[contributors.json] Contributor "${id}" has non-array "badges".`,
        );
      }
    }

    let order = index + 1;
    if (record.order !== undefined) {
      if (typeof record.order === "number" && Number.isFinite(record.order)) {
        order = record.order;
      } else {
        warnings.push(
          `[contributors.json] Contributor "${id}" has invalid "order"; using fallback order ${order}.`,
        );
      }
    }

    seenIds.add(id);
    validRecords.push({
      id,
      name,
      avatar,
      role: record.role,
      specialty,
      description,
      department,
      badges,
      order,
    });
  });

  return sortByOrder(validRecords);
}

/**
 * Validates raw JSON data from src/data/contributors.json.
 * Emits development console warnings for malformed entries rather than failing silently.
 */
export function validateContributorsData(
  raw: unknown,
  options?: { logWarnings?: boolean },
): ValidatedContributorsData {
  const warnings: string[] = [];

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    warnings.push("[contributors.json] Root value must be a JSON object.");
    if (options?.logWarnings ?? import.meta.env.DEV) {
      warnings.forEach((w) => console.warn(w));
    }
    return { mainDev: [], otherContributors: [], warnings };
  }

  const root = raw as Record<string, unknown>;
  const seenIds = new Set<string>();

  const mainDev = validateSection(root.main_dev, "main_dev", seenIds, warnings);
  const otherContributors = validateSection(
    root.other_contributors,
    "other_contributors",
    seenIds,
    warnings,
  );

  if ((options?.logWarnings ?? import.meta.env.DEV) && warnings.length > 0) {
    warnings.forEach((warning) => console.warn(warning));
  }

  return { mainDev, otherContributors, warnings };
}
