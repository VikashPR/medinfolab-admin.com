export interface ResearchArea {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  status: string;
  order?: number;
  updatedAt?: string;
}

export interface Publication {
  id: string;
  slug: string;
  title: string;
  authors: string[];
  venue: string;
  year: number;
  type: string;
  abstract: string;
  url: string;
  order?: number;
  updatedAt?: string;
}

export interface Facility {
  id: string;
  slug: string;
  name: string;
  summary: string;
  category: string;
  availability: string;
  order?: number;
  updatedAt?: string;
}

export interface NewsItem {
  id: string;
  slug: string;
  title: string;
  summary: string;
  date: string;
  category: string;
  url: string;
  order?: number;
  updatedAt?: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  summary: string;
  initials: string;
  order?: number;
  updatedAt?: string;
}

export type CollectionName = "research" | "publications" | "facilities" | "news" | "team";
