import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  Check,
  MessageSquare,
  MoreHorizontal,
  PanelLeftClose,
  Pencil,
  Pin,
  PinOff,
  Search,
  SquarePen,
  Trash2,
  X
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { CommonInput } from "../common/FormControls";

export function ChatSidebar({
  conversations,
  activeId,
  desktopOpen,
  mobileOpen,
  onCloseDesktop,
  onCloseMobile,
  onBackToErp,
  onSelect,
  onNewChat,
  onTogglePin,
  onRename,
  onDelete,
  onClearAll
}) {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [menuOpenId, setMenuOpenId] = useState(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpenId(null);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const filtered = conversations.filter((c) =>
    c.title.toLowerCase().includes(search.trim().toLowerCase())
  );

  const pinnedChats = filtered.filter((c) => c.pinned);
  const recentChats = filtered.filter((c) => !c.pinned);

  const handleSelectChat = (id) => {
    if (editingId) return;
    setMenuOpenId(null);
    onSelect(id);
    onCloseMobile();
  };

  const renderConversationRow = (conv) => {
    const isActive = conv.id === activeId;
    const isEditing = editingId === conv.id;
    const isMenuOpen = menuOpenId === conv.id;

    return (
      <motion.div
        key={conv.id}
        layout
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, x: -12 }}
        transition={{ duration: 0.2 }}
        onClick={() => handleSelectChat(conv.id)}
        className={`group relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm cursor-pointer transition-colors ${
          isActive
            ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
            : "text-[var(--text-secondary)] hover:bg-[var(--card-bg)]/80 hover:text-[var(--text-primary)]"
        }`}
      >
        {conv.pinned ? (
          <Pin className="w-3.5 h-3.5 shrink-0 text-[var(--accent)]" />
        ) : (
          <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-65" />
        )}

        {isEditing ? (
          <div
            className="flex-1 flex items-center gap-1 min-w-0"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  onRename(conv.id, draftTitle);
                  setEditingId(null);
                } else if (e.key === "Escape") {
                  setEditingId(null);
                }
              }}
              autoFocus
              className="w-full px-2 py-1 text-xs rounded-lg bg-[var(--card-bg)] border border-[var(--accent)] text-[var(--text-primary)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                onRename(conv.id, draftTitle);
                setEditingId(null);
              }}
              className="p-1 text-emerald-600 hover:bg-emerald-500/10 rounded"
              aria-label="Save title"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="p-1 text-[var(--text-muted)] hover:bg-black/5 rounded"
              aria-label="Cancel rename"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <>
            <span
              className={`flex-1 truncate text-[13px] ${
                isActive ? "font-semibold text-[var(--accent)]" : "text-[var(--text-primary)]"
              }`}
            >
              {conv.title}
            </span>

            <div
              ref={isMenuOpen ? menuRef : null}
              className="relative shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                aria-label={`Chat options for ${conv.title}`}
                onClick={() => setMenuOpenId((prev) => (prev === conv.id ? null : conv.id))}
                className={`p-1 rounded-lg transition-opacity cursor-pointer ${
                  isMenuOpen || isActive
                    ? "opacity-100"
                    : "opacity-0 group-hover:opacity-100 focus:opacity-100"
                } hover:bg-black/10 dark:hover:bg-white/10 text-[var(--text-muted)] hover:text-[var(--text-primary)]`}
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              <AnimatePresence>
                {isMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.94, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.94, y: -4 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 top-8 z-50 w-40 rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)]/95 backdrop-blur-xl p-1.5 shadow-xl"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onTogglePin(conv.id);
                        setMenuOpenId(null);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--canvas-bg)] transition-colors cursor-pointer"
                    >
                      {conv.pinned ? (
                        <>
                          <PinOff className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          <span>Unpin chat</span>
                        </>
                      ) : (
                        <>
                          <Pin className="w-3.5 h-3.5 text-[var(--accent)]" />
                          <span>Pin chat</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(conv.id);
                        setDraftTitle(conv.title);
                        setMenuOpenId(null);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--canvas-bg)] transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      <span>Rename</span>
                    </button>

                    <div className="my-1 h-px bg-[var(--card-border)]" />

                    <button
                      type="button"
                      onClick={() => {
                        onDelete(conv.id);
                        setMenuOpenId(null);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </>
        )}
      </motion.div>
    );
  };

  const sidebarContent = (
    <div className="flex h-full w-full flex-col bg-[var(--canvas-bg)]/85 backdrop-blur-xl border-r border-[var(--card-border)] select-none">
      {/* Top Action Bar */}
      <div className="p-3.5 space-y-2.5 border-b border-[var(--card-border)] shrink-0">
        <div className="flex items-center justify-between gap-2">
          <motion.button
            whileHover={{ x: -2 }}
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={onBackToErp}
            className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--card-bg)] hover:text-[var(--text-primary)] border border-transparent hover:border-[var(--card-border)] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to ERP</span>
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={() => {
              onCloseDesktop();
              onCloseMobile();
            }}
            aria-label="Hide chat sidebar"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--card-bg)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <PanelLeftClose className="w-4 h-4 hidden lg:block" />
            <X className="w-4 h-4 lg:hidden" />
          </motion.button>
        </div>

        <motion.button
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.98 }}
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-semibold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] shadow-sm transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <SquarePen className="w-4 h-4" />
            New Chat
          </span>
          <span className="text-[10px] opacity-80 font-normal">AI</span>
        </motion.button>

        <CommonInput
          type="text"
          size="sm"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search chat history..."
          leftIcon={<Search className="w-3.5 h-3.5" />}
        />
      </div>

      {/* History List */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2.5 py-3 space-y-4">
        {filtered.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              {search.trim() ? "No matching chats found." : "No conversations yet."}
            </p>
            <p className="text-[11px] text-[var(--text-muted)]/80 mt-1">
              Start a new chat to ask anything.
            </p>
          </div>
        ) : (
          <>
            {pinnedChats.length > 0 && (
              <div className="space-y-1">
                <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Pinned
                </p>
                <AnimatePresence initial={false}>
                  {pinnedChats.map(renderConversationRow)}
                </AnimatePresence>
              </div>
            )}

            {recentChats.length > 0 && (
              <div className="space-y-1">
                <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  {pinnedChats.length > 0 ? "Recent" : "History"}
                </p>
                <AnimatePresence initial={false}>
                  {recentChats.map(renderConversationRow)}
                </AnimatePresence>
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-[var(--card-border)] space-y-2 shrink-0">
        {conversations.length > 0 && (
          <AnimatePresence mode="wait">
            {confirmClearAll ? (
              <motion.div
                key="confirm-clear"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="flex items-center justify-between gap-2 rounded-xl bg-rose-500/10 border border-rose-500/20 px-3 py-2"
              >
                <span className="text-[11px] font-medium text-rose-600">Clear all chats?</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      setConfirmClearAll(false);
                    }}
                    className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-700 cursor-pointer"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="px-2 py-0.5 rounded-md bg-[var(--card-bg)] text-[var(--text-secondary)] text-[11px] font-semibold cursor-pointer"
                  >
                    No
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.button
                key="clear-btn"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear history
              </motion.button>
            )}
          </AnimatePresence>
        )}

        <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)]">
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
            style={{ backgroundColor: "var(--accent)" }}
          >
            {user?.initials || "AD"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
              {user?.name || "Administrator"}
            </p>
            <p className="text-[10px] text-[var(--text-muted)] truncate">
              {user?.role || "Super Admin"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <AnimatePresence initial={false}>
        {desktopOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 288, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            className="hidden lg:block h-full shrink-0 overflow-hidden"
          >
            <div className="h-full w-[288px]">{sidebarContent}</div>
          </motion.aside>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
              onClick={onCloseMobile}
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 340, damping: 34 }}
              className="relative z-10 w-[280px] max-w-[85vw] h-full shadow-2xl"
            >
              {sidebarContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
