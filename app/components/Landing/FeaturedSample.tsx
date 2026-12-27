"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { SAMPLES, type Sample } from "./demo";

const FeaturedSampleContext = createContext<[Sample, (sample: Sample) => void]>([SAMPLES[0], () => {}]);

/** Shares which sample the landing page shows, between the hero and the examples. */
export function FeaturedSampleProvider({ children }: { children: ReactNode }) {
  const state = useState(SAMPLES[0]);
  return <FeaturedSampleContext value={state}>{children}</FeaturedSampleContext>;
}

export const useFeaturedSample = () => useContext(FeaturedSampleContext);
