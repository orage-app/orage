import { useMemo } from 'react';
import { getPassedCycles, PassedCycle } from '../domain/forecast';
import { useCycleStore } from '../store/cycleStore';

// The storms before the current one, newest first, worked out again only when the log changes
// (it walks every day of every past cycle).
export function usePassedCycles(): PassedCycle[] {
  const settings = useCycleStore((s) => s.settings);
  const currentCycle = useCycleStore((s) => s.currentCycle);
  const history = useCycleStore((s) => s.history);
  return useMemo(
    () => (settings && currentCycle ? getPassedCycles(settings, currentCycle, history) : []),
    [settings, currentCycle, history]
  );
}
