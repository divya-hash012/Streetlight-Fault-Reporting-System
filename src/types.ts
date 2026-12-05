export type ComplaintStatus = 'Pending' | 'In Progress' | 'Resolved';
export type ComplaintPriority = 'High' | 'Medium' | 'Low';

export const COMPLAINT_CATEGORIES = [
  'Streetlight Not Working',
  'Light Flickering',
  'Damaged Streetlight',
  'Streetlight Pole Damage',
  'Other Issues',
] as const;

export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];

export interface AuthUser {
  id: number;
  role: 'user' | 'admin';
  fullName: string;
  email: string;
  mobile?: string;
  createdAt?: string;
}

export interface ComplaintUpdate {
  id: number;
  complaintId: number;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  note: string;
  updatedBy: string;
  createdAt: string;
}

export interface ComplaintFeedback {
  id: number;
  complaintId: number;
  userId: number;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface Complaint {
  id: number;
  complaintCode: string;
  userId: number;
  userName?: string;
  userEmail?: string;
  userMobile?: string;
  poleNumber: string;
  streetlightName: string | null;
  location: string;
  latitude: number | null;
  longitude: number | null;
  category: ComplaintCategory;
  description: string;
  imagePath: string | null;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  adminResponse: string | null;
  complaintDatetime: string;
  createdAt: string;
  updatedAt: string;
  updates?: ComplaintUpdate[];
  feedback?: ComplaintFeedback | null;
}

export interface NotificationItem {
  id: number;
  userId: number;
  complaintId: number;
  complaintCode: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface DuplicateCandidate {
  complaintCode: string;
  poleNumber: string;
  category: string;
  status: ComplaintStatus;
  location: string;
  createdAt: string;
}

export interface PublicSummary {
  total: number;
  pending: number;
  inProgress: number;
  resolved: number;
  avgRating: number | null;
  feedbackCount: number;
}

export interface AdminAnalytics {
  summary: {
    total: number;
    pending: number;
    inProgress: number;
    resolved: number;
    highPriority: number;
    avgRating: number | null;
  };
  byCategory: Array<{ category: string; count: number }>;
  byMonth: Array<{ month: string; total: number; resolved: number; pending: number }>;
  byPriority: Array<{ priority: string; count: number }>;
}

export type AppView =
  | 'about'
  | 'login'
  | 'register'
  | 'user-home'
  | 'report'
  | 'track'
  | 'my-complaints'
  | 'profile'
  | 'admin-login'
  | 'admin-dashboard';
