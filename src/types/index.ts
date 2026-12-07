export interface ResearchArea {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  order?: number;
  imageUrl?: string;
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
  bibtex?: string;
  order?: number;
  imageUrl?: string;
  updatedAt?: string;
}

export interface Facility {
  id: string;
  slug: string;
  name: string;
  summary: string;
  category: string;
  availability?: string;
  order?: number;
  imageUrl?: string;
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
  bibtex?: string;
  order?: number;
  imageUrl?: string;
  updatedAt?: string;
}


export type TeamCategory =
  | 'Professor'
  | 'Post Doc'
  | 'PhD'
  | 'M.tech'
  | 'Interns'
  | 'Project Staff'
  | 'Faculty'
  | 'Researchers'
  | 'PhD Scholars'
  | 'Students'
  | 'Alumni'
  | 'Collaborators';

export interface ProjectItem { title: string; link?: string; desc?: string; }
export interface PublicationItem { title: string; link?: string; venue?: string; year?: string; }
export interface AwardItem { title: string; link?: string; year?: string; }

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  category?: TeamCategory;
  subType?: 'Regular' | 'External' | string;
  credentials?: string;
  bio?: string;
  detailedBio?: string;
  labRoleDetail?: string;
  focus?: string[];
  skills?: string[];
  contributions?: string[];
  projects?: ProjectItem[];
  publications?: PublicationItem[];
  awards?: AwardItem[];
  social?: { email?: string; linkedin?: string; scholar?: string; };
  avatarUrl?: string;
  avatarFocus?: { x: number; y: number; zoom: number };
  email?: string;
  scholarUrl?: string;
  orcidUrl?: string;
  researchGateUrl?: string;
  websiteUrl?: string;
  linkedinUrl?: string;
  twitterUrl?: string;
  instagramUrl?: string;
  showEmail?: boolean;
  showSocialLinks?: boolean;
  showPublications?: boolean;
  showProjects?: boolean;
  isPublic?: boolean;
  published?: boolean;
  orderIndex?: number;
  order?: number;
  imageUrl?: string;
  updatedAt?: string;
  summary?: string;
  initials?: string;
}


export type CollectionName = "research" | "publications" | "facilities" | "news" | "team";


