/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ENABLE_ANALYSIS_PAGE?: string;
  readonly VITE_SHOW_OTHER_GOV_UNIVERSITIES?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
