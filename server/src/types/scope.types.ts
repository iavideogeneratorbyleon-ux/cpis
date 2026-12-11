export type ScopeGrant =
  | Readonly<{
      level: "global";
    }>
  | Readonly<{
      level: "project";
      project: string;
    }>
  | Readonly<{
      level: "module";
      project: string;
      module: string;
    }>;

export interface ResourceScope {
  readonly project: string;
  readonly module: string;
}

export type ScopeGrants =
  readonly ScopeGrant[];

export type ScopeLevel =
  ScopeGrant["level"];