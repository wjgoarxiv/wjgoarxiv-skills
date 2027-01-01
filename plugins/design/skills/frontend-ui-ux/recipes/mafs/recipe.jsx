import { useEffect, useRef } from 'react';
import { Coordinates, Line, Mafs, Point, Text, useMovablePoint } from 'mafs';
import 'mafs/core.css';
import './recipe.css';

const WALL = 4;
const clamp = (x) => Math.round(Math.min(3, Math.max(0.5, x)) * 10) / 10;
const judge = (out) => (out < 0.9 ? 'Too steep. It can tip back.' : out > 1.1 ? 'Too flat. The foot can slide.' : 'Safe to climb.');

// The library's point takes the arrow keys but has no name, so say what it is and where it stands.
function Handle({ point, label, min, max, now, text }) {
  const at = useRef(null);
  useEffect(() => {
    const names = { role: 'slider', 'aria-label': label, 'aria-valuemin': min, 'aria-valuemax': max, 'aria-valuenow': now, 'aria-valuetext': text };
    for (const [name, value] of Object.entries(names)) at.current.querySelector('.mafs-movable-point').setAttribute(name, value);
  });
  return <g ref={at}>{point.element}</g>;
}

export default function Ladder() {
  const foot = useMovablePoint([2.2, 0], { constrain: ([x]) => [clamp(x), 0], color: 'var(--c-accent)' });
  const out = foot.point[0];
  return (
    <main className="ui-container ui-section ladder">
      <h1 className="ui-h1">How far out should the foot be?</h1>
      <p className="ui-lead">The top rests 4 m up the wall. Drag the foot, or use the arrow keys.</p>
      <figure>
        <Mafs height={300} pan={false} viewBox={{ x: [0, 3.5], y: [0, 4.4], padding: 0.4 }}>
          <Coordinates.Cartesian xAxis={{ lines: 1 }} yAxis={{ lines: 1 }} />
          <Line.Segment point1={[0, 0]} point2={[0, 4.4]} weight={6} color="var(--c-ink)" />
          <Line.Segment point1={[0, WALL]} point2={foot.point} weight={4} color="var(--c-accent)" />
          <Point x={0} y={WALL} color="var(--c-ink)" />
          <Text x={out / 2 + 0.15} y={WALL / 2} attach="e" size={16} color="var(--c-ink)">{`${Math.hypot(out, WALL).toFixed(1)} m`}</Text>
          <Handle point={foot} label="Foot of the ladder" min={0.5} max={3} now={out} text={`${out.toFixed(1)} metres out`} />
        </Mafs>
        <figcaption role="status"><strong>{out.toFixed(1)} m out.</strong> {judge(out)}</figcaption>
      </figure>
      <button className="ui-btn" type="button" data-try="" onClick={() => foot.setPoint([WALL / 4, 0])}>Put it at 1 in 4</button>
    </main>
  );
}
