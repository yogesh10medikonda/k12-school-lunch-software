export type FeedbackCategory = 'bug' | 'feature' | 'usability' | 'general';
export type FeedbackStatus = 'new' | 'reviewed' | 'resolved';

export interface FeedbackItem {
  _id: string;
  category: FeedbackCategory;
  rating: number;
  message: string;
  pagePath?: string;
  role?: string;
  status: FeedbackStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface EventTotalRow {
  _id: string;
  count: number;
}

export interface DailyAcquisitionRow {
  _id: {
    day: string;
    eventName: string;
  };
  count: number;
}

export interface TopSourceRow {
  _id: string | null;
  count: number;
}

export interface AdminAnalyticsSummary {
  windowDays: number;
  totalsByEvent: EventTotalRow[];
  dailyAcquisition: DailyAcquisitionRow[];
  topSources: TopSourceRow[];
  openFeedback: number;
}