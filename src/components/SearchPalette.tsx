import { Command } from 'cmdk';
import { useMemo, useState } from 'react';
import { ID, person } from '../domain/graph';
import { lifespan, shortName } from '../domain/names';
import { isVerified } from '../domain/provenance';
import { fold, searchPeople } from '../domain/search';
import { actions, useStore } from '../state/store';
import { HouseMark } from './ui';

const SUGGESTED = [ID.lourenco, ID.mariaRita, ID.benedita, ID.fernanda, ID.marceloCaetano, ID.afonsoIII, ID.afonsoHenriques, ID.charlemagne];

const COMMANDS: { label: string; key: string; run: () => void }[] = [
  { label: 'Astrolabe', key: '1', run: () => actions.setView('astrolabe') },
  { label: 'Chronos timeline', key: '2', run: () => actions.setView('chronos') },
  { label: 'Lineage atlas', key: '3', run: () => actions.setView('atlas') },
  { label: 'Pathfinder', key: 'P', run: () => actions.openPath() },
  { label: 'Ignite royal bloodline', key: 'I', run: actions.ignite },
  { label: 'Toggle verified only', key: 'V', run: actions.toggleVerified },
  { label: 'Toggle motion', key: 'M', run: actions.toggleMotion },
];

function Palette() {
  const verifiedOnly = useStore((s) => s.verifiedOnly);
  const [query, setQuery] = useState('');
  const found = useMemo(() => {
    const list = query.trim() ? searchPeople(query, 24) : SUGGESTED.map(person);
    return list.filter((p) => !verifiedOnly || isVerified(p.verification));
  }, [query, verifiedOnly]);
  const commands = COMMANDS.filter((c) => fold(c.label).includes(fold(query)));
  return (
    <Command.Dialog
      open
      onOpenChange={actions.setSearch}
      shouldFilter={false}
      label="Search people and commands"
      className="palette panel"
      overlayClassName="palette-overlay"
    >
      <Command.Input value={query} onValueChange={setQuery} placeholder="Name, place, year or ID" />
      <Command.List>
        <Command.Empty>No one matches “{query}”.</Command.Empty>
        {found.length > 0 && (
          <Command.Group heading={query.trim() ? 'People' : 'Start with'}>
            {found.map((p) => (
              <Command.Item key={p.id} value={p.id} onSelect={() => actions.reveal(p.id)}>
                <HouseMark house={p.house} />
                <span className="palette__name">
                  {shortName(p.id)}
                  <small>{p.role}</small>
                </span>
                <span className="num">{lifespan(p.id)}</span>
              </Command.Item>
            ))}
          </Command.Group>
        )}
        {commands.length > 0 && (
          <Command.Group heading="Go to">
            {commands.map((c) => (
              <Command.Item
                key={c.label}
                value={`command:${c.label}`}
                onSelect={() => {
                  actions.setSearch(false);
                  c.run();
                }}
              >
                <span className="palette__name">{c.label}</span>
                <kbd className="only-desktop">{c.key}</kbd>
              </Command.Item>
            ))}
          </Command.Group>
        )}
      </Command.List>
      <p className="palette__foot only-desktop">With someone selected, the arrow keys walk to parents, children, siblings and spouse.</p>
    </Command.Dialog>
  );
}

export function SearchPalette() {
  return useStore((s) => s.searchOpen) ? <Palette /> : null;
}
