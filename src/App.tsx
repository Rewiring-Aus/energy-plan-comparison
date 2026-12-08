import './styles/global.css';
import { useMemo, useState } from 'react';
import { useUsageStore, baselineDaily } from './store/usageStore';
import { rankPlans, rankPlansOptimised, computeCost } from './lib/costEngine';
import { isArbitraging, type SynthInput } from './lib/usageModel';
import { PLAN_BY_ID, dnspForPostcode, plansForDnsp, passesFilters } from './lib/plans';
import { stateForPostcode } from './data/energyModel';
import { HomeModelSentence } from './components/UsageBuilder/HomeModelSentence';
import { HourlyProfileEditor } from './components/UsageBuilder/HourlyProfileEditor';
import { PlanList } from './components/PlanList/PlanList';

export default function App() {
  const period = useUsageStore((s) => s.period);
  const profile = useUsageStore((s) => s.profile);
  const selectedPlanId = useUsageStore((s) => s.selectedPlanId);
  const postcode = useUsageStore((s) => s.postcode);
  const showPlans = useUsageStore((s) => s.showPlans);
  const setShowPlans = useUsageStore((s) => s.setShowPlans);
  const home = useUsageStore((s) => s.home);
  const behaviours = useUsageStore((s) => s.behaviours);
  const effectiveness = useUsageStore((s) => s.effectiveness);
  const baselineAmount = useUsageStore((s) => s.baselineAmount);
  const baselineUnit = useUsageStore((s) => s.baselineUnit);
  const filters = useUsageStore((s) => s.filters);
  const manualProfile = useUsageStore((s) => s.manualProfile);

  // The Your Home panel collapses once plans are shown (so the usage graph below it comes into
  // view); it can be reopened with "Edit your home".
  const [homeOpen, setHomeOpen] = useState(true);

  // Bill the hand-edited scenario when one exists, otherwise the derived profile.
  const activeProfile = manualProfile ?? profile;

  // With battery/V2G arbitrage on, each plan is optimised to its OWN rates (per-plan dispatch) so
  // the ranking is a fair comparison — selecting one plan no longer re-prices the others. Skipped
  // when the user has hand-edited a scenario (manualProfile), which is billed as-is everywhere.
  const arbitraging = isArbitraging(behaviours) && !manualProfile;
  const synthBase: Omit<SynthInput, 'dispatchRates'> = useMemo(
    () => ({
      home,
      baselineDailyKwh: baselineDaily(baselineAmount, baselineUnit, period),
      includeSolar: home.solarKw > 0,
      effectiveness,
      behaviours,
      state: stateForPostcode(postcode),
    }),
    [home, baselineAmount, baselineUnit, period, effectiveness, behaviours, postcode],
  );

  const dnsp = dnspForPostcode(postcode);
  const plans = useMemo(() => plansForDnsp(dnsp), [dnsp]);
  const filteredPlans = useMemo(() => plans.filter((p) => passesFilters(p, filters, home)), [plans, filters, home]);
  const ranked = useMemo(
    () =>
      arbitraging
        ? rankPlansOptimised(filteredPlans, synthBase, { period })
        : rankPlans(filteredPlans, activeProfile, { period }),
    [arbitraging, filteredPlans, synthBase, activeProfile, period],
  );

  const activeResult = useMemo(() => {
    if (selectedPlanId) {
      const inRanked = ranked.find((r) => r.planId === selectedPlanId);
      if (inRanked) return inRanked;
      // Selected plan may be filtered out of the ranked list — still cost it directly so it can
      // drive the graph.
      const p = PLAN_BY_ID.get(selectedPlanId);
      if (p) return computeCost(p, activeProfile, { period });
    }
    return ranked[0];
  }, [ranked, selectedPlanId, activeProfile, period]);
  const activePlan = activeResult ? PLAN_BY_ID.get(activeResult.planId) : undefined;


  return (
    <div className="app">
      <header className="site">
        <div className="site-bar">
          <a className="site-logo" href="https://www.rewiringaustralia.org/">
            <img src={`${import.meta.env.BASE_URL}ra-logo-black.png`} alt="Rewiring Australia" />
          </a>
          <a className="nav-button" href="https://www.rewiringaustralia.org/">
            About Rewiring Australia
          </a>
        </div>
      </header>
      <div className="layout">
        <div className="left-col">
          <header className="app-header">
            <p className="eyebrow">Energy plan comparison</p>
            <h1>
              Find your <span className="hl">best energy plan</span>
            </h1>
            <p>
              Wondering about changing plans or trying to use the new 3 hours of free power? This tool will help
              you see if you can move your energy usage around during the day to save more on your bills.
            </p>
          </header>
          <HomeModelSentence open={homeOpen} collapsible={showPlans} onToggle={() => setHomeOpen((o) => !o)} />
          {showPlans && <HourlyProfileEditor activePlan={activePlan} activeResult={activeResult} />}
        </div>

        <div className="right-col">
          {showPlans ? (
            <PlanList
              ranked={ranked}
              activePlanId={activeResult?.planId}
              dnsp={dnsp}
              postcode={postcode}
              total={plans.length}
            />
          ) : (
            <div className="reveal-cta">
              <p className="reveal-lead">Once you've set up your home, let's see if we can save.</p>
              <p className="reveal-sub">
                See a fully ranked list of the <strong>{plans.length}</strong> plans available to you
                on the <strong>{dnsp ?? 'your'}</strong> network, and find out if moving your energy
                usage during the day could save you more.
              </p>
              <button
                className="reveal-btn"
                onClick={() => {
                  setShowPlans(true);
                  setHomeOpen(false);
                }}
                disabled={!dnsp}
              >
                Show my energy plan options
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
