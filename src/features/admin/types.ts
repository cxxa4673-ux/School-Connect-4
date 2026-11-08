export interface ProviderStatus {
  readonly name: string;
  readonly configured?: boolean;
  readonly model?: string;
  readonly vision?: boolean;
}

export interface RuntimeHealth {
  readonly status?: string;
  readonly db?: string;
  readonly environment?: string;
  readonly timestamp?: string;
  readonly ai?: {
    readonly configured?: boolean;
    readonly activeProvider?: string | null;
    readonly lastSuccessProvider?: string | null;
    readonly lastSuccessAt?: string | null;
    readonly order?: string[];
    readonly chain?: ProviderStatus[];
  };
  readonly queue?: {
    readonly enqueued?: number;
    readonly completed?: number;
    readonly failed?: number;
    readonly pending?: number;
  };
}

export type RuntimeHealthOutcome =
  | { readonly ok: true; readonly data: RuntimeHealth }
  | { readonly ok: false; readonly message: string };
