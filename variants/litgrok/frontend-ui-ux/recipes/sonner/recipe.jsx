import { useState } from 'react';
import { Toaster, toast } from 'sonner';
import './recipe.css';

// Inline, because the library's own theme rule wins over a style sheet.
const LOOK = { '--normal-bg': 'var(--c-ink)', '--normal-text': 'var(--c-canvas)', '--normal-border': 'var(--c-ink)', '--border-radius': 'var(--radius-md)', fontFamily: 'inherit' };

const START = [
  { id: 'ladder', name: 'Ladder 3', who: 'Mirela, plot 12', out: true },
  { id: 'barrow', name: 'Green barrow', who: 'Tobin, plot 7', out: true },
  { id: 'shears', name: 'Long shears', who: 'Ana, plot 31', out: true },
];

export default function Loans() {
  const [loans, setLoans] = useState(START);
  const set = (id, out) => setLoans((now) => now.map((loan) => (loan.id === id ? { ...loan, out } : loan)));
  // The row changes at once. The toast only says so and holds the way back.
  const giveBack = ({ id, name }) => {
    set(id, false);
    toast(`${name} is back in the shed`, { id, action: { label: 'Undo', onClick: () => set(id, true) } });
  };
  return (
    <main className="ui-container ui-section loans">
      <h1 className="ui-h1">Out of the shed today</h1>
      <ul className="loans__list">
        {loans.map((loan, at) => (
          <li key={loan.id}>
            <span><strong>{loan.name}</strong><br /><span className="ui-meta">{loan.out ? loan.who : 'Back in the shed'}</span></span>
            <button className="ui-btn" type="button" aria-label={`${loan.name} is back`} disabled={!loan.out} data-try={at === 0 ? '' : undefined} onClick={() => giveBack(loan)}>It is back</button>
          </li>
        ))}
      </ul>
      <Toaster position="bottom-center" duration={8000} style={LOOK} toastOptions={{ className: 'loans__toast' }} />
    </main>
  );
}
