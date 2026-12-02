export const GROCERIES_QUERY_KEYS = {
  all: ["groceries"] as const,
  detail: (planId: string) => ["groceries", "detail", planId] as const,
};
