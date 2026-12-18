import type { ProjectType } from "./schemas";

/**
 * Sample client requests for demonstration. These are example INPUTS only.
 * Running them still calls the real AI; results are not pre-written.
 */
export interface SampleRequest {
  id: string;
  label: string;
  projectName: string;
  projectType: ProjectType;
  text: string;
  expected: { confirmed: string[]; unclear: string[]; missing: string[] };
}

export const SAMPLES: SampleRequest[] = [
  {
    id: "business-website",
    label: "Business website",
    projectName: "Business Website",
    projectType: "website",
    text: "I need a modern website for my business. Make it look professional and launch it soon.",
    expected: {
      confirmed: ["Business website"],
      unclear: ["Modern", "Professional", "Soon"],
      missing: ["Number of pages", "Features", "Content provider"],
    },
  },
  {
    id: "ecommerce",
    label: "E-commerce store",
    projectName: "Online Store",
    projectType: "ecommerce",
    text: "I need an online store with product pages and payment integration. It should be ready ASAP.",
    expected: {
      confirmed: ["Online store", "Product pages", "Payment integration"],
      unclear: ["ASAP"],
      missing: ["Payment provider", "Product count", "Content and assets", "Exact deadline"],
    },
  },
  {
    id: "logo",
    label: "Logo design",
    projectName: "Brand Logo",
    projectType: "logo_branding",
    text: "I need a premium, clean logo for my new brand. Give me a few options quickly.",
    expected: {
      confirmed: ["Logo design", "Multiple options"],
      unclear: ["Premium", "Clean", "Quickly"],
      missing: ["Brand name", "Industry", "Preferred formats", "Deadline"],
    },
  },
];

export const PROJECT_TYPE_LABEL: Record<ProjectType, string> = {
  website: "Website",
  ecommerce: "E-commerce",
  mobile_app: "Mobile app",
  logo_branding: "Logo & branding",
  other: "Other",
};
