import Planner from './Planner';

// One planner for every plan. The Basic, Gym and Individual differences live in the planner adapter.
export default function PlannerSwitch() {
  return <Planner />;
}
