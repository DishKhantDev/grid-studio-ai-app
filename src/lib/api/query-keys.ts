/** One place for query keys, so invalidation always matches what was cached. */
export const queryKeys = {
  me: ["me"] as const,
  brands: {
    all: ["brands"] as const,
    list: (status: "active" | "archived" = "active") =>
      [...queryKeys.brands.all, "list", status] as const,
    detail: (brandId: string) => [...queryKeys.brands.all, "detail", brandId] as const,
    assets: (brandId: string) => [...queryKeys.brands.all, "assets", brandId] as const,
    memory: (brandId: string) => [...queryKeys.brands.all, "memory", brandId] as const,
  },
  history: {
    all: ["history"] as const,
    list: (brandId?: string) => [...queryKeys.history.all, brandId ?? "all"] as const,
  },
  grids: {
    all: ["grids"] as const,
    list: (filter: { brandId?: string } = {}) => [...queryKeys.grids.all, "list", filter] as const,
    detail: (gridId: string) => [...queryKeys.grids.all, "detail", gridId] as const,
    exports: (gridId: string) => [...queryKeys.grids.all, "exports", gridId] as const,
  },
  settings: {
    all: ["settings"] as const,
    ai: () => [...queryKeys.settings.all, "ai"] as const,
    allowedEmails: () => [...queryKeys.settings.all, "allowed-emails"] as const,
  },
};
