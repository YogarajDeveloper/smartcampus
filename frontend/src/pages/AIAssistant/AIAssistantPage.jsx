import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Menu, PanelLeftOpen, Sparkles, SquarePen } from "lucide-react";
import { ChatInput, ChatMessage, TypingIndicator } from "../../components/ai-chat/ChatComponents";
import { ChatSidebar } from "../../components/ai-chat/ChatSidebar";
import { useToast } from "../../context/ToastContext";
import { aiService } from "../../services/aiService";

const STARTER_PROMPTS = [
  "Show all students",
  "Show today's attendance",
  "Show departments",
  "How do I add a student?"
];

export function AIAssistantPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [conversations, setConversations] = useState(() => aiService.getConversations());
  const [activeId, setActiveId] = useState(() => aiService.getConversations()[0]?.id ?? null);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  const bottomRef = useRef(null);
  const launchedPromptRef = useRef(null);

  const activeConversation = conversations.find((c) => c.id === activeId) ?? null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConversation?.messages.length, isTyping]);

  const handleNewChat = () => {
    const conv = aiService.createConversation("New Conversation");
    setConversations(aiService.getConversations());
    setActiveId(conv.id);
    setInput("");
  };

  const handleSend = async (overrideText, forceNewChat = false) => {
    const prompt = (overrideText ?? input).trim();
    if (!prompt || isTyping) return;

    let targetId = forceNewChat ? null : activeId;
    if (!targetId) {
      const created = aiService.createConversation(prompt.slice(0, 40));
      targetId = created.id;
      setActiveId(created.id);
      setConversations(aiService.getConversations());
    }

    if (!overrideText) setInput("");
    setIsTyping(true);
    try {
      await aiService.sendMessage(targetId, prompt);
      setConversations(aiService.getConversations());
    } catch {
      showToast("Assistant Error", "error", "Could not process the request.");
    } finally {
      setIsTyping(false);
    }
  };

  useEffect(() => {
    const promptParam = searchParams.get("prompt");
    if (promptParam && launchedPromptRef.current !== promptParam) {
      launchedPromptRef.current = promptParam;
      setSearchParams({}, { replace: true });
      void handleSend(promptParam, true);
    }
  }, [searchParams]);

  const isEmptyChat = !activeConversation || activeConversation.messages.length === 0;

  return (
    <div className="relative h-dvh w-full overflow-hidden flex bg-[var(--card-bg)] text-[var(--text-primary)]">
      {/* Fluid Ambient Aurora Glow */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <motion.div
          animate={{ x: [0, 36, -18, 0], y: [0, 24, -14, 0], scale: [1, 1.08, 0.96, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-32 right-[12%] h-[420px] w-[420px] rounded-full blur-3xl opacity-25 dark:opacity-15"
          style={{
            background: "radial-gradient(circle, var(--accent) 0%, transparent 72%)"
          }}
        />
        <motion.div
          animate={{ x: [0, -28, 22, 0], y: [0, -20, 18, 0], scale: [1, 1.06, 0.95, 1] }}
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -bottom-36 left-[28%] h-[460px] w-[460px] rounded-full blur-3xl opacity-20 dark:opacity-15"
          style={{
            background: "radial-gradient(circle, rgba(99, 102, 241, 0.65) 0%, transparent 72%)"
          }}
        />
      </div>

      {/* ChatGPT-style Left History Sidebar */}
      <div className="relative z-10 h-full flex">
        <ChatSidebar
          conversations={conversations}
          activeId={activeId}
          desktopOpen={desktopSidebarOpen}
          mobileOpen={mobileSidebarOpen}
          onCloseDesktop={() => setDesktopSidebarOpen(false)}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          onBackToErp={() => navigate("/dashboard")}
          onSelect={(id) => setActiveId(id)}
          onNewChat={handleNewChat}
          onTogglePin={(id) => {
            const updated = aiService.togglePinConversation(id);
            setConversations(updated);
            const target = updated.find((c) => c.id === id);
            showToast(target?.pinned ? "Chat pinned" : "Chat unpinned", "info");
          }}
          onRename={(id, title) => {
            aiService.renameConversation(id, title);
            setConversations(aiService.getConversations());
          }}
          onDelete={(id) => {
            aiService.deleteConversation(id);
            const next = aiService.getConversations();
            setConversations(next);
            if (activeId === id) {
              setActiveId(next[0]?.id ?? null);
            }
            showToast("Chat deleted", "info");
          }}
          onClearAll={() => {
            aiService.clearAllConversations();
            setConversations([]);
            setActiveId(null);
            showToast("Chat history cleared", "info");
          }}
        />
      </div>

      {/* Full-Height Fluid Conversation Canvas */}
      <section className="relative z-10 flex-1 min-w-0 min-h-0 flex flex-col">
        {/* Minimal Translucent Chat Header */}
        <header className="h-14 px-4 sm:px-6 border-b border-[var(--card-border)]/80 bg-[var(--card-bg)]/75 backdrop-blur-xl flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open chat history"
              className="lg:hidden p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--canvas-bg)] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <AnimatePresence>
              {!desktopSidebarOpen && (
                <motion.div
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  className="hidden lg:flex items-center gap-1.5"
                >
                  <button
                    type="button"
                    onClick={() => setDesktopSidebarOpen(true)}
                    aria-label="Show chat sidebar"
                    className="p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--canvas-bg)] cursor-pointer"
                  >
                    <PanelLeftOpen className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/dashboard")}
                    className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--canvas-bg)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>ERP</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex items-center gap-2.5 min-w-0">
              <motion.span
                whileHover={{ rotate: 12, scale: 1.06 }}
                className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
              >
                <Sparkles className="w-4 h-4" />
              </motion.span>
              <motion.h1
                key={activeConversation?.id || "default-title"}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-sm font-bold text-[var(--text-primary)] truncate"
              >
                {activeConversation ? activeConversation.title : "SmartCampus AI"}
              </motion.h1>
            </div>
          </div>

          <motion.button
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={handleNewChat}
            title="New Chat"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--canvas-bg)]/85 px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer shrink-0"
          >
            <SquarePen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New Chat</span>
          </motion.button>
        </header>

        {/* Scrollable Conversation Thread */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6">
          <AnimatePresence mode="wait">
            {isEmptyChat ? (
              <motion.div
                key={`welcome-${activeId || "empty"}`}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
                className="h-full max-w-2xl mx-auto flex flex-col items-center justify-center py-10 text-center"
              >
                <div className="relative mb-6">
                  <motion.div
                    animate={{ scale: [1, 1.24, 1], opacity: [0.35, 0.12, 0.35] }}
                    transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
                    className="absolute inset-0 rounded-2xl blur-md"
                    style={{ backgroundColor: "var(--accent)" }}
                  />
                  <motion.div
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
                    className="relative w-14 h-14 rounded-2xl flex items-center justify-center shadow-md border border-white/40 dark:border-white/10"
                    style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
                  >
                    <Sparkles className="w-7 h-7" />
                  </motion.div>
                </div>

                <motion.h2
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.06 }}
                  className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]"
                >
                  What can I help you with?
                </motion.h2>
                <motion.p
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.12 }}
                  className="mt-2 text-sm text-[var(--text-muted)] max-w-md"
                >
                  Ask about students, faculty, departments, classes, attendance, timetables or leave. Answers come from live data.
                </motion.p>

                <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5 max-w-xl">
                  {STARTER_PROMPTS.map((prompt, index) => (
                    <motion.button
                      key={prompt}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.15 + index * 0.05 }}
                      whileHover={{ y: -2, scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="rounded-full border border-[var(--card-border)] bg-[var(--canvas-bg)]/85 backdrop-blur-md px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] hover:shadow-sm transition-colors cursor-pointer"
                    >
                      {prompt}
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key={activeConversation.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="max-w-3xl mx-auto py-8 space-y-7"
              >
                {activeConversation.messages.map((msg) => (
                  <ChatMessage
                    key={msg.id}
                    message={msg}
                  />
                ))}
                {isTyping && <TypingIndicator />}
                <div ref={bottomRef} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom ChatGPT-style Composer */}
        <ChatInput
          value={input}
          onChange={setInput}
          onSend={() => handleSend()}
          onClear={() => {
            if (!activeId) return;
            aiService.clearConversation(activeId);
            setConversations(aiService.getConversations());
            showToast("Conversation cleared", "info");
          }}
          disabled={isTyping}
          canClear={Boolean(activeConversation && activeConversation.messages.length > 0)}
        />
      </section>
    </div>
  );
}
