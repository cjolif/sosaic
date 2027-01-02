import { computeSosaNumbers, type FamilyTree, mostRecentlyBorn } from '@sosaic/gedcom';
import { useMemo, useState } from 'react';
import useSWRMutation from 'swr/mutation';
import styles from './App.module.css';
import { uploadGedcomFile } from './api/upload-gedcom-file';
import { GedcomFileInput } from './components/GedcomFileInput';
import { GenerationView } from './components/GenerationView';
import { IndividualDetails } from './components/IndividualDetails';
import { IndividualList } from './components/IndividualList';
import { type View, ViewSwitch } from './components/ViewSwitch';
import { FamilyTreeIndex } from './family-tree/family-tree-index';

export function App() {
  const {
    trigger,
    data: familyTree,
    error,
    isMutating,
  } = useSWRMutation<FamilyTree, Error, string, File>('family-trees/parse', (_key, { arg }) =>
    uploadGedcomFile(arg),
  );
  const [selectedId, setSelectedId] = useState<string>();
  const [chosenSosaRootId, setChosenSosaRootId] = useState<string>();
  const [view, setView] = useState<View>('list');

  const index = useMemo(() => familyTree && new FamilyTreeIndex(familyTree), [familyTree]);
  const selected = selectedId === undefined ? undefined : index?.individual(selectedId);
  const sosaRoot =
    (chosenSosaRootId === undefined ? undefined : index?.individual(chosenSosaRootId)) ??
    (familyTree && mostRecentlyBorn(familyTree));
  const sosaNumbers = useMemo(
    () =>
      familyTree && sosaRoot
        ? computeSosaNumbers(familyTree, sosaRoot.id)
        : new Map<string, never>(),
    [familyTree, sosaRoot],
  );

  const handleFileSelected = (file: File) => {
    setSelectedId(undefined);
    setChosenSosaRootId(undefined);
    // Errors are rendered from the mutation state.
    trigger(file).catch(() => undefined);
  };

  const treeClassName = selected ? styles.treeWithDetails : styles.tree;
  const contentClassName = `${styles.content} ${view === 'tree' ? treeClassName : styles.list}`;

  return (
    <div className={styles.layout}>
      <header className={styles.header}>
        <h1>Sosaic</h1>
        {index && <ViewSwitch view={view} onChange={setView} />}
        <GedcomFileInput disabled={isMutating} onFileSelected={handleFileSelected} />
      </header>

      {isMutating && <p role="status">Reading file…</p>}
      {error && <p role="alert">{error.message}</p>}

      {index && (
        <main className={contentClassName}>
          {view === 'list' ? (
            <div className={styles.sidebar}>
              <p>
                {sosaRoot ? (
                  <>
                    Sosa root:{' '}
                    <button
                      type="button"
                      className={styles.link}
                      onClick={() => {
                        setSelectedId(sosaRoot.id);
                      }}
                    >
                      {sosaRoot.name.full}
                    </button>
                  </>
                ) : (
                  'No Sosa root: set one from the details of an individual.'
                )}
              </p>
              <IndividualList
                individuals={index.familyTree.individuals}
                sosaNumbers={sosaNumbers}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />
            </div>
          ) : (
            <GenerationView
              familyTree={index.familyTree}
              sosaRootId={sosaRoot?.id}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          )}
          {selected && (
            <IndividualDetails
              individual={selected}
              sosaNumbers={sosaNumbers.get(selected.id)}
              isSosaRoot={selected.id === sosaRoot?.id}
              onSetSosaRoot={setChosenSosaRootId}
              relatives={index.relativesOf(selected)}
              citedSources={index.citedSourcesOf(selected)}
              onSelect={setSelectedId}
            />
          )}
          {!selected && view === 'list' && (
            <p className={styles.placeholder}>Select an individual to see their details.</p>
          )}
        </main>
      )}
    </div>
  );
}
