/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly IFFR_METRICS_API_URL?: string;
  readonly VITE_CLERK_PUBLISHABLE_KEY?: string;
  readonly VITE_CLERK_PROXY_URL?: string;
  readonly VITE_POCKETSFLOW_API_KEY?: string;
  readonly VITE_POCKETSFLOW_SUCCESS_URL?: string;
  readonly VITE_POCKETSFLOW_CANCEL_URL?: string;
  readonly VITE_PROJECTS_API_URL: string;
  readonly VITE_INVITATION_API_URL: string;
  readonly VITE_WORKSPACE_API_URL: string;
  readonly VITE_USERS_API_URL: string;
  readonly VITE_DATASET_WORKFLOW_API_URL?: string;
  readonly VITE_PAYMENTS_MODE: string;
  readonly VITE_PF_LIVE_PAYMENTS_API_KEY: string;
  readonly VITE_PF_TEST_PAYMENTS_API_KEY: string;
  readonly VITE_PF_SUCCESS_CALLBACK_BACKEND: string;
  readonly VITE_PF_SUCCESS_URL_FRONTEND: string;
  readonly VITE_DEFAULT_ERROR_URL: string;
  readonly VITE_WORKSPACE_MODE: boolean;

}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}



