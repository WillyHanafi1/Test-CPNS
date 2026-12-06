"use client";

import { useId, useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";

export default function PasswordInput({
  label,
  value,
  onChange,
  autoComplete,
  minLength,
  required = true,
  disabled = false,
  hint,
  labelAction,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  minLength?: number;
  required?: boolean;
  disabled?: boolean;
  hint?: string;
  labelAction?: ReactNode;
}) {
  const [show, setShow] = useState(false);
  const inputId = useId();
  const hintId = useId();

  return (
    <div className="field">
      <div className="between" style={{ gap: 8 }}>
        <label htmlFor={inputId}>{label}</label>
        {labelAction}
      </div>
      <div className="inline" style={{ flexWrap: "nowrap", gap: 8 }}>
        <input
          id={inputId}
          className="input"
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          minLength={minLength}
          required={required}
          disabled={disabled}
          aria-describedby={hint ? hintId : undefined}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="button button-secondary button-icon"
          disabled={disabled}
          aria-pressed={show}
          aria-label={show ? `Sembunyikan ${label.toLowerCase()}` : `Tampilkan ${label.toLowerCase()}`}
          title={show ? "Sembunyikan" : "Tampilkan"}
          onClick={() => setShow((prev) => !prev)}
        >
          {show ? (
            <EyeOff size={17} aria-hidden="true" />
          ) : (
            <Eye size={17} aria-hidden="true" />
          )}
        </button>
      </div>
      {hint && (
        <span id={hintId} className="muted" style={{ fontSize: 13 }}>
          {hint}
        </span>
      )}
    </div>
  );
}
