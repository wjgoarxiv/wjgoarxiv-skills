import { Drawer } from 'vaul';
import './recipe.css';

const STOPS = [['10:05', 'Mill Quay', 'Step-free'], ['10:20', 'Heron Steps', '14 steps'], ['10:42', 'Sluice House', 'Step-free']];

export default function Crossing() {
  return (
    <main className="ui-container ui-section crossing">
      <h1 className="ui-h1">10:05 boat to Sluice House</h1>
      <p className="ui-lead">37 minutes, on time, boards at pontoon B.</p>
      <Drawer.Root shouldScaleBackground={false}>
        <Drawer.Trigger className="ui-btn" data-try="">See the stops</Drawer.Trigger>
        <Drawer.Portal>
          <Drawer.Overlay className="crossing__shade" />
          <Drawer.Content className="crossing__sheet">
            <Drawer.Handle className="crossing__grip" />
            <Drawer.Title className="ui-h2">Stops on this crossing</Drawer.Title>
            <Drawer.Description className="ui-body">The boat waits two minutes at each.</Drawer.Description>
            <ol>
              {STOPS.map(([time, name, access]) => <li key={name}><span>{time}</span><strong>{name}</strong><span>{access}</span></li>)}
            </ol>
            <Drawer.Close className="ui-btn">Close</Drawer.Close>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </main>
  );
}
