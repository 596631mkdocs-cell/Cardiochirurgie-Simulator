import type { ScenarioRunner } from '@dsim/scenario';

/**
 * Round 5: who of the team is at the bed or on the way (and when), so the learner knows whom to ask and what waits for
 * whom (re-exploration for the surgeon, ECMO for the perfusionist). Shown once someone has been called.
 */
export function TeamPanel({ runner }: { runner: ScenarioRunner }) {
  const people = [...runner.team.map((m) => ({ id: m.id, label: m.label })), { id: 'reanimatieteam', label: 'Reanimatieteam' }, { id: 'verpleegkundige', label: 'Tweede verpleegkundige' }];
  const rows = people.flatMap((m) => {
    if (runner.present(m.id)) return [{ ...m, state: 'aan bed' }];
    const c = runner.calls.find((x) => x.who === m.id && x.phase === 'aankomst' && !x.delivered);
    return c ? [{ ...m, state: `onderweg, ca. ${runner.clock(c.at)}` }] : [];
  });
  if (!rows.length) return null;
  return (
    <section className="ipanel" aria-label="Team">
      <div className="ipanel-head"><h2>Team</h2></div>
      <ul className="team-list">
        {rows.map((r) => (
          <li key={r.id}><span>{r.label}</span><span className="muted small tab">{r.state}</span></li>
        ))}
      </ul>
    </section>
  );
}
