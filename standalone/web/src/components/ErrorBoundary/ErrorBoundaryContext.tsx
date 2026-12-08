import React from 'react';

export interface ErrorBoundaryContextValue {
  reportError: (error: Error) => void;
}

export const ErrorBoundaryContext = React.createContext<ErrorBoundaryContextValue>({
  reportError: () => undefined,
});

export function useErrorBoundary() {
  const ctx = React.useContext(ErrorBoundaryContext);
  return { reportError: ctx.reportError };
}
