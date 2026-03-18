export type PersonaRole = "SE" | "BDM" | "SM";

export interface Persona {
  name: string;        // "Felicity"
  fullName: string;    // "Felicity Chen"
  role: PersonaRole;
  roleLabel: string;   // "Sales Executive"
  territory: string;   // "Gold Coast North"
  initials: string;    // "FC"
  avatarColor: string; // Tailwind bg-* class
  quotaAnnual: number;
  leadsCount: number;  // rows shown in Active Pipeline table
}

export const PERSONAS: Record<PersonaRole, Persona> = {
  SE: {
    name: "Felicity",
    fullName: "Felicity Chen",
    role: "SE",
    roleLabel: "Sales Executive",
    territory: "Gold Coast North",
    initials: "FC",
    avatarColor: "bg-indigo-600",
    quotaAnnual: 1_200_000,
    leadsCount: 10,
  },
  BDM: {
    name: "Rodney",
    fullName: "Rodney Walsh",
    role: "BDM",
    roleLabel: "BDM General",
    territory: "Queensland",
    initials: "RW",
    avatarColor: "bg-emerald-600",
    quotaAnnual: 800_000,
    leadsCount: 10,
  },
  SM: {
    name: "Marcus",
    fullName: "Marcus Webb",
    role: "SM",
    roleLabel: "Sales Manager",
    territory: "National",
    initials: "MW",
    avatarColor: "bg-orange-600",
    quotaAnnual: 0,
    leadsCount: 0,
  },
};
