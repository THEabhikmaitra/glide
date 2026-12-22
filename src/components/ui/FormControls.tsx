import { useId, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

interface BaseFieldProps {
  label: string;
  hint?: string;
}

const CONTROL_CLASS =
  "w-full rounded-xl border border-zinc-800 bg-zinc-950/80 px-3.5 py-2.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-500/70 focus:outline-none focus:ring-1 focus:ring-cyan-500/40 transition-all duration-200 hover:border-zinc-700";

export function Input({
  label,
  hint,
  className = "",
  id,
  ...rest
}: BaseFieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <label htmlFor={fieldId} className="block space-y-1.5">
      <span className="block text-xs font-medium text-zinc-300">{label}</span>
      <input id={fieldId} className={`${CONTROL_CLASS} ${className}`} {...rest} />
      {hint && <span className="block text-[11px] text-zinc-500">{hint}</span>}
    </label>
  );
}

export function Textarea({
  label,
  hint,
  className = "",
  id,
  ...rest
}: BaseFieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <label htmlFor={fieldId} className="block space-y-1.5">
      <span className="block text-xs font-medium text-zinc-300">{label}</span>
      <textarea id={fieldId} className={`${CONTROL_CLASS} ${className}`} {...rest} />
      {hint && <span className="block text-[11px] text-zinc-500">{hint}</span>}
    </label>
  );
}

export function Select({
  label,
  hint,
  options,
  className = "",
  id,
  ...rest
}: BaseFieldProps &
  SelectHTMLAttributes<HTMLSelectElement> & {
    options: Array<{ value: string; label: string }>;
  }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <label htmlFor={fieldId} className="block space-y-1.5">
      <span className="block text-xs font-medium text-zinc-300">{label}</span>
      <select id={fieldId} className={`${CONTROL_CLASS} ${className}`} {...rest}>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-zinc-950 text-zinc-100">
            {opt.label}
          </option>
        ))}
      </select>
      {hint && <span className="block text-[11px] text-zinc-500">{hint}</span>}
    </label>
  );
}
