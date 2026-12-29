export const colors = {
  rose: "#e11d48",
  roseDark: "#be123c",
  roseSoft: "#fff1f2",
  roseBorder: "#fecdd3",
  slate900: "#0f172a",
  slate800: "#1e293b",
  slate700: "#334155",
  slate600: "#475569",
  slate500: "#64748b",
  slate400: "#94a3b8",
  slate200: "#e2e8f0",
  slate100: "#f1f5f9",
  slate50: "#f8fafc",
  white: "#ffffff",
  page: "#f4f5f7",
  hairline: "#e9ecf0",
  amber50: "#fffbeb",
  amber700: "#b45309",
  red50: "#fef2f2",
  red700: "#b91c1c",
  emerald50: "#ecfdf5",
  emerald700: "#047857",
  indigo50: "#eef2ff",
  indigo700: "#4338ca",
  purple50: "#faf5ff",
  purple700: "#7e22ce",
};

export const statusColors: Record<string, { bg: string; text: string }> = {
  REQUESTING: { bg: "#fffbeb", text: "#b45309" },
  ACCEPTED: { bg: "#eef2ff", text: "#4338ca" },
  EN_ROUTE: { bg: "#faf5ff", text: "#7e22ce" },
  ARRIVED: { bg: "#fff1f2", text: "#be123c" },
  COMPLETED: { bg: "#ecfdf5", text: "#047857" },
  CANCELLED: { bg: "#f1f5f9", text: "#64748b" },
  DECLINED: { bg: "#fef2f2", text: "#b91c1c" },
};

export const urgencyColors: Record<string, { bg: string; text: string }> = {
  ASAP: { bg: "#fef2f2", text: "#b91c1c" },
  SAME_DAY: { bg: "#fff7ed", text: "#c2410c" },
  SCHEDULED: { bg: "#f1f5f9", text: "#475569" },
};

export const requestStatusLabels: Record<string, string> = {
  REQUESTING: "Pending",
  ACCEPTED: "Accepted",
  EN_ROUTE: "En route",
  ARRIVED: "Arrived",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  DECLINED: "Declined",
};

export const urgencyLabels: Record<string, string> = {
  ASAP: "ASAP",
  SAME_DAY: "Same day",
  SCHEDULED: "Scheduled",
};

export const repStatusLabels: Record<string, string> = {
  AVAILABLE: "Available",
  BUSY: "Busy",
  OFF_DUTY: "Off duty",
  VACATION: "Vacation",
};

export const repStatusTones: Record<string, { bg: string; text: string }> = {
  AVAILABLE: { bg: "#047857", text: "#ffffff" },
  BUSY: { bg: "#b45309", text: "#ffffff" },
  OFF_DUTY: { bg: "#475569", text: "#ffffff" },
  VACATION: { bg: "#4338ca", text: "#ffffff" },
};

export const procedureTypes = [
  "PPM",
  "ICD",
  "CRT",
  "Extraction",
  "Loop",
  "EP Study",
  "Ablation",
  "Watchman",
  "Structural Heart",
  "Leadless PPM",
  "CRT-D",
  "CRT-P",
  "Other",
];
