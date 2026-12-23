import { Command } from 'cmdk';
import { X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ID, person } from '../domain/graph';
import { lifespan, shortName } from '../domain/names';
import { isVerified } from '../domain/provenance';
import { fold, searchPeople } from '../domain/search';
import { actions, useStore } from '../state/store';
import { HouseMark } from './ui';

const SUGGESTED = [
  ID.lourenco,
  ID.mariaRita,
  ID.benedita,
  ID.manuelFrancisco,
  ID.albuquerque,
  ID.afonsoHenriques,
  ID.guilhermeI,
  ID.barbarossa,
  ID.alexiosI,
  ID.elCid,
  ID.vladimirGrande,
  ID.olavoII,
  ID.alfredGreat,
  ID.wifredo,
  ID.charlemagne,
  ID.arnulf,
];

const COMMANDS: { label: string; key: string; run: () => void }[] = [
  { label: 'Astrolábio', key: '1', run: () => actions.setView('astrolabe') },
  { label: 'Cronologia', key: '2', run: () => actions.setView('chronos') },
  { label: 'Atlas das casas e auditoria real', key: '3', run: () => actions.setView('atlas') },
  { label: 'Traçador de parentesco', key: 'P', run: () => actions.openPath() },
  { label: 'Acender a linhagem real', key: 'I', run: actions.ignite },
  { label: 'Apenas verificados', key: 'V', run: actions.toggleVerified },
  { label: 'Movimento ou calmo', key: 'M', run: actions.toggleMotion },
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
      label="Pesquisar pessoas e comandos"
      className="palette panel"
      overlayClassName="palette-overlay"
    >
      <div className="palette__head">
        <Command.Input value={query} onValueChange={setQuery} placeholder="Nome, lugar, ano ou ID" />
        <button
          type="button"
          className="icon-button"
          aria-label="Fechar pesquisa"
          onClick={() => actions.setSearch(false)}
          // Otherwise the palette takes Enter and opens the highlighted person.
          onKeyDown={(e) => { if (e.key === 'Enter') e.stopPropagation(); }}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <Command.List>
        <Command.Empty>Ninguém corresponde a «{query}».</Command.Empty>
        {found.length > 0 && (
          <Command.Group heading={query.trim() ? 'Pessoas' : 'Começar por'}>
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
          <Command.Group heading="Ir para">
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
      <p className="palette__foot only-desktop">Com uma pessoa selecionada, as setas percorrem pais, filhos, irmãos e cônjuge. Sem seleção, movem a malha.</p>
    </Command.Dialog>
  );
}

export function SearchPalette() {
  return useStore((s) => s.searchOpen) ? <Palette /> : null;
}
