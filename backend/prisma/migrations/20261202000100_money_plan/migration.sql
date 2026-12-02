-- Money plan. Additive only: a new PlanLine table, a nullable marker on BudgetPlan and a defaulted
-- kind on SavingsGoal, so every existing row, transaction, EMI and balance is left as it was.
ALTER TABLE "BudgetPlan" ADD COLUMN "linesSetUpAt" TIMESTAMP(3);

ALTER TABLE "SavingsGoal" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'GOAL';
ALTER TABLE "SavingsGoal" ADD CONSTRAINT "SavingsGoal_kind_check" CHECK ("kind" IN ('GOAL', 'EMERGENCY'));

CREATE TABLE "PlanLine" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "step" TEXT NOT NULL,
    "kind" TEXT,
    "investType" TEXT,
    "name" VARCHAR(50) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "goalId" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlanLine_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PlanLine_amount_check" CHECK ("amount" >= 0),
    CONSTRAINT "PlanLine_step_check" CHECK ("step" IN ('INCOME', 'NEEDS', 'SAVE', 'WANTS'))
);

CREATE INDEX "PlanLine_planId_step_sortOrder_idx" ON "PlanLine"("planId", "step", "sortOrder");
CREATE INDEX "PlanLine_goalId_idx" ON "PlanLine"("goalId");

ALTER TABLE "PlanLine" ADD CONSTRAINT "PlanLine_planId_fkey" FOREIGN KEY ("planId") REFERENCES "BudgetPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlanLine" ADD CONSTRAINT "PlanLine_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "SavingsGoal"("id") ON DELETE SET NULL ON UPDATE CASCADE;
