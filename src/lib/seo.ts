import type { Course, Material, PortfolioItem, StudioSlot } from "@/db/schema";
import { STUDIO_WHATSAPP } from "@/lib/whatsapp";

export interface StudioFaqItem {
  question: string;
  answer: string;
}

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export const STUDIO_FAQS: StudioFaqItem[] = [
  {
    question: "Where is Sarah Ann Aari Designer located and do you offer online classes?",
    answer:
      "Sarah Ann Aari Designer & Tailoring Institute is located in Kodungaiyur, Chennai, Tamil Nadu. Students can attend hands-on studio batches in Chennai or join live online interactive batches from anywhere in India with morning, afternoon, evening, and weekend slots.",
  },
  {
    question: "How long are the Aari embroidery courses and what stitches are covered?",
    answer:
      "Structured certification tracks run across 4 to 8 weeks, covering 40+ traditional and bridal stitches including chain tensioning, buttonhole load fillings, silk thread shading, bridal maggam embroidery, zardosi wire work, cutwork, and blouse drafting.",
  },
  {
    question: "Can I book a free trial Aari class before enrolling in a full batch?",
    answer:
      "Yes. Prospective learners can book a zero-commitment Free Demo Session directly on our website or via WhatsApp at +91 73051 05037 to experience frame ergonomics and starter stitch instruction before choosing a batch.",
  },
  {
    question: "Do you ship Aari embroidery starter kits and bridal materials across India?",
    answer:
      "Yes. Our material store dispatches pinewood frames, Aari needles, silk threads, kasu, beads, and zardosi kits Pan-India via courier, with free courier shipping on orders above Rs. 1,999.",
  },
  {
    question: "How do admitted students access attendance, syllabus modules, and stitch feedback?",
    answer:
      "Once studio administration adds a student's registered Google email ID to an assigned batch, the student signs in to the Student Portal to track daily attendance percentage, view fee balance, upload practice frame photos for review by Dyana Benjamin, and track material orders.",
  },
];

export function buildStudioJsonLdGraph(params: {
  courses: Array<Course & { modules?: Array<{ title: string }> }>;
  materials: Material[];
  portfolio: PortfolioItem[];
  slots: StudioSlot[];
}) {
  const baseUrl = getSiteUrl();

  const orgId = `${baseUrl}/#organization`;
  const websiteId = `${baseUrl}/#website`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["EducationalOrganization", "LocalBusiness"],
        "@id": orgId,
        name: "Sarah Ann Aari Designer & Tailoring Institute",
        alternateName: "Sarah Ann Aari",
        url: baseUrl,
        logo: `${baseUrl}/images/logo.svg`,
        image: `${baseUrl}/images/hero-bridal-aari.jpg`,
        description:
          "Bridal Aari maggam & zardosi studio, structured Aari embroidery academy, and Pan-India courier material store led by Dyana Benjamin in Kodungaiyur, Chennai.",
        founder: {
          "@type": "Person",
          name: "Dyana Benjamin",
          jobTitle: "Founder & Lead Aari Instructor",
        },
        address: {
          "@type": "PostalAddress",
          addressLocality: "Kodungaiyur, Chennai",
          addressRegion: "Tamil Nadu",
          addressCountry: "IN",
        },
        areaServed: [
          { "@type": "City", name: "Chennai" },
          { "@type": "AdministrativeArea", name: "Tamil Nadu" },
          { "@type": "Country", name: "India" },
        ],
        telephone: `+${STUDIO_WHATSAPP.classes}`,
        contactPoint: [
          {
            "@type": "ContactPoint",
            contactType: "Admissions & Class Enquiries",
            telephone: `+${STUDIO_WHATSAPP.classes}`,
            availableLanguage: ["English", "Tamil"],
          },
          {
            "@type": "ContactPoint",
            contactType: "Material Kit Orders & Dispatch",
            telephone: `+${STUDIO_WHATSAPP.materials}`,
            availableLanguage: ["English", "Tamil"],
          },
        ],
        sameAs: [
          "https://www.instagram.com/sarah_ann_aari_designer/",
          "https://www.youtube.com/@sarah_ann_aari_designer",
        ],
        openingHoursSpecification: params.slots
          .filter((s) => s.isActive)
          .map((s) => ({
            "@type": "OpeningHoursSpecification",
            dayOfWeek:
              s.dayGroup === "weekend"
                ? ["Saturday", "Sunday"]
                : s.dayGroup === "daily"
                ? ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
                : ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
            description: `${s.label} Batch (${s.timeRange})`,
          })),
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: baseUrl,
        name: "Sarah Ann Aari Designer",
        publisher: { "@id": orgId },
        inLanguage: "en-IN",
      },
      ...params.courses
        .filter((c) => c.isActive)
        .map((c) => ({
          "@type": "Course",
          "@id": `${baseUrl}/#course-${c.id}`,
          name: c.title,
          description: c.summary,
          provider: { "@id": orgId },
          educationalLevel: c.level,
          courseMode: c.mode,
          timeRequired: `P${c.durationWeeks}W`,
          offers: {
            "@type": "Offer",
            price: String(c.feeInr),
            priceCurrency: "INR",
            availability: "https://schema.org/InStock",
            url: `${baseUrl}/#classes`,
          },
        })),
      ...params.materials.slice(0, 12).map((m) => ({
        "@type": "Product",
        "@id": `${baseUrl}/#product-${m.id}`,
        name: m.name,
        description: m.description,
        category: m.category,
        image: m.imageUrl.startsWith("/") ? `${baseUrl}${m.imageUrl}` : m.imageUrl,
        brand: { "@type": "Brand", name: "Sarah Ann Aari Designer" },
        offers: {
          "@type": "Offer",
          price: String(m.priceInr),
          priceCurrency: "INR",
          availability:
            m.stockQty > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          url: `${baseUrl}/#materials`,
        },
      })),
      ...(params.portfolio.length > 0
        ? [
            {
              "@type": "ImageGallery",
              "@id": `${baseUrl}/#portfolio`,
              name: "Sarah Ann Aari Bridal Maggam & Zardosi Portfolio",
              about: "Custom bridal Aari blouses and student stitch showcase frames",
              publisher: { "@id": orgId },
              numberOfItems: params.portfolio.length,
            },
          ]
        : []),
      {
        "@type": "FAQPage",
        "@id": `${baseUrl}/#faq`,
        mainEntity: STUDIO_FAQS.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answer,
          },
        })),
      },
    ],
  };
}
