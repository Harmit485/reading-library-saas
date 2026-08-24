import type { RegisterOptions, UseFormRegister, FieldValues } from 'react-hook-form';
import type { FieldDefinition } from '../lib/types';

/**
 * Renders a single form control from a backend {@link FieldDefinition}. This is
 * the heart of the config-driven UI: no field is hardcoded — type, label,
 * required, options and pattern all come from GET /api/config/fields/{entity}.
 */
export default function DynamicField({
  field,
  register,
  error,
}: {
  field: FieldDefinition;
  register: UseFormRegister<FieldValues>;
  error?: string;
}) {
  const base = 'glass-input';
  const options: RegisterOptions = {
    required: field.required ? `${field.label} is required` : false,
    ...(field.validationPattern
      ? {
          pattern: {
            value: new RegExp(field.validationPattern),
            message: `${field.label} has an invalid format`,
          },
        }
      : {}),
  };

  const control = () => {
    switch (field.type) {
      case 'DROPDOWN':
        return (
          <select className={base} defaultValue="" {...register(field.key, options)}>
            <option value="" disabled>
              Select…
            </option>
            {field.options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        );
      case 'BOOLEAN':
        return (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              {...register(field.key, { required: options.required })}
            />
            {field.label}
            {field.required && <span className="text-rose-400"> *</span>}
          </label>
        );
      case 'DATE':
        return <input type="date" className={base} {...register(field.key, options)} />;
      case 'NUMBER':
        return <input type="number" className={base} {...register(field.key, options)} />;
      case 'FILE_UPLOAD':
        return <input type="file" className={base} disabled title="File upload wired in M2" />;
      default:
        return <input type="text" className={base} {...register(field.key, options)} />;
    }
  };

  return (
    <div>
      {field.type !== 'BOOLEAN' && (
        <label className="label">
          {field.label}
          {field.required && <span className="text-rose-400"> *</span>}
        </label>
      )}
      {control()}
      {field.helpText && <p className="mt-1 text-xs text-slate-400">{field.helpText}</p>}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
