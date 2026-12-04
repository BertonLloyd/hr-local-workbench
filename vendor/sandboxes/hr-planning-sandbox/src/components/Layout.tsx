import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Header from '@/components/Header';
import { PlanProvider, usePlan } from '@/context/PlanContext';

function HostBridge() {
  const { currentPlanData, computeMetrics } = usePlan();
  useEffect(() => {
    if (!currentPlanData) return;
    const byDept = new Map<string, number>();
    for (const position of currentPlanData.positions) {
      const last = position.monthlyHeadcount[position.monthlyHeadcount.length - 1] ?? position.currentHeadcount;
      byDept.set(position.department, (byDept.get(position.department) ?? 0) + last);
    }
    (window as unknown as { __HR_SNAPSHOT?: unknown }).__HR_SNAPSHOT = {
      departments: [...byDept.entries()].map(([name, hc_plan]) => ({ name, hc_plan })),
      metrics: computeMetrics(currentPlanData),
    };
  }, [currentPlanData, computeMetrics]);
  return null;
}

export const Layout = () => {
  return (
    <PlanProvider>
      <HostBridge />
      <div className="min-h-screen bg-background flex flex-col">
        <Header />
        <main className="flex-1 w-full">
          <Outlet />
        </main>
      </div>
    </PlanProvider>
  );
};
