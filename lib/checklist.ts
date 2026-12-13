import type { ChecklistKey, Dimension, Priority, ProjectType } from "./schemas";

/**
 * SCOPE CHECKLIST
 * ---------------
 * The decisions every project brief needs before work can be estimated.
 * After the AI runs, code checks that every checklist item is covered by at
 * least one finding. Anything not covered is added as a MISSING finding, so a
 * vague request can never receive a high clarity score by omission.
 */
export interface ChecklistItem {
  key: ChecklistKey;
  dimension: Dimension;
  label: string;
  priority: Priority;
  missingTitle: (t: ProjectType) => string;
  question: (t: ProjectType) => string;
}

const noun = (t: ProjectType) =>
  ({ website: "website", ecommerce: "online store", mobile_app: "app", logo_branding: "logo", other: "project" })[t];

const quantity = (t: ProjectType) =>
  ({
    website: "Number of pages",
    ecommerce: "Number of products and pages",
    mobile_app: "Number of screens",
    logo_branding: "Number of concepts and revisions",
    other: "Size of the work",
  })[t];

export const CHECKLIST: ChecklistItem[] = [
  {
    key: "deliverable",
    dimension: "functionality",
    label: "What is being delivered",
    priority: "high",
    missingTitle: (t) => `Type of ${noun(t)} to deliver`,
    question: (t) => `Could you describe exactly what you need delivered for this ${noun(t)}?`,
  },
  {
    key: "quantity",
    dimension: "functionality",
    label: "Size and quantity",
    priority: "high",
    missingTitle: (t) => quantity(t),
    question: (t) => (t === "logo_branding" ? "How many logo concepts and revision rounds do you expect?" : `Roughly how many ${t === "mobile_app" ? "screens" : "pages"} do you expect?`),
  },
  {
    key: "features",
    dimension: "functionality",
    label: "Features and specifications",
    priority: "high",
    missingTitle: (t) => (t === "logo_branding" ? "Logo versions needed" : "Required features"),
    question: (t) =>
      t === "logo_branding"
        ? "Which versions do you need, for example an icon-only, horizontal or single-colour version?"
        : `Which features must the ${noun(t)} have at launch?`,
  },
  {
    key: "visual_style",
    dimension: "design",
    label: "Visual direction",
    priority: "medium",
    missingTitle: () => "Visual style and references",
    question: () => "Could you share two or three examples of designs you like?",
  },
  {
    key: "brand_assets",
    dimension: "design",
    label: "Brand assets",
    priority: "medium",
    missingTitle: (t) => (t === "logo_branding" ? "Brand name and industry" : "Existing logo, colours and fonts"),
    question: (t) =>
      t === "logo_branding" ? "What is the brand name, and which industry is it in?" : "Do you already have a logo, brand colours or fonts we should use?",
  },
  {
    key: "deadline",
    dimension: "timeline",
    label: "Deadline",
    priority: "high",
    missingTitle: () => "Exact deadline",
    question: () => "What date do you need this completed by?",
  },
  {
    key: "revisions",
    dimension: "timeline",
    label: "Review and revision rounds",
    priority: "low",
    missingTitle: () => "Number of revision rounds",
    question: () => "How many rounds of feedback and revisions would you like to include?",
  },
  {
    key: "content_provider",
    dimension: "content",
    label: "Who provides content",
    priority: "high",
    missingTitle: () => "Who provides text and images",
    question: () => "Will you provide the text and images, or should we create them?",
  },
  {
    key: "content_assets",
    dimension: "content",
    label: "Content and assets available",
    priority: "medium",
    missingTitle: (t) => (t === "ecommerce" ? "Product photos and descriptions" : "Content and assets available"),
    question: (t) =>
      t === "ecommerce" ? "Do you have product photos, descriptions and prices ready?" : "Which content and assets are already available, and which are still needed?",
  },
  {
    key: "approval",
    dimension: "responsibilities",
    label: "Decision-maker and sign-off",
    priority: "medium",
    missingTitle: () => "Who approves the work",
    question: () => "Who will review and approve the work on your side?",
  },
  {
    key: "handover",
    dimension: "responsibilities",
    label: "Handover and ownership",
    priority: "low",
    missingTitle: (t) => (t === "logo_branding" ? "Ownership and source files" : "Maintenance and ownership after launch"),
    question: (t) =>
      t === "logo_branding"
        ? "Do you need full ownership of the final files and the editable source files?"
        : `Who will maintain and update the ${noun(t)} after launch, and who owns the finished work?`,
  },
  {
    key: "platform",
    dimension: "technical",
    label: "Platform and integrations",
    priority: "medium",
    missingTitle: (t) =>
      ({
        website: "Platform and integrations",
        ecommerce: "Store platform and payment methods",
        mobile_app: "Target platforms (iOS, Android)",
        logo_branding: "Final file formats",
        other: "Tools and platforms",
      })[t],
    question: (t) =>
      ({
        website: "Do you have a preferred platform (for example WordPress or a custom build), and does the site need to connect to anything such as forms, booking or analytics?",
        ecommerce: "Do you have a preferred store platform, and which payment methods and services (shipping, inventory) need to be connected?",
        mobile_app: "Should the app work on iOS, Android or both, and which services must it connect to (login, payments, maps)?",
        logo_branding: "Which file formats do you need, for example SVG, PNG and PDF?",
        other: "Are there any tools, platforms or systems this work must use or connect to?",
      })[t],
  },
  {
    key: "hosting",
    dimension: "technical",
    label: "Hosting and accounts",
    priority: "low",
    missingTitle: (t) =>
      ({
        website: "Hosting and domain",
        ecommerce: "Hosting and domain",
        mobile_app: "App store accounts and hosting",
        logo_branding: "Where the logo will be used",
        other: "Where the work will run or be delivered",
      })[t],
    question: (t) =>
      ({
        website: "Do you already have hosting and a domain, or should we set them up?",
        ecommerce: "Do you already have hosting and a domain, or should we set them up?",
        mobile_app: "Who will own the App Store and Play Store accounts, and where should the app's data be hosted?",
        logo_branding: "Where will the logo be used: website, print, signage, social media?",
        other: "Where will the finished work run or be delivered?",
      })[t],
  },
];

export const CHECKLIST_BY_KEY = Object.fromEntries(CHECKLIST.map((c) => [c.key, c])) as Record<ChecklistKey, ChecklistItem>;

export const DIMENSION_META: Record<Dimension, { label: string; description: string }> = {
  functionality: { label: "Functionality", description: "What is being built, how much of it, and which features it needs." },
  design: { label: "Design", description: "Visual direction, references and existing brand assets." },
  timeline: { label: "Timeline", description: "Deadline and the review and revision process." },
  content: { label: "Content", description: "Who supplies text, images and other assets." },
  responsibilities: { label: "Responsibilities", description: "Who approves the work and who owns and maintains it after delivery." },
  technical: { label: "Technical", description: "Platform, integrations, hosting and technical constraints." },
};
