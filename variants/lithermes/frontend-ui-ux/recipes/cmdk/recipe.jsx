import { useEffect, useRef, useState } from 'react';
import { Command } from 'cmdk';
import './recipe.css';

const SHELVES = {
  'Go to': [['Loans due this week', 'late overdue return'], ['Seed drawer map', 'where find'], ['Opening hours', 'time closed']],
  Do: [['Record a returned tool', 'back give'], ['Book the cider press', 'reserve apple'], ['Print a shelf label', 'sticker']],
};

export default function Finder() {
  const box = useRef(null);
  const [said, setSaid] = useState('Nothing chosen yet.');
  const open = () => box.current.showModal();
  useEffect(() => {
    const press = (event) => {
      if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      if (box.current.open) box.current.close(); else open();
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, []);
  const choose = (name) => { setSaid(`${name} was chosen.`); box.current.close(); };
  return (
    <main className="ui-container ui-section finder">
      <h1 className="ui-h1">Shed desk</h1>
      <p className="ui-lead">Every page and every job, one key away.</p>
      <button className="ui-btn" type="button" data-try="" onClick={open}>Find a page or a job <kbd>Ctrl K</kbd></button>
      <p className="ui-meta" role="status">{said}</p>
      {/* A native dialog gives the focus trap, Esc and the shade for free. */}
      <dialog ref={box} className="ui-dialog finder__box" aria-label="Find a page or a job">
        <Command label="Find a page or a job" loop>
          <Command.Input placeholder="Try: late, apple, label" autoFocus />
          <Command.List>
            <Command.Empty>No page or job by that name.</Command.Empty>
            {Object.entries(SHELVES).map(([heading, rows]) => (
              <Command.Group key={heading} heading={heading}>
                {rows.map(([name, words]) => <Command.Item key={name} keywords={words.split(' ')} onSelect={() => choose(name)}>{name}</Command.Item>)}
              </Command.Group>
            ))}
          </Command.List>
        </Command>
      </dialog>
    </main>
  );
}
