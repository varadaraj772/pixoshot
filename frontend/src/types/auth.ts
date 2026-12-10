export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  emailVerified?: boolean;
  displayName: string;
  photoURL: string | null;
}

export interface UserProfile {
  id?: string;
  name: string;
  email: string;
  avatar?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserCreatePayload {
  name: string;
  email: string;
  picture?: string;
}

export interface LegalConsentRecord {
  id?: string;
  userId?: string;
  version: string;
  documents?: string[];
  acceptedAt?: string;
}
