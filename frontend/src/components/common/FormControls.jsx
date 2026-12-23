import { forwardRef, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";

const SIZE_STYLES = {
  sm: {
    inputHeight: "h-10",
    selectHeight: "h-10",
    paddingX: "px-4",
    iconLeftOffset: "left-3.5",
    inputPadLeftWithIcon: "pl-10",
    inputPadRightWithAction: "pr-10",
    labelLeftWithIcon: "left-10",
    labelLeftDefault: "left-4",
    textSize: "text-xs sm:text-sm"
  },
  md: {
    inputHeight: "h-12",
    selectHeight: "h-12",
    paddingX: "px-5",
    iconLeftOffset: "left-4",
    inputPadLeftWithIcon: "pl-11",
    inputPadRightWithAction: "pr-11",
    labelLeftWithIcon: "left-11",
    labelLeftDefault: "left-5",
    textSize: "text-sm"
  }
};

/**
 * Common pill-shaped text input matching the SmartCampus rounded design with optional
 * floating/inline label and red required asterisk.
 */
export const CommonInput = forwardRef(function CommonInput(
  {
    id,
    label,
    required = false,
    error,
    leftIcon,
    rightElement,
    size = "md",
    type = "text",
    placeholder,
    className = "",
    inputClassName = "",
    disabled = false,
    ...rest
  },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const styles = SIZE_STYLES?.[size] ?? SIZE_STYLES.md;

  const hasLabel = Boolean(label);
  // With a floating label the placeholder stays hidden until focus (":placeholder-shown" still drives the label).
  const effectivePlaceholder = hasLabel ? (placeholder || " ") : (placeholder || "");
  const isDateOrTime = type === "date" || type === "time" || type === "datetime-local" || type === "month";

  return (
    <div className={`w-full ${className}`}>
      <div className="relative">
        {leftIcon && (
          <span
            className={`pointer-events-none absolute ${styles.iconLeftOffset} top-1/2 -translate-y-1/2 text-slate-400 dark:text-[var(--text-muted)] z-10 inline-flex`}
          >
            {leftIcon}
          </span>
        )}

        <input
          ref={ref}
          id={inputId}
          type={type}
          disabled={disabled}
          required={required}
          placeholder={effectivePlaceholder}
          className={`peer w-full ${styles.inputHeight} rounded-full border bg-[var(--card-bg)] ${
            leftIcon ? styles.inputPadLeftWithIcon : styles.paddingX
          } ${rightElement ? styles.inputPadRightWithAction : styles.paddingX} ${
            styles.textSize
          } text-[var(--text-primary)] ${hasLabel ? "placeholder:text-transparent focus:placeholder:text-slate-400 dark:focus:placeholder:text-[var(--text-muted)]" : "placeholder:text-slate-400 dark:placeholder:text-[var(--text-muted)]"} transition-colors duration-150 outline-none focus:outline-none focus-visible:outline-none disabled:opacity-55 disabled:cursor-not-allowed ${
            error
              ? "border-rose-500 focus:border-rose-500"
              : "border-slate-300/90 dark:border-[var(--card-border)] focus:border-[var(--accent)]"
          } ${inputClassName}`}
          {...rest}
        />

        {hasLabel && (
          <label
            htmlFor={inputId}
            className={`pointer-events-none absolute ${
              leftIcon ? styles.labelLeftWithIcon : styles.labelLeftDefault
            } transition-all duration-150 ${
              isDateOrTime
                ? "top-0 -translate-y-1/2 left-4 px-1.5 text-[11px] font-semibold bg-[var(--card-bg)] text-[var(--text-secondary)]"
                : "top-1/2 -translate-y-1/2 text-sm text-slate-500 dark:text-[var(--text-muted)] peer-focus:top-0 peer-focus:left-4 peer-focus:px-1.5 peer-focus:text-[11px] peer-focus:font-semibold peer-focus:bg-[var(--card-bg)] peer-focus:text-[var(--accent)] peer-[:not(:placeholder-shown)]:top-0 peer-[:not(:placeholder-shown)]:left-4 peer-[:not(:placeholder-shown)]:px-1.5 peer-[:not(:placeholder-shown)]:text-[11px] peer-[:not(:placeholder-shown)]:font-semibold peer-[:not(:placeholder-shown)]:bg-[var(--card-bg)] peer-[:not(:placeholder-shown)]:text-[var(--text-secondary)]"
            }`}
          >
            <span>{label}</span>
            {required && <span className="text-rose-500 ml-0.5">*</span>}
          </label>
        )}

        {rightElement && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 z-10 flex items-center">
            {rightElement}
          </div>
        )}
      </div>

      {error && <p className="mt-1.5 px-4 text-xs text-rose-600">{error}</p>}
    </div>
  );
});

/**
 * Common pill-shaped custom dropdown matching the rounded menu & pill highlight design.
 */
export function CommonSelect({
  id,
  label,
  required = false,
  value,
  onChange,
  options = [],
  placeholder,
  allOptionLabel,
  error,
  disabled = false,
  size = "md",
  className = "",
  menuClassName = ""
}) {
  const generatedId = useId();
  const selectId = id || generatedId;
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState(null);
  const styles = SIZE_STYLES?.[size] ?? SIZE_STYLES.md;

  const normalizedOptions = useMemo(() => {
    const safeOptions = Array.isArray(options) ? options : [];
    const base = safeOptions.map((opt) =>
      typeof opt === "object" && opt !== null
        ? { value: String(opt?.value ?? ""), label: String(opt?.label ?? opt?.value ?? ""), rawValue: opt?.value }
        : { value: String(opt ?? ""), label: String(opt ?? ""), rawValue: opt }
    );
    if (allOptionLabel) {
      return [{ value: "", label: allOptionLabel, rawValue: "" }, ...base];
    }
    return base;
  }, [options, allOptionLabel]);

  const stringValue = value === undefined || value === null ? "" : String(value);
  const selectedOption = normalizedOptions.find((opt) => opt?.value === stringValue);
  const hasSelectedValue = Boolean(selectedOption && (selectedOption?.value !== "" || allOptionLabel));

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedHeight = Math.min(264, (normalizedOptions?.length ?? 0) * 42 + 16);
    const openUpward = spaceBelow < estimatedHeight && rect.top > estimatedHeight;

    setMenuStyle({
      left: rect.left,
      width: Math.max(rect.width, 130),
      ...(openUpward
        ? { bottom: window.innerHeight - rect.top + 8 }
        : { top: rect.bottom + 8 })
    });
  }, [normalizedOptions.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event) => {
      if (
        triggerRef.current?.contains(event.target) ||
        menuRef.current?.contains(event.target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKey = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    const handleReposition = (event) => {
      if (menuRef.current && event?.target instanceof Node && menuRef.current.contains(event.target)) {
        return;
      }
      updatePosition();
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);

    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, updatePosition]);

  const handleSelect = (opt) => {
    setOpen(false);
    onChange?.(opt?.rawValue);
  };

  return (
    <div className={`w-full ${className}`}>
      <div className="relative">
        <button
          ref={triggerRef}
          id={selectId}
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => !disabled && setOpen((prev) => !prev)}
          className={`w-full ${styles.selectHeight} rounded-full border bg-[var(--card-bg)] ${
            styles.paddingX
          } ${styles.textSize} flex items-center justify-between gap-2.5 text-left transition-colors duration-150 outline-none focus:outline-none focus-visible:outline-none disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer ${
            error
              ? "border-rose-500 focus:border-rose-500"
              : open
              ? "border-[var(--accent)]"
              : "border-slate-300/90 dark:border-[var(--card-border)] hover:border-slate-400 dark:hover:border-slate-600 focus:border-[var(--accent)]"
          }`}
        >
          <span className="truncate">
            {hasSelectedValue ? (
              <span className="text-[var(--text-primary)]">{selectedOption.label}</span>
            ) : (
              <span className="text-slate-500 dark:text-[var(--text-muted)]">
                {placeholder || label || "Select"}
                {required && !placeholder && <span className="text-rose-500 ml-0.5">*</span>}
              </span>
            )}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-500 dark:text-[var(--text-muted)] shrink-0 transition-transform duration-200 ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>

        {label && hasSelectedValue && !allOptionLabel && (
          <span className="pointer-events-none absolute top-0 -translate-y-1/2 left-4 px-1.5 text-[11px] font-semibold bg-[var(--card-bg)] text-[var(--text-secondary)]">
            {label}
            {required && <span className="text-rose-500 ml-0.5">*</span>}
          </span>
        )}
      </div>

      {error && <p className="mt-1.5 px-4 text-xs text-rose-600">{error}</p>}

      {open &&
        menuStyle &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: "fixed",
              top: menuStyle.top,
              bottom: menuStyle.bottom,
              left: menuStyle.left,
              width: menuStyle.width
            }}
            className={`z-[90] rounded-[24px] border border-slate-200/90 dark:border-[var(--card-border)] bg-[var(--card-bg)] p-1.5 shadow-[0_14px_40px_-8px_rgba(15,23,42,0.16)] max-h-64 overflow-y-auto ${menuClassName}`}
          >
            <div className="space-y-0.5">
              {normalizedOptions.map((opt) => {
                const isSelected = opt.value === stringValue;
                return (
                  <button
                    key={opt.value || "__all__"}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(opt)}
                    className={`w-full text-left px-4 py-2.5 rounded-full text-sm transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-slate-100 dark:bg-white/10 text-slate-900 dark:text-white font-medium"
                        : "text-slate-600 dark:text-[var(--text-secondary)] hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
