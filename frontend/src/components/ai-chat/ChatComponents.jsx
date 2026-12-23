import { useState } from "react";
import { motion } from "motion/react";
import { ArrowUp, Check, Copy, Sparkles, Trash2, User } from "lucide-react";
import { AIResponseCard } from "./AIResponseCard";

export function ChatMessage({ message }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content || "");
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  if (isUser) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 380, damping: 28 }}
        className="flex justify-end"
      >
        <div className="flex items-end gap-2.5 max-w-[85%] sm:max-w-[74%]">
          <div className="flex flex-col items-end">
            <div className="rounded-3xl rounded-br-md bg-[var(--accent)] px-4.5 py-3 text-sm leading-relaxed text-white shadow-sm whitespace-pre-line">
              {message.content}
            </div>
            <span className="mt-1 px-1 text-[11px] text-[var(--text-muted)] tabular-nums">
              {message.timestamp}
            </span>
          </div>
          <div className="hidden sm:flex w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] items-center justify-center shrink-0 mb-5">
            <User className="w-3.5 h-3.5" />
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 340, damping: 28 }}
      className="group flex items-start gap-3.5"
    >
      <div
        className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ring-1 ring-inset ring-[var(--card-border)]"
        style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
      >
        <Sparkles className="w-4 h-4" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="text-[14.5px] leading-relaxed text-[var(--text-primary)] whitespace-pre-line">
          {message.content}
        </div>

        <AIResponseCard message={message} />

        <div className="mt-2 flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
          <span className="tabular-nums">{message.timestamp}</span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-[var(--canvas-bg)] hover:text-[var(--text-primary)] transition-all cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-500" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>
    </motion.div>
  );
}

export function TypingIndicator() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-start gap-3.5"
    >
      <motion.div
        animate={{ scale: [1, 1.08, 1] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
        className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 ring-1 ring-inset ring-[var(--card-border)]"
        style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
      >
        <Sparkles className="w-4 h-4" />
      </motion.div>
      <div className="pt-2 flex items-center gap-2.5">
        <div className="inline-flex items-center gap-1">
          {[0, 0.14, 0.28].map((delay) => (
            <motion.span
              key={delay}
              animate={{ y: [0, -5, 0], opacity: [0.45, 1, 0.45] }}
              transition={{ duration: 0.9, repeat: Infinity, delay, ease: "easeInOut" }}
              className="w-2 h-2 rounded-full bg-[var(--accent)]"
            />
          ))}
        </div>
        <span className="text-xs font-medium text-[var(--text-muted)]">Thinking...</span>
      </div>
    </motion.div>
  );
}

export function ChatInput({
  value,
  onChange,
  onSend,
  onClear,
  disabled,
  canClear
}) {
  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (value.trim() && !disabled) {
        onSend();
      }
    }
  };

  const canSend = !disabled && Boolean(value.trim());

  return (
    <div className="relative z-10 px-4 pb-4 pt-2 sm:px-6 shrink-0">
      <div className="max-w-3xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          className="flex items-end gap-2 rounded-3xl border border-[var(--card-border)] bg-[var(--card-bg)]/90 backdrop-blur-xl px-3 py-2 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.12)] focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent-ring)] focus-within:shadow-[0_16px_38px_-12px_var(--accent-ring)] transition-all"
        >
          <textarea
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder="Message SmartCampus AI..."
            className="flex-1 resize-none bg-transparent px-2.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none max-h-36"
          />

          {canClear && (
            <motion.button
              whileTap={{ scale: 0.9 }}
              type="button"
              onClick={onClear}
              title="Clear current chat"
              aria-label="Clear current chat"
              className="p-2 rounded-full text-[var(--text-muted)] hover:text-rose-600 hover:bg-rose-500/10 transition-colors shrink-0 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </motion.button>
          )}

          <motion.button
            whileHover={canSend ? { scale: 1.07 } : undefined}
            whileTap={canSend ? { scale: 0.92 } : undefined}
            type="button"
            onClick={onSend}
            disabled={!canSend}
            aria-label="Send message"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-35 shadow-sm transition-colors shrink-0 cursor-pointer"
          >
            <ArrowUp className="w-4 h-4" />
          </motion.button>
        </motion.div>
        <p className="text-[11px] text-[var(--text-muted)] mt-2 text-center">
          SmartCampus AI · Press Enter to send, Shift + Enter for new line
        </p>
      </div>
    </div>
  );
}
