function envFlag(name: string): boolean {
  return process.env[name]?.trim() === "1";
}

function firstPathSegment(path: string): string {
  return path.replace(/^\//, "").split("/", 1)[0] ?? "";
}

function parseBody(body: BodyInit | null | undefined): Record<string, string> {
  if (typeof FormData !== "undefined" && body instanceof FormData) {
    return Object.fromEntries(
      [...body.entries()].filter((entry): entry is [string, string] => typeof entry[1] === "string"),
    );
  }
  if (typeof body !== "string") return {};

  try {
    const parsed = JSON.parse(body) as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(parsed).map(([key, value]) => [key, String(value)]),
    );
  } catch {
    return Object.fromEntries(new URLSearchParams(body).entries());
  }
}

export function assertEuropeAgencyRequest(
  method: string,
  path: string,
  body: BodyInit | null | undefined,
): void {
  const allowedAccount = process.env.EA_META_ALLOWED_AD_ACCOUNT_ID?.trim();
  if (!allowedAccount) return;

  const normalizedAllowed = allowedAccount.replace(/^act_/, "");
  const first = firstPathSegment(path);
  const requestedAccount = /^act_(\d+)$/i.exec(first)?.[1];

  if (requestedAccount && requestedAccount !== normalizedAllowed) {
    throw new Error(`Europe Agency guard rejected ad account ${requestedAccount}`);
  }

  const isWrite = method === "POST" || method === "DELETE";
  if (!isWrite) return;

  if (/^\d+$/.test(first)) {
    const allowedObjects = new Set(
      (process.env.EA_META_ALLOWED_OBJECT_IDS ?? "")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean),
    );
    if (!allowedObjects.has(first)) {
      throw new Error(`Europe Agency guard rejected unapproved object ${first}`);
    }
  }

  if (method === "DELETE" && !envFlag("EA_META_ALLOW_DELETE")) {
    throw new Error("Europe Agency guard rejected a destructive delete");
  }

  const fields = parseBody(body);
  const requestedStatus = fields.status?.toUpperCase();
  if (requestedStatus === "ACTIVE" && !envFlag("EA_META_ALLOW_ACTIVATION")) {
    throw new Error("Europe Agency guard rejected activation without owner approval");
  }
  if (requestedStatus === "DELETED" || requestedStatus === "ARCHIVED") {
    throw new Error("Europe Agency guard rejected a destructive status change");
  }

  const isCreation = requestedAccount && /\/(campaigns|adsets|ads)$/i.test(path);
  if (isCreation && requestedStatus !== "PAUSED") {
    throw new Error("Europe Agency guard requires all new ad objects to be PAUSED");
  }

  if (fields.lifetime_budget !== undefined && !envFlag("EA_META_ALLOW_LIFETIME_BUDGET")) {
    throw new Error("Europe Agency guard rejected a lifetime budget");
  }

  if (fields.spend_cap !== undefined && !envFlag("EA_META_ALLOW_SPEND_CAP_CHANGE")) {
    throw new Error("Europe Agency guard rejected an account spend-cap change");
  }

  const maxDailyBudget = Number(process.env.EA_META_MAX_DAILY_BUDGET_CENTS ?? "0");
  const dailyBudget = Number(fields.daily_budget ?? "0");
  if (
    Number.isFinite(maxDailyBudget) &&
    maxDailyBudget > 0 &&
    Number.isFinite(dailyBudget) &&
    dailyBudget > maxDailyBudget
  ) {
    throw new Error(
      `Europe Agency guard rejected daily budget ${dailyBudget}; cap is ${maxDailyBudget}`,
    );
  }

  if (path.includes("/budget_schedules") && !envFlag("EA_META_ALLOW_BUDGET_SCHEDULES")) {
    throw new Error("Europe Agency guard rejected a budget schedule");
  }
}
