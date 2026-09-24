import { ResearchArea, Publication, Facility, NewsItem, TeamMember } from "@/types";

export const initialResearch: ResearchArea[] = [
  {
    id: "research-clinical-information",
    slug: "clinical-information",
    title: "Clinical information",
    summary: "Methods for organizing and interpreting information across clinical workflows.",
    description: "This area examines how health information is represented, shared, and used by people making decisions in care settings.",
    status: "Active",
    order: 1,
  },
  {
    id: "research-physiological-signals",
    slug: "physiological-signals",
    title: "Physiological signals",
    summary: "Analysis of signals collected from clinical and everyday health devices.",
    description: "This area studies signal quality, context, and interpretation across different sensing environments.",
    status: "Active",
    order: 2,
  },
  {
    id: "research-digital-systems",
    slug: "digital-systems",
    title: "Digital systems",
    summary: "Tools and interfaces designed around real clinical and research practice.",
    description: "This area focuses on building systems that are understandable, maintainable, and useful to the people who rely on them.",
    status: "Active",
    order: 3,
  },
];

export const initialPublications: Publication[] = [
  {
    id: "publication-signal-quality-2024",
    slug: "signal-quality-clinical-settings",
    title: "Assessing physiological signal quality in clinical settings",
    authors: ["Research Group"],
    venue: "Journal of Medical Informatics",
    year: 2024,
    type: "Journal article",
    abstract: "A methods study on evaluating physiological signal quality across changing clinical environments.",
    url: "#",
    order: 1,
  },
  {
    id: "publication-workflow-data-2023",
    slug: "clinical-workflows-health-data",
    title: "Health data and the design of clinical workflows",
    authors: ["Research Group"],
    venue: "Digital Health Methods",
    year: 2023,
    type: "Conference paper",
    abstract: "A study of how data tools can support clinical work without adding unnecessary complexity.",
    url: "#",
    order: 2,
  },
];

export const initialFacilities: Facility[] = [
  {
    id: "facility-signal-lab",
    slug: "signal-laboratory",
    name: "Signal laboratory",
    summary: "A workspace for collecting, reviewing, and analyzing physiological signals.",
    category: "Research space",
    availability: "By arrangement",
    order: 1,
  },
  {
    id: "facility-computing",
    slug: "computing-workspace",
    name: "Computing workspace",
    summary: "A shared environment for data preparation, analysis, and reproducible research workflows.",
    category: "Research space",
    availability: "By arrangement",
    order: 2,
  },
];

export const initialNews: NewsItem[] = [
  {
    id: "news-lab-update-2024-01",
    slug: "laboratory-update",
    title: "Laboratory update",
    summary: "An update on current research activity and upcoming work.",
    date: "2024-09-12",
    category: "Laboratory news",
    url: "#",
    order: 1,
  },
  {
    id: "news-methods-seminar-2024-02",
    slug: "methods-seminar",
    title: "Methods seminar",
    summary: "The group hosted a discussion on practical methods for working with health data.",
    date: "2024-06-18",
    category: "Seminar",
    url: "#",
    order: 2,
  },
];

export const initialTeam: TeamMember[] = [
  {
    id: "team-lead",
    name: "Research lead",
    role: "Principal investigator",
    summary: "Leads the laboratory's research direction and collaborations.",
    initials: "RL",
    order: 1,
  },
  {
    id: "team-methods",
    name: "Methods group",
    role: "Research scientists",
    summary: "Develops methods for working with clinical data and physiological signals.",
    initials: "MG",
    order: 2,
  },
  {
    id: "team-systems",
    name: "Systems group",
    role: "Engineers and designers",
    summary: "Builds research tools that can work in real clinical environments.",
    initials: "SG",
    order: 3,
  },
];
