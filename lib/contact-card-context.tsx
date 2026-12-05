"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type ContactCardSide = "front" | "back";

interface ContactCardContextValue {
  cardSide: ContactCardSide;
  setCardSide: (side: ContactCardSide) => void;
  flipCard: () => void;
}

const ContactCardContext = createContext<ContactCardContextValue | null>(null);

export function ContactCardProvider({ children }: { children: ReactNode }) {
  const [cardSide, setCardSide] = useState<ContactCardSide>("front");

  const flipCard = useCallback(() => {
    setCardSide((prev) => (prev === "front" ? "back" : "front"));
  }, []);

  const value = useMemo<ContactCardContextValue>(
    () => ({
      cardSide,
      setCardSide,
      flipCard,
    }),
    [cardSide, flipCard]
  );

  return (
    <ContactCardContext.Provider value={value}>
      {children}
    </ContactCardContext.Provider>
  );
}

export function useContactCard(): ContactCardContextValue {
  const ctx = useContext(ContactCardContext);
  if (!ctx) {
    throw new Error("useContactCard must be used inside ContactCardProvider");
  }
  return ctx;
}
