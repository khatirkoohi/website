// The words every page shares. Pages and the CV read them from here; no other file repeats them.
export const facts = {
  name: "Mojtaba Khatirkoohi",
  title: "Senior Backend Engineer",
  sentence:
    "I build and run backend systems for data and payments: a network-management platform for national fixed-line voice networks, handling over 1M call records a day, and payment settlement for client websites.",
  bio: "Senior backend engineer with 7+ years in Python and PHP. At Ava Communication Industries I led a three-person team building a network-management platform for national fixed-line voice networks, handling over 1M call records a day. As a freelancer I build and run client systems end to end, from an English-teaching platform to a coach's member site with online payments and reconciliation.",
  stack: "Python · FastAPI · PHP · Laravel · PostgreSQL · Redis · Docker",
  email: "m.khatirkoohi@gmail.com",
  github: "https://github.com/khatirkoohi",
  linkedin: "https://linkedin.com/in/khatirkoohi",
  site: "https://khatirkoohi.com",
  workPlaceholder:
    "First public project: an open test set that checks when a support bot should answer, refuse, hand over to a person or ask to clarify, and how often it gets that right every time. Code and results in January.",
  writingPlaceholder: "The first post comes in January: what the test set found.",
};

// Path of the CV PDF in public/.
export const cvPdf = `/${facts.name.replaceAll(" ", "-")}-CV.pdf`;
