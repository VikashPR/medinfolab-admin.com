import { ResearchArea, Publication, Facility, NewsItem, TeamMember } from "@/types";

export const initialResearch: ResearchArea[] = [
  {
    id: "research-explainable-ai-for-healthcare",
    slug: "explainable-ai-for-healthcare",
    title: "Explainable AI for healthcare",
    summary: "Machine learning and pattern recognition for digital health, designed so its decisions can be explained.",
    description: "Machine learning and pattern recognition for digital health, designed so its decisions can be explained.",
    imageUrl: "/illustrations/research-01.svg",
    order: 1,
  },
  {
    id: "research-affective-computing",
    slug: "affective-computing",
    title: "Affective computing",
    summary: "Stress, emotion, mental health and wellbeing estimated from physiological signals and behaviour.",
    description: "Stress, emotion, mental health and wellbeing estimated from physiological signals and behaviour.",
    imageUrl: "/illustrations/research-02.svg",
    order: 2,
  },
  {
    id: "research-behaviour-analytics",
    slug: "behaviour-analytics",
    title: "Behaviour analytics",
    summary: "Attention and daily behaviour understood from cameras and ambient sensors, including in vehicles.",
    description: "Attention and daily behaviour understood from cameras and ambient sensors, including in vehicles.",
    imageUrl: "/illustrations/research-03.svg",
    order: 3,
  },
  {
    id: "research-wearables-and-sensors",
    slug: "wearables-and-sensors",
    title: "Wearables and sensors",
    summary: "Biomedical devices, smart garments and sensors that capture signals in everyday settings.",
    description: "Biomedical devices, smart garments and sensors that capture signals in everyday settings.",
    imageUrl: "/illustrations/research-04.svg",
    order: 4,
  },
  {
    id: "research-signal-and-image-analysis",
    slug: "signal-and-image-analysis",
    title: "Signal and image analysis",
    summary: "Methods for biomedical signals such as ECG and PPG, and for medical and infrared images.",
    description: "Methods for biomedical signals such as ECG and PPG, and for medical and infrared images.",
    imageUrl: "/illustrations/research-05.svg",
    order: 5,
  },
  {
    id: "research-iomt-and-smart-spaces",
    slug: "iomt-and-smart-spaces",
    title: "IoMT and smart spaces",
    summary: "Connected devices and smart environments, with privacy, ethics, regulation and medical standards in view.",
    description: "Connected devices and smart environments, with privacy, ethics, regulation and medical standards in view.",
    imageUrl: "/illustrations/research-06.svg",
    order: 6,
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
