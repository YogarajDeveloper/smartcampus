import { ApiError } from "./apiClient";
import { attendanceApi, miscApi, setupApi, timetableApi, usersApi } from "./campusApi";

/**
 * SmartCampus assistant.
 * Answers come from the real backend with the signed-in user's token, so every answer respects their
 * role and department (a 403 becomes "you don't have access"). Nothing is invented or stored as data:
 * only the chat history is kept in this browser.
 * Changes (add / edit / delete) are not made from chat: the assistant points to the page that does them,
 * where the server validates and audit-logs the change.
 */
const CHAT_STORAGE_KEY = "smartcampus_ai_conversations_v2";

function readConversations() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
function saveConversations(list) {
  try {
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* storage full or blocked */
  }
}
const nowTime = () => new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
const makeId = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
const todayISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const titleCase = (s) => (s || "").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

export const aiService = {
  getConversations() {
    return readConversations().sort((a, b) => {
      const pinDiff = Number(Boolean(b?.pinned)) - Number(Boolean(a?.pinned));
      if (pinDiff !== 0) return pinDiff;
      return new Date(b?.updatedAt ?? 0).getTime() - new Date(a?.updatedAt ?? 0).getTime();
    });
  },
  createConversation(initialTitle = "New Conversation") {
    const conv = { id: makeId("conv"), title: initialTitle?.trim?.() || "New Conversation", pinned: false, updatedAt: new Date().toISOString(), messages: [] };
    saveConversations([conv, ...readConversations()]);
    return conv;
  },
  togglePinConversation(conversationId) {
    saveConversations(readConversations().map((c) => (c?.id === conversationId ? { ...c, pinned: !c?.pinned } : c)));
    return this.getConversations();
  },
  renameConversation(conversationId, newTitle) {
    const all = readConversations().map((c) => (c?.id === conversationId ? { ...c, title: newTitle?.trim?.() || c?.title || "New Conversation" } : c));
    saveConversations(all);
    return all;
  },
  deleteConversation(conversationId) {
    const next = readConversations().filter((c) => c?.id !== conversationId);
    saveConversations(next);
    return next;
  },
  clearConversation(conversationId) {
    const next = readConversations().map((c) => (c?.id === conversationId ? { ...c, messages: [], updatedAt: new Date().toISOString() } : c));
    saveConversations(next);
    return next;
  },
  clearAllConversations() {
    saveConversations([]);
  },

  /** Adds the user's message, asks the backend, and stores the reply in the conversation. */
  async sendMessage(conversationId, userText) {
    const reply = await answer(userText);
    const conversations = readConversations();
    let conv = conversations.find((c) => c.id === conversationId);
    if (!conv) {
      conv = { id: conversationId, title: userText.slice(0, 42), updatedAt: new Date().toISOString(), messages: [] };
      conversations.unshift(conv);
    }
    conv.messages.push({ id: makeId("msg"), role: "user", content: userText, timestamp: nowTime(), blockType: "text" });
    if (conv.messages.length === 1) conv.title = userText.length > 44 ? `${userText.slice(0, 44)}…` : userText;
    conv.messages.push({ id: makeId("msg"), role: "assistant", timestamp: nowTime(), ...reply });
    conv.updatedAt = new Date().toISOString();
    saveConversations(conversations);
    return { conversation: conv, reply };
  }
};

// ---------------------------------------------------------------- answering

const text = (content) => ({ content, blockType: "text" });
const table = (content, columns, rows) => ({ content, blockType: "table", data: { columns, rows } });
const links = (content, items) => ({ content, blockType: "links", data: items });

/** Where each kind of change is made in the app (the assistant never writes data itself). */
const WHERE_TO_CHANGE = [
  { test: /student|faculty|teacher|professor|staff|user|parent|hod|principal|account/, label: "User Management", to: "/users", how: "Add user (choose the role), or Import CSV for many students/faculty at once." },
  { test: /department|class|section|subject|period|slot|academic year|college|mapping/, label: "Academic Setup", to: "/setup", how: "College → Academic years → Departments → Periods → Classes → Subjects → Faculty mapping." },
  { test: /timetable|schedule|substitut/, label: "Timetable", to: "/timetable", how: "HOD builds the grid, submits it, the Principal approves; substitutions are on the second tab." },
  { test: /attendance|absent|present/, label: "Attendance", to: "/attendance", how: "Faculty pick today's period; students load as present, tap the absentees, save." },
  { test: /leave|od\b|on duty/, label: "Leave & OD", to: "/leaves", how: "Students apply; class faculty or the HOD approve or reject." },
  { test: /role|permission/, label: "Roles & Permissions", to: "/roles", how: "Tick or untick permissions per role (Super Admin only)." }
];

const HELP = links(
  "I answer from the live SmartCampus data, limited to what your role can see. Try:\n" +
    "• \"Show all students\" or \"Students in CSE\" / \"Students in CSE-3-A\"\n" +
    "• \"Show faculty\", \"Show departments\", \"Show classes\", \"Show subjects\"\n" +
    "• \"Today's attendance\", \"My attendance\", \"My classes today\"\n" +
    "• \"Show timetables\" or \"Pending timetable approvals\", \"Show leave requests\"\n" +
    "• \"Summary\" for the overall counts\n\n" +
    "To create something, ask e.g. \"How do I add a student?\" and I'll point you to the right page. " +
    "Starting from scratch? Set up in this order:",
  [
    { label: "1. Academic Setup", to: "/setup", hint: "college, year, departments, periods, classes, subjects" },
    { label: "2. User Management", to: "/users", hint: "HODs, faculty, students (CSV)" },
    { label: "3. Faculty mapping", to: "/setup", hint: "who teaches which subject" },
    { label: "4. Timetable", to: "/timetable", hint: "build → submit → approve" },
    { label: "5. Attendance", to: "/attendance", hint: "faculty mark their periods" }
  ]
);

async function answer(rawPrompt) {
  const q = ` ${rawPrompt.toLowerCase().trim()} `;
  try {
    // 1. Requests to change data -> point to the page that does it
    if (/\b(add|create|register|enrol|enroll|new|update|edit|change|modify|delete|remove|deactivate|assign|import|how do i|how to)\b/.test(q)) {
      const where = WHERE_TO_CHANGE.filter((w) => w.test.test(q));
      if (where.length) {
        return links(
          "I don't change records from chat. Changes go through the page for them, where they're validated and logged in the audit trail:\n" +
            where.map((w) => `• ${w.label}: ${w.how}`).join("\n"),
          where.map((w) => ({ label: `Open ${w.label}`, to: w.to }))
        );
      }
    }
    if (/\b(help|hi|hello|what can you)\b/.test(q)) return HELP;

    // 2. Personal questions
    if (/\bmy (classes|periods|timetable|schedule)\b|\b(classes|periods|schedule) today\b/.test(q)) return await myDay();
    if (/\bmy attendance\b|\bmy child|\bmy son|\bmy daughter/.test(q)) return await myAttendance();

    // 3. Lists and summaries
    if (/attendance/.test(q)) return await todaysAttendance();
    if (/\bhods?\b|head of department/.test(q)) return await departments(true);
    if (/student/.test(q)) return await students(q);
    if (/faculty|teacher|professor|staff/.test(q)) return await faculty();
    if (/department/.test(q)) return await departments(false);
    if (/\bclass(es)?\b|section/.test(q)) return await classes();
    if (/subject/.test(q)) return await subjects();
    if (/timetable|approval/.test(q)) return await timetables(/pending|approval|submitted|waiting/.test(q));
    if (/leave|\bod\b/.test(q)) return await leaves();
    if (/\busers?\b|roles?\b|accounts?\b/.test(q)) return await users();
    if (/summary|overview|dashboard|count|how many|total/.test(q)) return await summary();
    return HELP;
  } catch (err) {
    if (err instanceof ApiError && err.status === 403) {
      return { content: "Your role doesn't have access to that information.", blockType: "error" };
    }
    return { content: `I couldn't load that from the server: ${err?.message || "unknown error"}.`, blockType: "error" };
  }
}

async function students(q) {
  const list = await usersApi.students();
  // "students in CSE" / "students in CSE-3-A": match a class code or department code mentioned in the question
  const codes = [...new Set(list.map((s) => s.classCode).filter(Boolean))];
  const cls = codes.find((c) => q.includes(c.toLowerCase()));
  const dept = !cls && [...new Set(codes.map((c) => c.split("-")[0]))].find((d) => new RegExp(`\\b${d.toLowerCase()}\\b`).test(q));
  const rows = list.filter((s) => (cls ? s.classCode === cls : dept ? s.classCode?.startsWith(`${dept}-`) : true));
  if (!rows.length) {
    return links(
      list.length ? `No students found${cls ? ` in ${cls}` : dept ? ` in ${dept}` : ""}.` : "There are no students yet. Create classes first, then add students one by one or import a CSV.",
      [{ label: "Open User Management", to: "/users" }]
    );
  }
  return table(
    `${rows.length} student${rows.length === 1 ? "" : "s"}${cls ? ` in ${cls}` : dept ? ` in ${dept}` : ""}.`,
    [{ key: "rollNo", label: "Roll No", mono: true }, { key: "name", label: "Name", strong: true }, { key: "classCode", label: "Class" }, { key: "email", label: "Email" }, { key: "status", label: "Status", status: true }],
    rows
  );
}

async function faculty() {
  const [fac, hods] = await Promise.all([usersApi.list({ role: "FACULTY" }), usersApi.list({ role: "HOD" }).catch(() => [])]);
  const rows = [...hods, ...fac];
  if (!rows.length) return links("There are no faculty or HOD accounts yet.", [{ label: "Open User Management", to: "/users" }]);
  return table(
    `${fac.length} faculty and ${hods.length} HOD account${hods.length === 1 ? "" : "s"}.`,
    [{ key: "employeeId", label: "Emp ID", mono: true }, { key: "name", label: "Name", strong: true }, { key: "roleDisplayName", label: "Role" }, { key: "departmentCode", label: "Dept" }, { key: "designation", label: "Designation" }, { key: "status", label: "Status", status: true }],
    rows
  );
}

async function departments(hodFocus) {
  const list = await setupApi.departments();
  if (!list.length) return links("No departments yet. Add them in Academic Setup → Departments.", [{ label: "Open Academic Setup", to: "/setup" }]);
  const withoutHod = list.filter((d) => !d.hodName).length;
  return {
    content: `${list.length} department${list.length === 1 ? "" : "s"}.` + (hodFocus || withoutHod ? ` ${withoutHod ? `${withoutHod} still need${withoutHod === 1 ? "s" : ""} an HOD (assign one in Academic Setup → Departments).` : "Every department has an HOD."}` : ""),
    blockType: "departments-list",
    data: list
  };
}

async function classes() {
  const list = await setupApi.classes();
  if (!list.length) return links("No classes yet. A class is department + year + section + semester; add them in Academic Setup → Classes.", [{ label: "Open Academic Setup", to: "/setup" }]);
  return table(`${list.length} class${list.length === 1 ? "" : "es"}.`, [{ key: "code", label: "Class", strong: true }, { key: "departmentCode", label: "Dept" }, { key: "year", label: "Year" }, { key: "section", label: "Section" }, { key: "semester", label: "Semester" }], list);
}

async function subjects() {
  const list = await setupApi.subjects();
  if (!list.length) return links("No subjects yet. Add them in Academic Setup → Subjects.", [{ label: "Open Academic Setup", to: "/setup" }]);
  return table(`${list.length} subject${list.length === 1 ? "" : "s"}.`, [{ key: "code", label: "Code", mono: true }, { key: "name", label: "Name", strong: true }, { key: "departmentCode", label: "Dept" }, { key: "semester", label: "Sem" }, { key: "credits", label: "Credits" }, { key: "type", label: "Type" }], list);
}

async function timetables(pendingOnly) {
  const list = await timetableApi.list(pendingOnly ? { status: "SUBMITTED" } : undefined);
  if (!list.length) {
    return links(pendingOnly ? "No timetables are waiting for approval." : "No timetables yet. The HOD creates one per class in Timetable.", [{ label: "Open Timetable", to: "/timetable" }]);
  }
  return table(
    pendingOnly ? `${list.length} timetable${list.length === 1 ? "" : "s"} waiting for approval.` : `${list.length} timetable${list.length === 1 ? "" : "s"}.`,
    [{ key: "classCode", label: "Class", strong: true }, { key: "academicYear", label: "Year" }, { key: "semester", label: "Sem" }, { key: "status", label: "Status", status: true }],
    list
  );
}

async function leaves() {
  const list = await attendanceApi.leaves();
  if (!list.length) return links("There are no leave or OD requests.", [{ label: "Open Leave & OD", to: "/leaves" }]);
  return table(
    `${list.length} leave/OD request${list.length === 1 ? "" : "s"}.`,
    [{ key: "studentName", label: "Student", strong: true }, { key: "classCode", label: "Class" }, { key: "type", label: "Type" }, { key: "fromDate", label: "From" }, { key: "toDate", label: "To" }, { key: "status", label: "Status", status: true }],
    list
  );
}

async function users() {
  const list = await usersApi.list();
  const byRole = list.reduce((acc, u) => ({ ...acc, [u.roleDisplayName]: (acc[u.roleDisplayName] || 0) + 1 }), {});
  return {
    content: `${list.length} user account${list.length === 1 ? "" : "s"} you can see.`,
    blockType: "summary-cards",
    data: { cards: Object.entries(byRole).map(([label, value]) => ({ label, value, sub: "accounts" })) }
  };
}

async function todaysAttendance() {
  const d = await miscApi.dashboard();
  const section = d.college || d.department;
  if (!section) return myAttendance();
  const rows = d.college
    ? d.college.departments.map((x) => ({ title: `${x.code} · ${x.name}`, meta: x.total ? `${x.present}/${x.total} present` : "No sessions marked yet", value: x.total ? `${x.percentage}%` : "—" }))
    : (d.department.classes || []).map((x) => ({ title: x.code, meta: x.total ? `${x.present}/${x.total} present` : "No sessions marked yet", value: x.total ? `${x.percentage}%` : "—" }));
  const records = section.todayRecords ?? (section.classes || []).reduce((n, c) => n + c.total, 0);
  return {
    content: records ? `Attendance for ${d.today}.` : `No attendance has been marked yet for ${d.today}.`,
    blockType: "summary-cards",
    data: {
      cards: [
        { label: "Today's attendance", value: records ? `${section.todayPercentage}%` : "—", sub: `${records} records` },
        { label: "Students", value: section.students ?? "—", sub: "active" },
        { label: "Faculty", value: section.faculty ?? "—", sub: "active" }
      ],
      rows
    }
  };
}

async function myAttendance() {
  const list = await attendanceApi.mine();
  if (!list.length) return text("No attendance records found for you yet.");
  const rows = list.flatMap((s) => s.subjects.map((x) => ({ title: `${x.subjectCode} · ${x.subjectName}`, meta: `${list.length > 1 ? `${s.studentName} · ` : ""}${x.attended}/${x.conducted} attended`, value: `${x.percentage}%`, status: x.shortage ? "Shortage" : undefined })));
  return {
    content: list.map((s) => `${s.studentName} (${s.classCode}): ${s.conducted ? `${s.percentage}% overall` : "no classes recorded yet"}${s.shortage ? ` — below the ${s.threshold}% requirement` : ""}.`).join("\n"),
    blockType: "summary-cards",
    data: { cards: list.map((s) => ({ label: s.studentName, value: s.conducted ? `${s.percentage}%` : "—", sub: `${s.attended}/${s.conducted} periods` })), rows }
  };
}

async function myDay() {
  const date = todayISO();
  const list = await timetableApi.myDay(date);
  if (!list.length) return text(`You have no periods today (${date}). Timetables only count once they're approved.`);
  return table(
    `Your periods today (${date}).`,
    [{ key: "period", label: "Period", strong: true }, { key: "time", label: "Time" }, { key: "classCode", label: "Class" }, { key: "subject", label: "Subject" }, { key: "room", label: "Room" }, { key: "facultyName", label: "Faculty" }],
    list.map((p) => ({ ...p, period: `P${p.slotNo}${p.substitution ? " (sub)" : ""}`, time: `${p.startTime?.slice(0, 5)}–${p.endTime?.slice(0, 5)}`, subject: `${p.subjectCode} · ${p.subjectName}` }))
  );
}

async function summary() {
  const d = await miscApi.dashboard();
  if (d.college) {
    const c = d.college;
    return { content: `College overview for ${d.today}.`, blockType: "summary-cards", data: { cards: [
      { label: "Departments", value: c.departmentCount, sub: "configured" },
      { label: "Students", value: c.students, sub: "active" },
      { label: "Faculty", value: c.faculty, sub: "active" },
      { label: "Pending timetables", value: c.pendingTimetables, sub: "awaiting approval" }
    ] } };
  }
  if (d.department) return todaysAttendance();
  if (d.myAttendance || (d.children || []).length) return myAttendance();
  return text(`Signed in as ${titleCase(d.role?.replace("_", " "))}. Ask "my classes today" or "help".`);
}
