import { afterEach, describe, expect, it } from "vitest";
import { assertEuropeAgencyRequest } from "../../src/meta/europe-agency-guard.js";

const keys = [
  "EA_META_ALLOWED_AD_ACCOUNT_ID",
  "EA_META_ALLOWED_OBJECT_IDS",
  "EA_META_ALLOW_ACTIVATION",
  "EA_META_ALLOW_DELETE",
  "EA_META_ALLOW_LIFETIME_BUDGET",
  "EA_META_ALLOW_BUDGET_SCHEDULES",
  "EA_META_ALLOW_SPEND_CAP_CHANGE",
  "EA_META_MAX_DAILY_BUDGET_CENTS",
] as const;

afterEach(() => {
  for (const key of keys) delete process.env[key];
});

describe("Europe Agency request guard", () => {
  it("allows the configured account and rejects another account", () => {
    process.env.EA_META_ALLOWED_AD_ACCOUNT_ID = "333990228720844";
    expect(() =>
      assertEuropeAgencyRequest("GET", "/act_333990228720844/campaigns", undefined),
    ).not.toThrow();
    expect(() =>
      assertEuropeAgencyRequest("GET", "/act_111/campaigns", undefined),
    ).toThrow(/rejected ad account/);
  });

  it("allows a paused campaign at the configured cap", () => {
    process.env.EA_META_ALLOWED_AD_ACCOUNT_ID = "333990228720844";
    process.env.EA_META_MAX_DAILY_BUDGET_CENTS = "300";
    const body = new URLSearchParams({ status: "PAUSED", daily_budget: "300" }).toString();
    expect(() =>
      assertEuropeAgencyRequest("POST", "/act_333990228720844/campaigns", body),
    ).not.toThrow();
  });

  it("rejects activation, excessive budgets, lifetime budgets, and deletes", () => {
    process.env.EA_META_ALLOWED_AD_ACCOUNT_ID = "333990228720844";
    process.env.EA_META_MAX_DAILY_BUDGET_CENTS = "300";
    expect(() =>
      assertEuropeAgencyRequest("POST", "/act_333990228720844/campaigns", "status=ACTIVE"),
    ).toThrow(/activation/);
    expect(() =>
      assertEuropeAgencyRequest("POST", "/act_333990228720844/campaigns", "status=PAUSED&daily_budget=301"),
    ).toThrow(/daily budget/);
    expect(() =>
      assertEuropeAgencyRequest("POST", "/act_333990228720844/campaigns", "status=PAUSED&lifetime_budget=300"),
    ).toThrow(/lifetime budget/);
    expect(() =>
      assertEuropeAgencyRequest("DELETE", "/act_333990228720844/campaigns", undefined),
    ).toThrow(/destructive delete/);
    expect(() =>
      assertEuropeAgencyRequest("POST", "/act_333990228720844/campaigns", "status=DELETED"),
    ).toThrow(/destructive status/);
    expect(() =>
      assertEuropeAgencyRequest("POST", "/act_333990228720844/adsets", "status=PAUSED&spend_cap=900"),
    ).toThrow(/spend-cap/);
  });

  it("requires account-level ad object creates to start paused", () => {
    process.env.EA_META_ALLOWED_AD_ACCOUNT_ID = "333990228720844";
    expect(() =>
      assertEuropeAgencyRequest("POST", "/act_333990228720844/campaigns", "name=EA_test"),
    ).toThrow(/requires all new ad objects/);
    expect(() =>
      assertEuropeAgencyRequest("POST", "/act_333990228720844/ads", "status=PAUSED"),
    ).not.toThrow();
  });

  it("requires explicit object ids for object-level writes", () => {
    process.env.EA_META_ALLOWED_AD_ACCOUNT_ID = "333990228720844";
    expect(() =>
      assertEuropeAgencyRequest("POST", "/123456789", "status=PAUSED"),
    ).toThrow(/unapproved object/);
    process.env.EA_META_ALLOWED_OBJECT_IDS = "123456789";
    expect(() =>
      assertEuropeAgencyRequest("POST", "/123456789", "status=PAUSED"),
    ).not.toThrow();
  });
});
