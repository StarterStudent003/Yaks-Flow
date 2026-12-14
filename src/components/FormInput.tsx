import React, { forwardRef } from 'react';
import { AlertCircle } from 'lucide-react';

interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  id: string;
  error?: string;
  prefixIcon?: React.ReactNode;
  suffixAction?: React.ReactNode;
}

export const FormInput = forwardRef<HTMLInputElement, FormInputProps>(
  ({ label, id, error, prefixIcon, suffixAction, className = '', ...props }, ref) => {
    return (
      <div className="form-field">
        <div className="field-label-row">
          <label className="field-label" htmlFor={id}>
            {label}
          </label>
          {error && (
            <span className="field-error-hint" role="alert">
              <AlertCircle size={13} />
              {error}
            </span>
          )}
        </div>
        <div className="input-container">
          {prefixIcon && <span className="input-icon-prefix">{prefixIcon}</span>}
          <input
            id={id}
            ref={ref}
            className={`auth-input ${suffixAction ? 'has-suffix' : ''} ${error ? 'is-invalid' : ''} ${className}`}
            aria-invalid={Boolean(error)}
            {...props}
          />
          {suffixAction}
        </div>
      </div>
    );
  }
);

FormInput.displayName = 'FormInput';
export default FormInput;
