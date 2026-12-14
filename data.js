// =====================================================================
//  NOIR Lab — site content
//  Edit this file to update People, Publications, Activities and Funding.
//  Everything below marked "TBA" / "Placeholder" is a stand-in: replace it.
// =====================================================================

window.NOIR = {
  people: [
    // { name, role, group: "pi" | "faculty" | "postdoc" | "student" | "staff" | "alumni",
    //   bio, photo (optional URL), links: { email, scholar, github, website } }
    { name: "Principal Investigator", role: "Director, NOIR Lab", group: "pi",
      bio: "Placeholder — add the PI's name, title and a short bio.", links: {} },
    { name: "Faculty Member", role: "Co-Investigator", group: "faculty",
      bio: "Placeholder — add collaborating faculty.", links: {} },
    { name: "Postdoctoral Fellow", role: "Postdoctoral Research Scientist", group: "postdoc",
      bio: "Placeholder — add postdocs.", links: {} },
    { name: "Graduate Student", role: "PhD Student", group: "student",
      bio: "Placeholder — add students.", links: {} },
    { name: "Research Staff", role: "Research Coordinator", group: "staff",
      bio: "Placeholder — add staff.", links: {} },
  ],

  publications: [
    // { year, title, authors, venue, links: { pdf, doi, code } }
    { year: 2026, title: "Placeholder publication title — replace with your paper",
      authors: "Author A, Author B, Author C", venue: "Journal / Conference", links: {} },
    { year: 2025, title: "Placeholder publication title — replace with your paper",
      authors: "Author A, Author B", venue: "Journal / Conference", links: {} },
  ],

  activities: [
    // { date: "YYYY-MM-DD", title, type: "Talk" | "Award" | "Conference" | "News" | "Event", text }
    { date: "2026-12-14", type: "News", title: "The NOIR Lab website goes live",
      text: "Welcome to the new home of the Neuro-Oncology Imaging Research & AI group." },
    { date: "2026-11-01", type: "Conference", title: "Placeholder — conference presentation",
      text: "Replace with talks, posters, awards, and lab events." },
  ],

  funding: [
    // { sponsor, title, id, role, period }
    { sponsor: "Funding Agency (Placeholder)", title: "Grant title — replace",
      id: "Award #", role: "PI", period: "20XX – 20XX" },
  ],
};
