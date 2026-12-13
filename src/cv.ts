// The public CV. Name, title and contact links come from facts.ts.
export type Role = { company: string; role: string; dates: string; bullets: string[] };

export const cv = {
  summary:
    "Senior backend engineer with 7+ years in Python and PHP. Led a three-person team building a network-management platform for national fixed-line voice networks, handling over 1M call records a day. As a freelancer I build and run client systems end to end, including payment settlement and reconciliation for a coach's member site.",
  experience: [
    {
      company: "Independent Software Engineer",
      role: "freelance, private clients, part-time alongside mandatory national service",
      dates: "March 2025 – present",
      bullets: [
        "**Shervin Academy** (August 2025 – January 2026; support ongoing): built a coach's member website with online payments, intake forms and a guided workout player.",
        "Designed its payment settlement to handle retries and races: the bank callback, a retry page, a 5-minute reconciler and an admin check all settle through one row-locked path; discount uses are reserved for 30 minutes under lock and released on refund.",
        "Built a background video pipeline (FFmpeg, four resolutions and thumbnails) and a workout player that logs every set against a snapshot of the plan, so later edits never change a session in progress.",
        "**Callingo** (callingo.ir, August – October 2025): built an English-teaching platform: students buy lesson packages, admins assign teachers and schedule sessions, and lessons run on Google Meet.",
        "**Telegram program builder for a personal trainer** (March 2025 – June 2026, paid feature work; still in use): templates, supersets and branded PDF programs with exercise videos.",
        "Laravel, Python, MariaDB, Docker.",
      ],
    },
    {
      company: "Ava Communication Industries",
      role: "Software Lead, then System Engineer",
      dates: "Software Lead April 2023 – December 2024 · System Engineer April 2022 – April 2023",
      bullets: [
        "Architected a network-management platform covering fault, configuration, performance, accounting and security management (FCAPS) for national fixed-line voice networks (softswitches, PBXs), handling over 1M call records a day.",
        "Led a three-person team from design to operation, ran code reviews and mentored two interns.",
        "Migrated the backend from PHP 5 to PHP 7.4 so it could move to a supported Yii release and get security updates again.",
        "Wrote the platform's acceptance-test procedures from the customer's tender requirements and ran them with the customer.",
        "Built alerting for network faults and APIs for third-party integrations.",
      ],
    },
    {
      company: "Uoozet",
      role: "Software Developer",
      dates: "2019 – early 2022 (part-time from 2019, full-time from mid-2020)",
      bullets: [
        "Extended and ran a video-sharing platform built on a licensed script (PlayTube): uploads, FFmpeg processing and transfer to file storage, user channels and new features.",
      ],
    },
    {
      company: "Honar Omran",
      role: "Full-Stack Developer (Laravel), part-time",
      dates: "May 2019 – 2020, while studying",
      bullets: [
        "Built and maintained client websites, including an e-commerce site for a construction-tools distributor.",
        "Built two in-house products with two developers and a designer: a job marketplace and an immigration-services website.",
      ],
    },
  ] satisfies Role[],
  skills: [
    { label: "Backend", text: "Python and FastAPI; PHP 8, Laravel and Yii; Node.js" },
    { label: "Data", text: "Postgres, MariaDB/MySQL, SQL Server, Redis, TimescaleDB" },
    {
      label: "Operations",
      text: "Docker, nginx, Linux, Git, CI/CD with GitHub Actions, queues and background workers",
    },
    { label: "AI", text: "LLM APIs for structured extraction, with cost tracking" },
  ],
  education: [
    {
      dates: "2021 – 2024",
      text: "MSc Information Technology Engineering (E-Commerce), Jahan Nama Rayanee Institute of Higher Education",
    },
    { dates: "2016 – 2021", text: "BSc Applied Chemistry, K.N. Toosi University of Technology" },
  ],
  languages: "Persian (native) · English (professional working proficiency)",
};
