import styles from './ViewSwitch.module.css';

export type View = 'list' | 'tree';

interface ViewSwitchProps {
  readonly view: View;
  readonly onChange: (view: View) => void;
}

const VIEWS: readonly (readonly [View, string])[] = [
  ['list', 'List'],
  ['tree', 'Tree'],
];

export function ViewSwitch({ view, onChange }: ViewSwitchProps) {
  return (
    <div className={styles.switch} role="group" aria-label="View">
      {VIEWS.map(([value, label]) => (
        <button
          key={value}
          type="button"
          aria-pressed={value === view}
          onClick={() => {
            onChange(value);
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
