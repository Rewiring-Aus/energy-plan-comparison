interface Option<T extends string | number> {
  value: T;
  label: string;
}

interface BlankSelectProps<T extends string | number> {
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  /** Treat option values as numbers when calling onChange. */
  numeric?: boolean;
}

/** An inline <select> sitting in prose, drawn as a Go Electric field. */
export function BlankSelect<T extends string | number>({
  value,
  options,
  onChange,
  numeric,
}: BlankSelectProps<T>) {
  return (
    <span className="blank">
      <select
        className="blank-select"
        value={String(value)}
        onChange={(e) => {
          const raw = e.target.value;
          onChange((numeric ? Number(raw) : raw) as T);
        }}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </span>
  );
}
