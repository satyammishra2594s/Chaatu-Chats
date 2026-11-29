import { describe, expect, it } from "vitest";
import {
  internalAuthAlias,
  isValidPassword,
  isValidUsername,
  normalizeUsername,
} from "./auth";

describe("username authentication contract", () => {
  it("normalizes usernames before validation", () => {
    expect(normalizeUsername("  Star_User  ")).toBe("star_user");
    expect(isValidUsername("  Star_User  ")).toBe(true);
  });

  it("builds an internal alias without asking for an email address", () => {
    expect(internalAuthAlias("Star_User")).toBe("star_user@orbit.invalid");
  });

  it("rejects invalid usernames and weak passwords", () => {
    expect(isValidUsername("ab")).toBe(false);
    expect(isValidUsername("has space")).toBe(false);
    expect(isValidPassword("short")).toBe(false);
    expect(isValidPassword("A-longer-password")).toBe(true);
  });
});
