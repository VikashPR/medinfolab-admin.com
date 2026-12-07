export interface FacultyEntryItem {
  id: string;
  title: string;
  description?: string;
  order: number;
}

export interface FacultyAcademicLinkItem {
  id: string;
  label: string;
  url: string | null;
  order: number;
}

export interface FacultyProfileRecord {
  id: string;
  recordType?: string;
  isPublic?: boolean;
  published?: boolean;
  name: string;
  role: string;
  department: string;
  institution: string;
  labRole?: string;
  photo: {
    url: string;
    alt: string;
  };
  about: string;
  research: FacultyEntryItem[];
  honours: FacultyEntryItem[];
  professionalActivities: FacultyEntryItem[];
  academicLinks: FacultyAcademicLinkItem[];
  appointmentsEducation: FacultyEntryItem[];
  updatedAt?: string;
}

export const DEFAULT_FACULTY_PROFILE: FacultyProfileRecord = {
  id: "faculty-profile",
  recordType: "faculty-profile",
  isPublic: false,
  published: false,
  name: "Dr. Nagarajan Ganapathy",
  role: "Associate Professor",
  department: "Department of Biomedical Engineering",
  institution: "Indian Institute of Technology Hyderabad",
  labRole: "Principal Investigator",
  photo: {
    url: "/media/nagarajan-ganapathy-portrait.jpg",
    alt: "Portrait of Dr. Nagarajan Ganapathy",
  },
  about:
    "Dr. Ganapathy leads the Medical Informatics and Digital Health Laboratory at IIT Hyderabad. His research integrates artificial intelligence, physiological sensing and clinical data science, with a focus on affective computing, multimodal sensor fusion and non-contact vital sign monitoring.",
  appointmentsEducation: [
    {
      id: "appointment-1",
      title: "Associate Professor",
      description:
        "Department of Biomedical Engineering, IIT Hyderabad (joined April 2022 as Assistant Professor)",
      order: 0,
    },
    {
      id: "appointment-2",
      title: "Postdoctoral Research Fellow",
      description: "PLRI, TU Braunschweig, Germany · 2020–2022",
      order: 1,
    },
    {
      id: "appointment-3",
      title: "Senior Research Fellow",
      description: "IIT Madras · 2020",
      order: 2,
    },
    {
      id: "appointment-4",
      title: "Institute Pre-Doctoral Fellow",
      description: "IIT Madras · 2019",
      order: 3,
    },
    {
      id: "appointment-5",
      title: "Visiting Research Scientist",
      description: "PLRI, TU Braunschweig, Germany · 2017–2018",
      order: 4,
    },
    {
      id: "appointment-6",
      title: "Ph.D. in Biomedical Engineering",
      description: "IIT Madras · 2019",
      order: 5,
    },
    {
      id: "appointment-7",
      title: "M.E. in Computer Science and Engineering",
      description: "Anna University · 2012",
      order: 6,
    },
    {
      id: "appointment-8",
      title: "B.Tech. in Information Technology",
      description: "Anna University · 2009",
      order: 7,
    },
  ],
  research: [
    { id: "research-1", title: "Artificial Intelligence", order: 0 },
    { id: "research-2", title: "Machine Learning", order: 1 },
    { id: "research-3", title: "Deep Learning", order: 2 },
    { id: "research-4", title: "Behavioral Informatics", order: 3 },
    { id: "research-5", title: "Affective Computing", order: 4 },
    { id: "research-6", title: "Clinical Data Science", order: 5 },
    { id: "research-7", title: "Computer Vision", order: 6 },
    { id: "research-8", title: "Multimodal Sensor Fusion", order: 7 },
    { id: "research-9", title: "Biosignal and Image Analytics", order: 8 },
    { id: "research-10", title: "Non-contact Vital Sign Monitoring", order: 9 },
  ],
  honours: [
    {
      id: "honour-1",
      title: "Fulbright-Nehru Academic and Professional Excellence Fellowship",
      description: "MIT · 2026 award; scheduled March 2027",
      order: 0,
    },
    {
      id: "honour-2",
      title: "Studienqualitätsmittel (SQM) Grant",
      description: "TU Braunschweig · wearable stress and cognitive workload monitoring, 2021–2022",
      order: 1,
    },
    {
      id: "honour-3",
      title: "Studienqualitätsmittel (SQM) Grant",
      description: "TU Braunschweig · IoT and COVID-19 hand hygiene, 2021",
      order: 2,
    },
    {
      id: "honour-4",
      title: "Institute Pre-Doctoral Fellowship",
      description: "IIT Madras · 2019–2020",
      order: 3,
    },
    {
      id: "honour-5",
      title: "DAAD Bi-National Guided Research Fellowship",
      description: "Germany · 2017–2018",
      order: 4,
    },
    {
      id: "honour-6",
      title: "Half-Time Research Assistantship (HTRA)",
      description: "MHRD, Government of India · 2015–2019",
      order: 5,
    },
  ],
  professionalActivities: [
    {
      id: "professionalActivities-1",
      title: "Associate Editor",
      description: "IEEE Transactions on Affective Computing",
      order: 0,
    },
    {
      id: "professionalActivities-2",
      title: "Reviewer",
      description: "IEEE Journal of Biomedical and Health Informatics",
      order: 1,
    },
    {
      id: "professionalActivities-3",
      title: "Reviewer",
      description: "Biomedical Signal Processing and Control, Elsevier",
      order: 2,
    },
    {
      id: "professionalActivities-4",
      title: "Reviewer",
      description: "Medical & Biological Engineering & Computing, Springer",
      order: 3,
    },
    {
      id: "professionalActivities-5",
      title: "Member",
      description: "IEEE",
      order: 4,
    },
    {
      id: "professionalActivities-6",
      title: "Member",
      description: "Deutsche Gesellschaft für Biomedizinische Technik (DGBMT)",
      order: 5,
    },
  ],
  academicLinks: [
    {
      id: "scholar",
      label: "Google Scholar (CV link)",
      url: "https://tinyurl.com/e26nnssm",
      order: 0,
    },
    {
      id: "email",
      label: "Email",
      url: "mailto:gnagarajan@bme.iith.ac.in",
      order: 1,
    },
    {
      id: "faculty",
      label: "Faculty profile",
      url: "https://iith.ac.in/bme/gnagarajan/",
      order: 2,
    },
    {
      id: "github",
      label: "GitHub",
      url: "https://github.com/nagaganapathy",
      order: 3,
    },
    {
      id: "linkedin",
      label: "LinkedIn",
      url: "https://www.linkedin.com/in/g-nagarajan/",
      order: 4,
    },
  ],
};
