import { Eye, EyeOff, Minus, Plus, Search, X } from 'lucide-react'
import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import styles from './Field.module.css'

interface TextFieldProps {
  value: string
  placeholder?: string | undefined
  disabled?: boolean
  readOnly?: boolean
  required?: boolean
  type?: 'text' | 'url'
  maxLength?: number
  className?: string | undefined
  ariaLabel?: string | undefined
  onChange?: ((value: string) => void) | undefined
  onBlur?: () => void
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void
}

export const TextField = ({
  value,
  placeholder,
  disabled = false,
  readOnly = false,
  required = false,
  type = 'text',
  maxLength,
  className,
  ariaLabel,
  onChange,
  onBlur,
  onKeyDown,
}: TextFieldProps): React.JSX.Element => (
  <input
    type={type}
    className={`${styles.field} ${className ?? ''}`}
    value={value}
    placeholder={placeholder}
    disabled={disabled}
    readOnly={readOnly}
    required={required}
    maxLength={maxLength}
    aria-label={ariaLabel}
    onChange={(event) => onChange?.(event.target.value)}
    onBlur={onBlur}
    onKeyDown={onKeyDown}
  />
)

interface SecretFieldProps {
  value: string
  placeholder?: string | undefined
  disabled?: boolean
  readOnly?: boolean
  className?: string | undefined
  ariaLabel?: string | undefined
  onChange?: ((value: string) => void) | undefined
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void
}

export const SecretField = ({
  value,
  placeholder,
  disabled = false,
  readOnly = false,
  className,
  ariaLabel,
  onChange,
  onKeyDown,
}: SecretFieldProps): React.JSX.Element => {
  const [visible, setVisible] = useState(false)

  return (
    <div className={`${styles.secretWrap} ${className ?? ''}`}>
      <input
        type={visible ? 'text' : 'password'}
        autoComplete="new-password"
        className={`${styles.field} ${styles.secretInput}`}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        readOnly={readOnly}
        aria-label={ariaLabel}
        onChange={(event) => onChange?.(event.target.value)}
        onKeyDown={onKeyDown}
      />
      <button
        type="button"
        className={styles.iconActionButton}
        disabled={disabled}
        tabIndex={-1}
        aria-label={visible ? 'Hide' : 'Show'}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? <EyeOff size={14} /> : <Eye size={14} />}
      </button>
    </div>
  )
}

interface SearchFieldProps {
  value: string
  placeholder?: string | undefined
  disabled?: boolean
  autoFocus?: boolean
  className?: string | undefined
  ariaLabel?: string | undefined
  onChange: (value: string) => void
}

export const SearchField = ({
  value,
  placeholder,
  disabled = false,
  autoFocus = false,
  className,
  ariaLabel,
  onChange,
}: SearchFieldProps): React.JSX.Element => {
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus()
  }, [autoFocus])

  return (
    <div className={`${styles.searchWrap} ${className ?? ''}`}>
      <Search size={13} className={styles.searchIcon} />
      <input
        ref={inputRef}
        type="text"
        className={`${styles.field} ${styles.searchInput}`}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(event) => onChange(event.target.value)}
      />
      {value && (
        <button
          type="button"
          className={styles.iconActionButton}
          disabled={disabled}
          aria-label="Clear"
          onClick={() => onChange('')}
        >
          <X size={13} />
        </button>
      )}
    </div>
  )
}

interface TextAreaFieldProps {
  value: string
  placeholder?: string | undefined
  disabled?: boolean
  readOnly?: boolean
  rows?: number
  maxLength?: number
  className?: string | undefined
  ariaLabel?: string | undefined
  onChange?: ((value: string) => void) | undefined
  onBlur?: () => void
}

export const TextAreaField = ({
  value,
  placeholder,
  disabled = false,
  readOnly = false,
  rows = 4,
  maxLength,
  className,
  ariaLabel,
  onChange,
  onBlur,
}: TextAreaFieldProps): React.JSX.Element => (
  <textarea
    className={`${styles.textarea} ${className ?? ''}`}
    value={value}
    placeholder={placeholder}
    disabled={disabled}
    readOnly={readOnly}
    rows={rows}
    maxLength={maxLength}
    aria-label={ariaLabel}
    onChange={(event) => onChange?.(event.target.value)}
    onBlur={onBlur}
  />
)

interface DecimalFieldProps {
  value: number
  min: number
  max: number
  step?: number
  placeholder?: string | undefined
  className?: string | undefined
  disabled?: boolean
  ariaLabel?: string | undefined
  onChange: (value: number) => void
}

export const DecimalField = ({
  value,
  min,
  max,
  step = 0.1,
  placeholder,
  className,
  disabled = false,
  ariaLabel,
  onChange,
}: DecimalFieldProps): React.JSX.Element => {
  const [draft, setDraft] = useState(String(value))

  useEffect(() => {
    setDraft(String(value))
  }, [value])

  const commit = (raw: string): void => {
    const parsed = Number(raw)
    if (raw.trim() === '' || !Number.isFinite(parsed)) {
      setDraft(String(value))
      return
    }
    const clamped = Math.min(max, Math.max(min, parsed))
    setDraft(String(clamped))
    if (clamped !== value) onChange(clamped)
  }

  return (
    <input
      type="text"
      inputMode="decimal"
      className={`${styles.field} ${styles.numberField} ${className ?? ''}`}
      value={draft}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={ariaLabel}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => commit(draft)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit(draft)
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault()
          const direction = event.key === 'ArrowUp' ? step : -step
          const next = Math.min(max, Math.max(min, Number(draft) + direction))
          const rounded = Number(next.toFixed(4))
          setDraft(String(rounded))
          onChange(rounded)
        }
      }}
    />
  )
}

interface StepperFieldProps {
  value: number
  min: number
  max: number
  step?: number
  label?: string | undefined
  className?: string | undefined
  ariaLabel?: string | undefined
  onChange: (value: number) => void
}

export const StepperField = ({
  value,
  min,
  max,
  step = 1,
  label,
  className,
  ariaLabel,
  onChange,
}: StepperFieldProps): React.JSX.Element => {
  const [draft, setDraft] = useState(String(value))

  useEffect(() => {
    setDraft(String(value))
  }, [value])

  const apply = (next: number): void => {
    const clamped = Math.min(max, Math.max(min, next))
    const normalized = Number(clamped.toFixed(4))
    setDraft(String(normalized))
    if (normalized !== value) onChange(normalized)
  }

  const commit = (raw: string): void => {
    const parsed = Number(raw)
    if (raw.trim() === '' || !Number.isFinite(parsed)) {
      setDraft(String(value))
      return
    }
    apply(parsed)
  }

  const stepFrom = (direction: number): void => {
    const parsed = Number(draft)
    const current = draft.trim() !== '' && Number.isFinite(parsed) ? parsed : value
    apply(current + step * direction)
  }

  return (
    <div className={`${styles.stepperField} ${className ?? ''}`}>
      {label && <span className={styles.stepperLabel}>{label}</span>}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        className={styles.stepperButton}
        disabled={value <= min}
        onClick={() => stepFrom(-1)}
      >
        <Minus size={12} />
      </button>
      <input
        type="text"
        inputMode="numeric"
        className={styles.stepperInput}
        value={draft}
        aria-label={ariaLabel}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => commit(draft)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') commit(draft)
          if (event.key === 'ArrowUp') {
            event.preventDefault()
            stepFrom(1)
          }
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            stepFrom(-1)
          }
        }}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        className={styles.stepperButton}
        disabled={value >= max}
        onClick={() => stepFrom(1)}
      >
        <Plus size={12} />
      </button>
    </div>
  )
}

interface NumberFieldProps {
  value: number
  min: number
  max: number
  className?: string | undefined
  disabled?: boolean
  ariaLabel?: string | undefined
  onChange: (value: number) => void
}

export const NumberField = ({
  value,
  min,
  max,
  className,
  disabled = false,
  ariaLabel,
  onChange,
}: NumberFieldProps): React.JSX.Element => {
  const [draft, setDraft] = useState(String(value))

  useEffect(() => {
    setDraft(String(value))
  }, [value])

  const commit = (raw: string): void => {
    const parsed = Number(raw)
    if (raw.trim() === '' || !Number.isFinite(parsed)) {
      setDraft(String(value))
      return
    }
    const clamped = Math.min(max, Math.max(min, Math.round(parsed)))
    setDraft(String(clamped))
    if (clamped !== value) onChange(clamped)
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      className={`${styles.field} ${styles.numberField} ${className ?? ''}`}
      value={draft}
      disabled={disabled}
      aria-label={ariaLabel}
      onChange={(event) => {
        const next = event.target.value
        setDraft(next)
        const parsed = Number(next)
        if (next.trim() !== '' && Number.isFinite(parsed) && parsed >= min && parsed <= max) {
          onChange(Math.round(parsed))
        }
      }}
      onBlur={() => commit(draft)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit(draft)
      }}
    />
  )
}
