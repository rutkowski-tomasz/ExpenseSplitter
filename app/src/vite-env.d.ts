/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module 'react-helmet' {
  import type { ComponentType, ReactNode } from 'react';

  export const Helmet: ComponentType<{ children?: ReactNode }>;
}
