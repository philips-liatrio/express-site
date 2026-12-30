// Fixed site name and navigation. Editable contact details live in
// src/data/settings.json so they can be changed from /admin.
import settings from "./data/settings.json";

const phoneDigits = settings.phone.replace(/\D/g, "");

const nav = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/teams", label: "Teams" },
  { href: "/schedule", label: "Schedule" },
  { href: "/tryouts", label: "Tryouts" },
  { href: "/alumni", label: "Alumni" },
  { href: "/contact", label: "Contact" },
] as const;

export const site = {
  name: "Knoxville Express",
  tagline: "Youth travel baseball in Knoxville",
  description: "Knoxville Express is a youth travel baseball organization in Knoxville, Tennessee.",
  region: "Knoxville, Tennessee",
  email: settings.email,
  phone: settings.phone,
  phoneHref: phoneDigits ? `tel:+1${phoneDigits}` : "",
  tryoutForm: settings.tryoutForm,
  formspreeId: settings.formspreeId,
  social: settings.social,
  nav,
} as const;
