
export const DECISION_CATEGORIES = [
  "technical",
  "architecture",
  "business",
  "product",
  "security",
  "design",
  "operational",
] as const;

export const DECISION_STATUSES = [
  "proposed",
  "approved",
  "deprecated",
  "rejected",
] as const;

export const IMPACT_LEVELS = [
  "low",
  "medium",
  "high",
] as const;

export type DecisionCategory =
  (typeof DECISION_CATEGORIES)[number];

export type DecisionStatus =
  (typeof DECISION_STATUSES)[number];

export type ImpactLevel =
  (typeof IMPACT_LEVELS)[number];


  export interface CreateProjectDecisionInput {
    project: string;
    module: string;
    title: string;
    description: string;
    rationale: string;
    category: DecisionCategory;
    impact: ImpactLevel;
    source: string;
    tags?: string[];
  }
  
  export interface ProjectDecisionFilters {
    project?: string;
    module?: string;
    category?: DecisionCategory;
    status?: DecisionStatus;
    impact?: ImpactLevel;
    tags?: string[];
  }
  
  export interface ProjectDecisionPagination {
    page?: number;
    limit?: number;
  }
  
