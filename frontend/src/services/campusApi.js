import { api, request } from "./apiClient";

/** One place for every backend endpoint. */
export const authApi = {
  login: (email, password) => request("/api/auth/login", { method: "POST", body: { email, password }, auth: false }),
  logout: (refreshToken) => request("/api/auth/logout", { method: "POST", body: { refreshToken }, auth: false }),
  me: () => api.get("/api/auth/me"),
  changePassword: (currentPassword, newPassword) => api.post("/api/auth/change-password", { currentPassword, newPassword }),
  validateInvite: (token) => request("/api/auth/invite/validate", { query: { token }, auth: false }),
  completeInvite: (token, password) => request("/api/auth/invite/complete", { method: "POST", body: { token, password }, auth: false }),
};

export const usersApi = {
  list: (params) => api.get("/api/users", params),
  creatableRoles: () => api.get("/api/users/creatable-roles"),
  create: (payload) => api.post("/api/users", payload),
  update: (id, payload) => api.put(`/api/users/${id}`, payload),
  setStatus: (id, active) => api.patch(`/api/users/${id}/status`, { active }),
  resetPassword: (id, newPassword) => api.post(`/api/users/${id}/reset-password`, newPassword ? { newPassword } : {}),
  resendInvite: (id) => api.post(`/api/users/${id}/resend-invite`),
  importCsv: (role, file, { classId, departmentId } = {}) => {
    const fd = new FormData();
    fd.append("file", file);
    const q = new URLSearchParams({ role });
    if (classId) q.set("classId", classId);
    if (departmentId) q.set("departmentId", departmentId);
    return api.upload(`/api/users/import?${q.toString()}`, fd);
  },
  students: (params) => api.get("/api/students", params),
};

export const rolesApi = {
  list: () => api.get("/api/roles"),
  permissions: () => api.get("/api/permissions"),
  update: (id, codes) => api.put(`/api/roles/${id}/permissions`, { codes }),
};

export const setupApi = {
  college: () => api.get("/api/college"),
  saveCollege: (p) => api.put("/api/college", p),
  years: () => api.get("/api/academic-years"),
  createYear: (p) => api.post("/api/academic-years", p),
  setCurrentYear: (id) => api.post(`/api/academic-years/${id}/set-current`),
  departments: () => api.get("/api/departments"),
  createDepartment: (p) => api.post("/api/departments", p),
  updateDepartment: (id, p) => api.put(`/api/departments/${id}`, p),
  deleteDepartment: (id) => api.del(`/api/departments/${id}`),
  assignHod: (id, userId) => api.put(`/api/departments/${id}/hod`, { userId }),
  slots: () => api.get("/api/slots"),
  createSlot: (p) => api.post("/api/slots", p),
  deleteSlot: (id) => api.del(`/api/slots/${id}`),
  classes: (departmentId) => api.get("/api/classes", { departmentId }),
  createClass: (p) => api.post("/api/classes", p),
  deleteClass: (id) => api.del(`/api/classes/${id}`),
  subjects: (departmentId, semester) => api.get("/api/subjects", { departmentId, semester }),
  createSubject: (p) => api.post("/api/subjects", p),
  deleteSubject: (id) => api.del(`/api/subjects/${id}`),
  mappings: (params) => api.get("/api/faculty-subjects", params),
  assign: (p) => api.post("/api/faculty-subjects", p),
  unassign: (id) => api.del(`/api/faculty-subjects/${id}`),
};

export const timetableApi = {
  list: (params) => api.get("/api/timetables", params),
  get: (id) => api.get(`/api/timetables/${id}`),
  create: (classId) => api.post("/api/timetables", { classId }),
  saveEntries: (id, entries) => api.put(`/api/timetables/${id}/entries`, { entries }),
  submit: (id) => api.post(`/api/timetables/${id}/submit`),
  approve: (id, remarks) => api.post(`/api/timetables/${id}/approve`, { remarks }),
  reject: (id, remarks) => api.post(`/api/timetables/${id}/reject`, { remarks }),
  reopen: (id) => api.post(`/api/timetables/${id}/reopen`),
  myDay: (date) => api.get("/api/timetables/me/day", { date }),
  myWeek: () => api.get("/api/timetables/me/week"),
  substitutions: (date) => api.get("/api/substitutions", { date }),
  substitute: (p) => api.post("/api/substitutions", p),
  removeSubstitution: (id) => api.del(`/api/substitutions/${id}`),
};

export const attendanceApi = {
  roster: (entryId, date) => api.get("/api/attendance/roster", { entryId, date }),
  mark: (entryId, date, records) => api.post("/api/attendance/mark", { entryId, date, records }),
  lock: (id) => api.post(`/api/attendance/sessions/${id}/lock`),
  sessions: (classId, date) => api.get("/api/attendance/sessions", { classId, date }),
  mine: () => api.get("/api/attendance/me"),
  student: (id) => api.get(`/api/attendance/students/${id}`),
  leaves: (status) => api.get("/api/leaves", { status }),
  applyLeave: (p) => api.post("/api/leaves", p),
  approveLeave: (id, remarks) => api.post(`/api/leaves/${id}/approve`, { remarks }),
  rejectLeave: (id, remarks) => api.post(`/api/leaves/${id}/reject`, { remarks }),
};

export const reportApi = {
  attendance: (params) => api.get("/api/reports/attendance", params),
};

export const miscApi = {
  dashboard: () => api.get("/api/dashboard"),
  notifications: () => api.get("/api/notifications"),
  readNotification: (id) => api.post(`/api/notifications/${id}/read`),
  readAll: () => api.post("/api/notifications/read-all"),
  audit: (params) => api.get("/api/audit-logs", params),
};
