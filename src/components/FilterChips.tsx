interface Props {
    value: string;
    onChange: (value: string) => void;
    /** Pairs of value and label. */
    options: [string, string][];
}

export default function FilterChips({ value, onChange, options }: Props) {
    return (
        <div className="flex flex-wrap items-center gap-2">
            {options.map(([id, label]) => (
                <button
                    key={id}
                    type="button"
                    aria-pressed={value === id}
                    onClick={() => onChange(id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${value === id
                        ? "bg-primary text-primary-foreground"
                        : "bg-card/60 text-muted-foreground hover:text-foreground"
                        }`}
                >
                    {label}
                </button>
            ))}
        </div>
    );
}
