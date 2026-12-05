"use client";
import { NewsroomScreen } from "@/components/screens/news-room";

/* ============================================================
   NEWS — every mode now shares one room. Students arrive from
   their bottom nav, teachers and directors from the claymorphic
   News button in the ☰ console drawer — the luxury newsroom
   (3D chronological carousel, photo & illustrated cards, the
   Blackboard full view) lives in news-room.tsx.
   ============================================================ */
export function NewsScreen() {
  return <NewsroomScreen />;
}
