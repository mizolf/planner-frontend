export type TripStatus = "UPCOMING" | "IN_PROGRESS" | "COMPLETED";

export type TripVisibility = "PRIVATE" | "PUBLIC";

export type Interest =
  | "CULTURE"
  | "FOOD"
  | "ADVENTURE"
  | "NATURE"
  | "NIGHTLIFE"
  | "SHOPPING"
  | "RELAXATION"
  | "HISTORY";

/** All interests, in the order in which they are shown everywhere. */
export const INTERESTS: Interest[] = [
  "CULTURE",
  "FOOD",
  "ADVENTURE",
  "NATURE",
  "NIGHTLIFE",
  "SHOPPING",
  "RELAXATION",
  "HISTORY",
];

/** Material Symbols icon per interest. */
export const INTEREST_ICONS: Record<Interest, string> = {
  CULTURE: "theater_comedy",
  FOOD: "restaurant",
  ADVENTURE: "hiking",
  NATURE: "forest",
  NIGHTLIFE: "nightlife",
  SHOPPING: "shopping_bag",
  RELAXATION: "spa",
  HISTORY: "account_balance",
};

export type ActivityCategory =
  | "ATTRACTION"
  | "TRANSPORT"
  | "ACCOMMODATION"
  | "RESTAURANT"
  | "OTHER";

/** Material Symbols icon per activity category, shared by the card badge and the dialogs. */
export const CATEGORY_ICONS: Record<ActivityCategory, string> = {
  ATTRACTION: "attractions",
  TRANSPORT: "directions_bus",
  ACCOMMODATION: "hotel",
  RESTAURANT: "restaurant",
  OTHER: "category",
};

export interface CreateTripRequest {
  name: string;
  description?: string;
  destination: string;
  latitude?: number;
  longitude?: number;
  startDate: string;
  endDate: string;
  budget?: number;
  interests?: Interest[];
}

export interface UpdateTripRequest {
  name?: string;
  description?: string;
  destination?: string;
  // Explicit null clears coordinates server-side (edit is a full replace)
  latitude?: number | null;
  longitude?: number | null;
  startDate?: string;
  endDate?: string;
  budget?: number;
  interests?: Interest[];
}

export interface TripResponse {
  id: number;
  name: string;
  description: string;
  destination: string;
  latitude: number | null;
  longitude: number | null;
  startDate: string;
  endDate: string;
  status: TripStatus;
  budget: number;
  interests: Interest[];
  // Additive + backward-compatible: existing rows default to PRIVATE server-side.
  visibility: TripVisibility;
  // Permanent public URL of the cover image; null when no image is uploaded.
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTripDayRequest {
  dayNumber: number;
  date: string;
  title?: string;
  notes?: string;
}

export interface UpdateTripDayRequest {
  dayNumber?: number;
  date?: string;
  title?: string;
  notes?: string;
}

export type MemberRole = "OWNER" | "EDITOR" | "VIEWER";

export interface UpdateMemberRoleRequest {
  role: MemberRole;
}

export interface ActivityResponse {
  id: number;
  name: string;
  description: string | null;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  startTime: string | null;
  endTime: string | null;
  category: ActivityCategory | null;
  cost: number | null;
}

export interface CreateTripActivityRequest {
  name: string;
  description?: string;
  location?: string;
  latitude?: number;
  longitude?: number;
  startTime?: string;
  endTime?: string;
  category?: ActivityCategory;
  cost?: number;
}

export interface TripActivityResponse {
  id: number;
  name: string;
  description: string | null;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  startTime: string | null;
  endTime: string | null;
  category: ActivityCategory | null;
  cost: number | null;
}

export interface UpdateTripActivityRequest {
  name?: string;
  description?: string;
  location?: string;
  // Explicit null clears coordinates server-side (once the backend honors it)
  latitude?: number | null;
  longitude?: number | null;
  startTime?: string;
  endTime?: string;
  category?: ActivityCategory;
  cost?: number;
}

export interface TripDayResponse {
  id: number;
  dayNumber: number;
  date: string;
  title: string | null;
  notes: string | null;
  activities: ActivityResponse[];
}

export interface TripMemberResponse {
  userId: number;
  fullName: string;
  email: string;
  role: MemberRole;
  joinedAt: string;
}

export interface TripDetailResponse extends TripResponse {
  days: TripDayResponse[];
  members: TripMemberResponse[];
}

export type TripDetailErrorKind =
  | "NOT_FOUND"
  | "NO_ACCESS"
  | "UNAUTHENTICATED"
  | "GENERIC";
