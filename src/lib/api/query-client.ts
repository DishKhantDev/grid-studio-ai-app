import { QueryCache, QueryClient } from "@tanstack/react-query";

import { ApiClientError } from "./client";

function isClientError(error: unknown): boolean {
  return error instanceof ApiClientError && error.status >= 400 && error.status < 500;
}

type QueryClientOptions = {
  /** Called when any request answers 401, so the app can send the user to sign in. */
  onSignedOut: () => void;
};

export function createQueryClient({ onSignedOut }: QueryClientOptions): QueryClient {
  const handleError = (error: unknown) => {
    if (error instanceof ApiClientError && error.status === 401) onSignedOut();
  };

  return new QueryClient({
    queryCache: new QueryCache({ onError: handleError }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Retry network and server errors, never 4xx: the answer will not change.
        retry: (failureCount, error) => !isClientError(error) && failureCount < 2,
        refetchOnWindowFocus: true,
      },
      mutations: {
        retry: false,
        onError: handleError,
      },
    },
  });
}
