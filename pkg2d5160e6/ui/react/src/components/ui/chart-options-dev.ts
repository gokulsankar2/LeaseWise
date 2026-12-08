// Internal to the chart option builders: the dev-mode flag behind their validation
// warnings. Deliberately NOT re-exported by `./chart-options`.

export const isDev = typeof import.meta !== 'undefined' && !!import.meta.env?.DEV;
