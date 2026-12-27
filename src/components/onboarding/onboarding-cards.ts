/* ============================================================
   ONBOARDING CARDS — central configuration.

   The whole onboarding experience is driven by this single
   array: add a 5th, 6th… card here and the 3D deck, pagination
   dots, captions and lightbox all adapt automatically.
   ============================================================ */

export interface OnboardingCard {
  id: string;
  /** public asset URI of the 9:16 artwork */
  image: string;
  title: string;
  description: string;
  /** text alternative describing the artwork (a11y) */
  alt: string;
}

/** sessionStorage flag — onboarding is completed once per app session. */
export const ONBOARDING_SESSION_KEY = "comboni-onboarding-completed";

export const ONBOARDING_CARDS: OnboardingCard[] = [
  {
    id: "card_1",
    image: "/onboarding/card-1.webp",
    title: "Empowering Communities",
    description:
      "Connect, learn, and grow together within the unified digital ecosystem of Comboni OS.",
    alt: "Infographic retelling the origin of Comboni OS — from the AIGEN Hackathon challenge to building the app in one week",
  },
  {
    id: "card_2",
    image: "/onboarding/card-2.webp",
    title: "Seamless Collaboration",
    description:
      "Collaborate in real-time with peers, students, and mentors using cutting-edge tools.",
    alt: "Infographic listing thirteen problems discovered in the school environment, from delayed results to scattered information",
  },
  {
    id: "card_3",
    image: "/onboarding/card-3.webp",
    title: "Digital Learning & Innovation",
    description:
      "Access curated educational resources, workshops, and innovative digital workflows.",
    alt: "Infographic pairing the thirteen Comboni OS features with the school problems they solve",
  },
  {
    id: "card_4",
    image: "/onboarding/card-4.webp",
    title: "Global Reach, Local Impact",
    description:
      "Bridging technology and community development across all operational environments.",
    alt: "Infographic showing the Comboni OS vision and development status, over eighty-five percent complete",
  },
];
