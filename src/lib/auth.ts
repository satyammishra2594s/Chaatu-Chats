export const RESERVED_OWNER_USERNAME = "sattu";

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidUsername(value: string): boolean {
  return /^[a-z0-9_]{3,24}$/.test(normalizeUsername(value));
}

export function internalAuthAlias(username: string): string {
  return `${normalizeUsername(username)}@orbit.invalid`;
}

export function isValidPassword(value: string): boolean {
  return value.length >= 12 && value.length <= 128;
}
