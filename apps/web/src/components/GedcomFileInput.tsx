import type { ChangeEvent } from 'react';
import styles from './GedcomFileInput.module.css';

interface GedcomFileInputProps {
  readonly disabled: boolean;
  readonly onFileSelected: (file: File) => void;
}

export function GedcomFileInput({ disabled, onFileSelected }: GedcomFileInputProps) {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  return (
    <label className={styles.label}>
      Open a GEDCOM file
      <input type="file" accept=".ged,.gedcom" disabled={disabled} onChange={handleChange} />
    </label>
  );
}
