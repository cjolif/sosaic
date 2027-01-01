import type { FamilyTree } from '@sosaic/gedcom';
import { useMemo, useState } from 'react';
import useSWRMutation from 'swr/mutation';
import styles from './App.module.css';
import { uploadGedcomFile } from './api/upload-gedcom-file';
import { GedcomFileInput } from './components/GedcomFileInput';
import { IndividualDetails } from './components/IndividualDetails';
import { IndividualList } from './components/IndividualList';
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

  const index = useMemo(() => familyTree && new FamilyTreeIndex(familyTree), [familyTree]);
  const selected = selectedId === undefined ? undefined : index?.individual(selectedId);

  const handleFileSelected = (file: File) => {
    setSelectedId(undefined);
    // Errors are rendered from the mutation state.
    trigger(file).catch(() => undefined);
  };

  return (
    <div className={styles.layout}>
      <header className={styles.header}>
        <h1>Sosaic</h1>
        <GedcomFileInput disabled={isMutating} onFileSelected={handleFileSelected} />
      </header>

      {isMutating && <p role="status">Reading file…</p>}
      {error && <p role="alert">{error.message}</p>}

      {index && (
        <main className={styles.content}>
          <IndividualList
            individuals={index.familyTree.individuals}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
          {selected ? (
            <IndividualDetails
              individual={selected}
              relatives={index.relativesOf(selected)}
              onSelect={setSelectedId}
            />
          ) : (
            <p className={styles.placeholder}>Select an individual to see their details.</p>
          )}
        </main>
      )}
    </div>
  );
}
