/** One place for query keys, so invalidation always matches what was cached. */
export const queryKeys = {
  me: ["me"] as const,
  brands: {
    all: ["brands"] as const,
    list: () => [...queryKeys.brands.all, "list"] as const,
  },
};
