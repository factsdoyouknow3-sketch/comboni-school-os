"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Activity, ArrowRight, CalendarDays, FileSearch, Images,
  Newspaper, Plus, ShieldCheck,
} from "lucide-react";
import { api, useNav, type Module } from "@/lib/store";
import { useSchoolYear } from "@/lib/use-school-year";
import { SafeImg } from "@/components/school/atoms";
import type { SessionUser } from "@/lib/auth";
import "./director-glass-home.css";

/* ============================================================
   DIRECTOR CLAY-DECK v3 — pixel-faithful replication of the
   uploaded reference mockups (light + dark).
   The blob silhouettes below are EXTRACTED from the reference
   images themselves (contour trace → Chaikin smoothing), so
   every card carries the exact organic shape of the mockup.
   Pure 2D web primitives only: inline SVG paths, SVG <defs>
   gradients, CSS gradients, box-shadow, CSS Grid. Real data
   (live news headline, real gallery photographs, current date
   + semester). Every card navigates where it always did.
   ============================================================ */

type NewsData = {
  articles: { id: string; title: string; category: string; publishedAt: string }[];
};

type GalleryData = {
  albums: { id: string; title: string; coverPhoto: string; photos: string[]; featured: boolean; eventDate: string | null }[];
};

/* keyboard-activation for div-based cards (real <button> nesting
   would be invalid inside See All / arrow furniture) */
function cardActivate(e: React.KeyboardEvent<HTMLDivElement>, go: () => void) {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    go();
  }
}

/* ============================================================
   THE SILHOUETTE LIBRARY — traced from the reference mockups.
   vb = "0 0 400 H" where H keeps each card's true aspect.
   ============================================================ */
const SIL = {
  hero: {
    vb: "0 0 400 120",
    path: "M395.1,18.1 L393.9,15.4 L392.7,13.1 L391.4,10.9 L389.9,9.1 L388.3,7.5 L386.3,6.0 L383.7,4.5 L380.7,3.1 L375.3,1.8 L361.8,0.9 L340.1,0.5 L310.3,0.4 L276.3,0.8 L249.6,1.4 L230.4,2.2 L218.5,3.4 L211.8,5.0 L203.9,7.3 L194.8,10.4 L184.4,14.3 L173.6,18.6 L164.6,21.8 L157.4,24.1 L152.0,25.5 L148.1,26.1 L144.1,26.4 L140.1,26.5 L136.1,26.5 L132.2,26.2 L128.5,25.8 L125.0,25.2 L121.8,24.6 L118.3,23.7 L113.2,22.0 L106.5,19.5 L98.3,16.4 L89.1,12.8 L81.3,9.8 L74.8,7.5 L69.6,5.8 L65.3,4.6 L60.9,3.5 L56.1,2.6 L51.2,1.9 L46.2,1.3 L41.7,0.9 L37.7,0.7 L34.1,0.7 L30.8,0.9 L27.5,1.4 L23.9,2.3 L20.3,3.4 L16.7,4.8 L13.6,6.2 L11.1,7.7 L9.1,9.3 L7.5,11.0 L6.1,12.7 L4.8,14.6 L3.7,16.6 L2.8,18.8 L2.0,21.0 L1.3,23.2 L0.8,25.5 L0.5,28.5 L0.2,33.6 L0.1,40.9 L0.0,50.5 L0.0,61.3 L0.1,70.3 L0.3,77.7 L0.7,83.3 L1.1,87.5 L1.6,91.3 L2.4,94.6 L3.2,97.5 L4.3,99.9 L5.6,102.3 L7.1,104.6 L8.9,106.8 L11.1,108.8 L13.9,110.7 L17.2,112.4 L21.2,113.9 L30.8,115.3 L60.7,116.4 L110.9,117.3 L181.5,118.1 L262.2,118.6 L321.9,118.7 L360.9,118.5 L379.0,117.8 L381.5,116.7 L383.8,115.5 L386.0,114.1 L388.1,112.5 L390.0,110.6 L391.9,108.1 L393.7,105.0 L395.4,101.4 L396.9,96.8 L398.0,90.2 L398.8,81.7 L399.2,71.2 L399.3,59.7 L399.2,49.8 L398.9,41.5 L398.4,34.9 L397.8,29.8 L397.0,25.2 L396.1,21.3 Z",
  },
  students: {
    vb: "0 0 400 217",
    path: "M3.9,66.2 L2.7,73.7 L1.7,81.4 L1.0,89.4 L0.6,97.7 L0.4,106.2 L0.5,114.9 L1.0,123.7 L1.8,132.8 L3.1,142.0 L5.6,150.9 L9.2,159.5 L13.9,167.9 L19.4,175.7 L24.3,182.1 L28.7,187.2 L32.4,190.8 L36.0,193.4 L40.6,196.1 L46.2,198.9 L52.9,201.9 L60.5,204.9 L69.2,207.6 L79.0,209.9 L89.7,211.9 L101.0,213.6 L111.4,214.9 L120.9,215.6 L129.5,216.0 L138.5,215.8 L151.9,215.0 L169.6,213.6 L191.6,211.5 L216.9,209.0 L242.0,207.0 L266.9,205.3 L291.6,203.9 L315.0,202.8 L334.0,201.1 L348.4,199.0 L358.4,196.3 L364.9,193.2 L370.6,189.8 L375.5,186.3 L379.7,182.6 L383.2,178.8 L386.3,174.9 L389.0,170.9 L391.3,166.8 L393.3,162.8 L394.9,158.8 L396.2,154.8 L397.3,150.9 L398.0,146.8 L398.4,141.3 L398.6,134.6 L398.5,126.6 L398.1,117.8 L397.2,109.4 L395.6,101.4 L393.5,93.9 L390.7,86.8 L386.9,79.7 L382.2,72.7 L376.5,65.7 L370.0,59.0 L362.8,53.0 L355.0,47.9 L346.5,43.4 L335.7,39.4 L317.8,34.3 L292.8,28.3 L260.5,21.4 L225.3,14.1 L199.4,8.5 L182.8,4.6 L175.5,2.3 L173.4,1.3 L163.7,0.6 L146.5,0.2 L121.7,0.0 L93.1,0.1 L72.1,0.4 L58.7,1.0 L52.7,1.8 L52.3,2.9 L50.8,4.2 L48.4,5.8 L45.0,7.7 L40.9,9.9 L36.7,12.5 L32.5,15.7 L28.2,19.4 L23.9,23.7 L20.0,28.4 L16.4,33.7 L13.0,39.4 L10.1,45.6 L7.6,52.2 L5.5,59.0 Z",
  },
  teachers: {
    vb: "0 0 400 212",
    path: "M3.9,76.7 L2.7,84.1 L1.7,92.4 L1.0,101.7 L0.6,111.9 L0.5,122.8 L1.0,133.3 L2.2,143.4 L4.0,153.1 L6.4,162.3 L9.4,170.6 L13.0,178.0 L17.2,184.5 L21.9,190.2 L27.5,195.3 L33.8,199.7 L40.8,203.5 L48.7,206.6 L57.3,208.8 L66.8,210.1 L77.2,210.5 L88.1,210.2 L98.9,209.6 L109.5,208.8 L120.0,207.7 L130.5,206.5 L140.8,205.7 L151.1,205.1 L161.3,204.9 L171.9,205.0 L184.0,205.4 L197.6,206.3 L212.7,207.5 L228.9,209.0 L244.8,210.0 L260.4,210.7 L275.6,211.0 L290.1,210.9 L302.5,210.7 L312.8,210.3 L321.0,209.6 L327.5,208.8 L333.8,207.6 L339.9,206.2 L345.7,204.4 L351.2,202.2 L356.7,199.4 L362.0,196.1 L367.2,192.2 L372.2,187.8 L376.8,183.1 L381.0,178.2 L384.9,173.1 L388.3,167.7 L391.2,162.1 L393.6,156.3 L395.5,150.3 L397.0,144.1 L397.9,137.6 L398.5,130.8 L398.5,123.6 L398.2,116.6 L397.6,111.1 L396.8,107.0 L395.7,104.3 L394.5,102.6 L393.4,100.2 L392.4,97.1 L391.5,93.3 L390.6,88.9 L389.2,84.0 L387.1,78.7 L384.5,72.9 L381.3,66.9 L377.8,61.7 L373.9,57.2 L369.6,53.3 L364.9,50.1 L359.9,47.1 L354.4,44.3 L348.6,41.9 L341.6,39.6 L330.9,37.7 L316.4,36.2 L298.3,34.9 L277.2,33.6 L255.2,30.9 L232.2,26.8 L208.2,21.5 L184.7,15.4 L166.0,10.8 L152.1,7.6 L142.9,5.8 L137.6,5.0 L133.7,4.2 L131.1,3.3 L129.8,2.3 L128.9,1.3 L125.1,0.6 L118.6,0.2 L109.2,0.0 L98.5,0.1 L90.5,0.4 L85.4,1.0 L83.0,1.8 L82.5,2.8 L80.7,3.8 L77.7,4.8 L73.5,5.9 L68.3,7.0 L62.7,8.9 L56.6,11.3 L50.1,14.4 L43.4,18.0 L37.3,21.9 L31.8,26.1 L27.0,30.4 L22.8,35.1 L19.0,40.1 L15.5,45.4 L12.4,51.0 L9.7,57.0 L7.4,63.2 L5.4,69.8 Z",
  },
  add: {
    vb: "0 0 400 251",
    path: "M10.8,103.4 L8.0,112.0 L5.7,122.4 L3.8,134.5 L2.4,148.3 L1.5,162.8 L1.1,175.2 L1.2,185.4 L1.9,193.4 L3.2,200.2 L5.4,207.8 L8.5,216.5 L12.5,226.2 L22.1,235.9 L51.7,243.1 L101.4,247.6 L171.0,249.6 L250.6,248.9 L310.2,245.7 L349.8,239.8 L369.4,231.4 L374.1,221.6 L378.8,214.3 L383.4,209.6 L388.1,207.3 L392.5,205.2 L395.7,195.7 L397.7,179.0 L398.6,155.1 L398.3,127.5 L397.0,107.3 L394.5,94.4 L391.0,88.9 L386.9,88.6 L383.6,86.9 L381.2,83.9 L379.5,79.5 L378.2,74.0 L376.1,67.7 L373.2,60.7 L369.5,53.0 L365.0,44.9 L359.5,37.4 L352.9,30.6 L345.4,24.4 L337.3,18.9 L329.3,14.5 L321.7,11.2 L314.3,9.0 L306.2,7.5 L294.1,6.1 L278.0,4.7 L258.1,3.2 L235.4,1.9 L213.7,1.3 L192.9,1.3 L173.2,1.9 L154.8,3.1 L138.8,4.7 L125.3,6.8 L114.2,9.3 L104.9,12.3 L96.1,15.6 L87.5,19.3 L79.4,23.3 L71.6,27.7 L64.0,32.7 L56.7,38.2 L49.7,44.3 L43.1,50.8 L36.9,57.6 L31.3,64.7 L26.3,72.0 L21.7,79.6 L17.6,87.3 L14.0,95.2 Z",
  },
  results: {
    vb: "0 0 400 239",
    path: "M0.0,134.6 L0.2,163.0 L1.0,183.3 L2.5,195.7 L4.7,200.0 L7.3,198.5 L9.9,197.3 L12.4,196.6 L14.8,196.3 L17.2,196.9 L20.3,200.2 L23.9,206.0 L28.2,214.4 L37.5,224.1 L65.6,231.2 L112.5,235.7 L178.1,237.7 L253.0,237.1 L309.0,234.0 L346.1,228.6 L364.3,220.7 L368.2,211.6 L371.8,205.0 L375.1,200.8 L378.0,198.9 L380.6,199.2 L382.8,200.2 L384.8,202.1 L386.3,204.8 L387.7,208.0 L389.4,210.7 L391.3,212.9 L393.4,214.6 L395.6,213.7 L397.2,203.8 L398.2,184.8 L398.7,156.9 L398.4,124.5 L397.2,101.7 L394.9,88.4 L391.7,84.6 L387.8,87.7 L384.4,90.0 L381.5,91.5 L379.2,92.1 L377.2,91.9 L375.7,90.6 L374.4,88.4 L373.5,85.1 L372.6,80.7 L370.5,74.7 L367.4,67.2 L363.2,58.0 L358.3,48.1 L353.8,39.8 L349.5,33.2 L345.6,28.3 L341.9,24.7 L338.4,21.7 L334.9,19.2 L331.5,17.1 L327.9,15.4 L323.0,13.8 L316.8,12.1 L309.4,10.4 L299.8,8.8 L285.0,7.1 L265.0,5.4 L239.9,3.8 L211.4,2.2 L184.9,1.3 L160.4,0.9 L137.9,1.2 L117.8,1.9 L101.4,3.1 L88.7,4.7 L79.6,6.8 L73.3,9.2 L67.4,12.2 L61.8,15.6 L56.6,19.6 L51.5,24.6 L46.1,32.3 L40.3,42.6 L34.2,55.7 L28.2,69.7 L23.1,80.1 L19.0,86.6 L15.9,89.5 L13.6,89.3 L11.1,88.7 L8.6,87.6 L6.0,86.0 L3.5,86.0 L1.7,94.1 L0.5,110.3 Z",
  },
  activity: {
    vb: "0 0 400 267",
    path: "M0.0,156.8 L0.2,184.5 L1.2,204.9 L3.1,218.0 L5.7,223.9 L9.0,224.8 L12.3,228.3 L15.6,234.2 L18.9,242.6 L27.5,252.1 L57.2,259.2 L108.1,263.6 L180.2,265.5 L262.9,264.9 L324.5,262.0 L365.0,256.7 L384.5,248.9 L388.0,238.8 L391.0,225.7 L393.4,209.9 L395.3,191.2 L396.5,170.5 L397.1,149.9 L396.9,129.5 L396.0,109.3 L394.3,89.9 L391.6,72.8 L387.8,58.0 L383.1,45.7 L377.7,35.5 L372.3,27.1 L367.0,20.4 L361.9,15.5 L356.5,12.0 L350.4,9.2 L343.5,7.0 L335.7,5.4 L327.1,4.5 L317.9,4.7 L308.1,5.9 L297.6,8.0 L286.8,10.8 L276.7,12.9 L267.2,14.4 L258.3,15.2 L249.6,15.4 L239.9,14.9 L229.0,13.6 L217.1,11.6 L204.9,9.1 L195.3,6.9 L188.3,4.9 L183.9,3.3 L180.6,1.9 L174.5,0.9 L165.6,0.3 L153.8,0.0 L140.5,0.1 L129.2,0.4 L120.1,1.0 L113.0,1.9 L107.3,3.2 L100.7,5.3 L93.2,8.3 L84.8,12.0 L75.7,16.8 L66.8,22.8 L58.1,30.3 L49.5,39.1 L41.5,48.9 L34.8,58.4 L29.5,67.6 L25.5,76.6 L22.7,85.0 L20.0,91.8 L17.5,97.0 L15.1,100.8 L12.9,103.1 L10.6,104.8 L8.2,105.7 L5.7,105.9 L3.4,107.4 L1.6,116.4 L0.5,132.8 Z",
  },
  news: {
    vb: "0 0 400 284",
    path: "M382.1,17.7 L376.9,13.2 L371.2,9.4 L365.2,6.3 L358.8,4.0 L352.1,2.3 L345.3,1.1 L338.5,0.3 L331.6,0.0 L323.8,0.1 L312.5,0.8 L297.7,2.1 L279.4,3.9 L258.8,6.0 L239.7,7.5 L222.3,8.5 L206.4,8.9 L191.4,8.8 L175.6,8.3 L159.0,7.5 L141.6,6.2 L124.1,4.7 L108.8,3.7 L95.9,3.0 L85.3,2.7 L76.5,2.8 L68.2,3.3 L60.6,4.4 L53.5,5.8 L47.0,7.6 L41.6,9.3 L37.1,11.0 L33.7,12.6 L30.9,14.3 L27.8,16.9 L24.2,20.4 L20.3,24.7 L16.1,29.8 L12.4,35.5 L9.2,41.9 L6.4,49.0 L4.1,58.2 L2.3,74.0 L1.1,96.3 L0.5,125.1 L0.3,157.2 L0.3,182.8 L0.5,201.9 L0.8,214.6 L1.3,222.2 L2.1,229.1 L3.2,235.1 L4.5,240.4 L6.3,245.1 L8.6,249.7 L11.7,254.3 L15.5,258.8 L19.9,263.1 L25.3,266.9 L31.5,270.3 L38.7,273.1 L46.5,275.4 L54.4,277.1 L62.3,278.2 L70.3,278.6 L78.1,278.6 L84.8,278.2 L90.4,277.6 L95.0,276.7 L98.7,275.6 L101.6,274.5 L103.9,273.3 L105.5,272.2 L106.7,271.3 L108.0,270.9 L109.5,271.2 L111.2,272.1 L114.0,273.3 L121.2,274.3 L132.6,275.0 L148.4,275.5 L167.3,275.8 L185.8,276.5 L204.0,277.6 L221.9,279.1 L239.3,280.8 L255.4,282.0 L270.4,282.8 L284.3,283.1 L296.8,283.1 L308.0,282.8 L317.7,282.3 L325.9,281.5 L333.0,280.6 L339.8,279.2 L346.5,277.4 L352.9,275.2 L359.1,272.6 L365.1,269.1 L370.8,264.7 L376.3,259.6 L381.5,253.8 L385.7,248.4 L389.1,243.4 L391.5,238.7 L393.2,233.2 L394.8,223.6 L396.0,210.0 L397.1,192.3 L397.9,171.3 L398.5,149.3 L398.9,126.4 L399.1,102.6 L399.0,79.2 L398.4,60.7 L397.2,46.9 L395.6,38.0 L393.4,32.6 L390.4,27.5 L386.6,22.5 Z",
  },
  gallery: {
    vb: "0 0 400 465",
    path: "M0.0,76.6 L1.7,114.7 L10.4,142.4 L26.1,159.7 L48.7,166.5 L75.0,165.7 L95.6,165.6 L110.4,166.3 L119.4,167.8 L123.9,169.9 L128.0,172.7 L131.7,176.2 L135.0,180.3 L137.8,184.9 L139.7,189.0 L140.9,192.7 L141.1,196.0 L140.6,198.8 L139.0,200.8 L136.4,202.1 L132.9,202.7 L128.7,202.8 L125.4,203.3 L122.7,204.2 L120.9,205.6 L119.7,207.4 L119.1,209.6 L119.1,212.4 L119.6,215.7 L120.5,220.4 L120.9,229.6 L120.7,243.1 L120.1,261.0 L119.0,281.0 L117.1,296.4 L114.7,307.2 L111.5,313.3 L108.1,316.1 L105.7,319.2 L104.3,322.8 L103.9,326.8 L104.0,330.9 L103.2,334.3 L101.5,336.9 L98.8,338.8 L94.3,340.1 L84.9,341.1 L70.6,341.9 L51.4,342.4 L30.0,344.2 L14.3,352.1 L4.3,366.0 L0.0,386.0 L0.8,409.0 L5.0,426.1 L12.4,437.2 L23.2,442.3 L37.5,443.2 L55.9,445.1 L78.4,448.0 L105.1,451.9 L134.1,456.3 L159.6,459.6 L181.8,461.8 L200.6,462.9 L216.6,463.1 L231.9,462.8 L246.5,462.1 L260.3,460.8 L273.3,459.2 L285.3,458.1 L296.3,457.4 L306.3,457.1 L315.3,457.2 L323.0,457.7 L329.4,458.6 L334.7,459.9 L338.8,461.5 L342.4,462.5 L345.4,463.1 L347.8,463.1 L349.8,462.7 L351.6,461.9 L353.2,460.9 L354.6,459.5 L355.9,457.5 L356.8,454.3 L357.4,449.8 L357.6,444.1 L357.8,437.9 L358.9,433.0 L360.7,429.5 L363.4,427.5 L366.6,426.4 L369.5,425.0 L372.1,423.3 L374.3,421.2 L376.2,418.9 L377.6,416.6 L378.4,414.2 L378.8,411.9 L379.0,409.6 L379.8,407.4 L381.3,405.3 L383.4,403.2 L386.0,400.5 L388.0,394.8 L389.5,386.1 L390.6,374.4 L391.3,361.3 L392.3,351.6 L393.5,345.1 L395.0,342.0 L396.5,341.1 L397.6,339.3 L398.4,336.6 L398.7,332.9 L398.6,328.9 L398.1,325.7 L397.1,323.4 L395.8,322.1 L394.2,321.2 L393.1,319.5 L392.4,317.0 L392.1,313.6 L392.0,309.8 L391.7,306.7 L391.1,304.2 L390.3,302.4 L389.4,299.5 L389.1,290.2 L389.2,274.5 L389.8,252.5 L390.7,226.7 L391.2,205.1 L391.2,187.8 L390.9,174.7 L390.3,165.2 L390.2,157.6 L390.5,151.7 L391.1,147.7 L391.9,145.0 L391.5,142.3 L390.1,139.5 L387.6,136.5 L384.4,133.4 L381.8,129.5 L379.8,124.8 L378.4,119.4 L377.3,113.7 L375.9,109.0 L374.2,105.2 L372.1,102.5 L369.8,100.4 L367.6,97.7 L365.5,94.4 L363.4,90.5 L361.4,86.4 L359.6,82.9 L357.8,80.1 L356.0,77.9 L354.3,76.3 L352.5,75.1 L350.5,74.2 L348.3,73.6 L346.0,73.2 L343.8,72.2 L341.6,70.8 L339.6,68.8 L337.7,66.5 L336.3,64.0 L335.5,61.5 L335.1,59.0 L335.3,56.2 L336.5,53.2 L338.5,49.8 L341.5,46.0 L344.8,42.0 L347.1,38.0 L348.4,33.8 L348.5,29.6 L347.7,25.4 L346.6,21.9 L345.0,19.1 L343.0,17.0 L340.6,15.4 L338.0,14.3 L335.1,13.6 L332.0,13.2 L328.7,13.4 L325.8,13.9 L323.3,14.8 L321.0,16.1 L319.1,18.0 L317.2,20.7 L315.4,24.2 L313.7,28.6 L311.7,33.2 L308.2,36.6 L303.4,38.8 L297.2,39.7 L290.2,39.6 L284.4,39.0 L279.7,37.9 L276.2,36.3 L273.5,34.4 L271.0,33.2 L268.5,32.5 L266.1,32.4 L263.8,32.6 L261.3,32.4 L258.6,31.8 L255.7,30.8 L251.4,29.3 L241.6,27.0 L226.3,24.0 L205.5,20.3 L180.4,16.1 L153.8,12.7 L125.8,9.9 L96.4,7.7 L67.7,6.1 L46.1,4.6 L31.7,3.4 L24.3,2.2 L22.2,1.4 L19.2,1.1 L15.6,1.4 L11.2,2.3 L6.5,6.1 L3.1,19.7 L0.9,43.2 Z",
  },
  audit: {
    vb: "0 0 400 129",
    path: "M0.4,62.6 L0.9,70.1 L2.0,77.3 L3.8,84.1 L6.3,90.6 L9.3,96.7 L12.3,101.9 L15.2,106.2 L18.0,109.7 L21.2,112.4 L26.2,115.3 L33.0,118.2 L41.5,121.2 L55.1,123.9 L83.8,125.5 L127.6,126.0 L186.5,125.3 L252.7,123.9 L302.7,122.4 L336.7,121.0 L354.6,119.7 L360.2,118.4 L365.2,116.9 L369.4,115.3 L373.0,113.4 L376.0,111.3 L378.9,109.0 L381.6,106.4 L384.2,103.6 L386.7,100.3 L389.2,96.2 L391.6,91.2 L393.9,85.3 L396.0,78.8 L397.6,72.6 L398.6,66.6 L399.0,60.8 L398.8,55.3 L398.0,49.5 L396.6,43.5 L394.6,37.4 L391.9,31.2 L388.6,25.7 L384.6,20.8 L380.1,16.6 L375.0,13.0 L369.9,10.0 L364.7,7.8 L359.4,6.3 L349.8,5.3 L323.2,4.3 L279.6,3.3 L218.9,2.3 L149.5,1.5 L96.4,1.8 L59.7,3.0 L39.4,5.3 L31.6,8.4 L24.9,11.7 L19.4,15.3 L15.0,19.1 L11.6,23.3 L8.6,27.7 L6.1,32.4 L4.0,37.5 L2.3,42.9 L1.2,48.9 L0.6,55.5 Z",
  },
  yearend: {
    vb: "0 0 400 139",
    path: "M0.9,75.4 L1.5,82.4 L2.3,88.6 L3.4,93.9 L4.8,98.4 L6.4,102.3 L8.4,106.1 L10.9,110.0 L13.7,113.8 L16.8,117.6 L20.3,121.1 L24.1,124.2 L28.3,127.0 L32.9,129.5 L38.4,131.6 L44.8,133.3 L52.1,134.6 L62.5,135.6 L82.7,136.4 L112.6,137.0 L152.2,137.4 L197.7,137.6 L237.4,137.4 L271.4,137.0 L299.7,136.2 L322.3,135.2 L339.6,134.2 L351.5,133.3 L358.1,132.5 L360.9,131.4 L364.7,128.9 L369.5,125.1 L375.2,120.0 L381.4,113.7 L386.5,107.3 L390.7,100.7 L393.7,93.9 L395.9,86.8 L397.2,78.9 L397.8,70.4 L397.6,61.1 L396.8,51.8 L396.0,44.5 L395.1,39.0 L394.1,35.5 L392.8,33.4 L390.8,30.7 L387.8,27.7 L384.1,24.1 L379.5,20.5 L374.1,17.6 L367.8,15.4 L360.7,14.1 L352.6,13.5 L343.3,13.4 L332.7,13.9 L320.7,15.1 L307.9,16.5 L295.4,17.4 L283.1,17.8 L271.0,17.6 L258.6,17.0 L244.0,15.6 L227.2,13.7 L208.2,11.1 L188.9,8.1 L174.6,5.7 L165.5,3.7 L161.4,2.3 L159.6,1.4 L151.6,0.6 L137.4,0.2 L117.1,0.0 L93.6,0.1 L76.4,0.4 L65.3,1.0 L60.4,1.8 L59.7,2.9 L57.2,4.3 L53.1,6.1 L47.2,8.2 L40.1,10.6 L33.7,13.4 L27.9,16.6 L22.8,20.1 L18.3,24.0 L14.4,28.1 L11.1,32.2 L8.3,36.5 L6.1,40.8 L4.3,45.1 L2.8,49.4 L1.7,53.5 L1.0,57.9 L0.7,62.9 L0.6,68.8 Z",
  },
} as const;

type Slot = keyof typeof SIL;

/* inner wave layers, expressed in each card's own viewBox units */
function wave1(h: number) {
  return `M0,${(h * 0.66).toFixed(0)} C66,${(h * 0.56).toFixed(0)} 150,${(h * 0.74).toFixed(0)} 226,${(h * 0.62).toFixed(0)} C296,${(h * 0.52).toFixed(0)} 352,${(h * 0.62).toFixed(0)} 400,${(h * 0.54).toFixed(0)} L400,${h} L0,${h} Z`;
}
function wave2(h: number) {
  return `M0,${(h * 0.8).toFixed(0)} C70,${(h * 0.72).toFixed(0)} 160,${(h * 0.86).toFixed(0)} 240,${(h * 0.76).toFixed(0)} C312,${(h * 0.68).toFixed(0)} 366,${(h * 0.76).toFixed(0)} 400,${(h * 0.7).toFixed(0)} L400,${h} L0,${h} Z`;
}
function vh(slot: Slot): number {
  return Number(SIL[slot].vb.split(/\s+/)[3]);
}

/* ============================================================
   <ClayCardSvg /> — the blob painter.
   Renders the reference-traced silhouette with a theme-aware
   gradient base, layered liquid waves, the diagonal sheen and
   a soft inner-edge rim — everything clipped to the blob so
   paint never escapes the organic shape.
   ============================================================ */
function ClayCardSvg({ slot, extraWave }: { slot: Slot; extraWave?: string }) {
  const s = SIL[slot];
  const h = vh(slot);
  const id = (n: string) => `dg3-${n}-${slot}`;
  return (
    <svg className="dg-svg" viewBox={s.vb} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        {/* chromatic base — stops read CSS custom properties (theme aware) */}
        <linearGradient id={id("base")} x1="0.06" y1="0" x2="0.94" y2="1">
          <stop offset="0" style={{ stopColor: `var(--dg-${slot}-1)` }} />
          <stop offset="0.38" style={{ stopColor: `var(--dg-${slot}-2)` }} />
          <stop offset="1" style={{ stopColor: `var(--dg-${slot}-3)` }} />
        </linearGradient>
        {/* specular sheen — top-left diagonal highlight */}
        <linearGradient id={id("sheen")} x1="0" y1="0" x2="0.7" y2="0.72">
          <stop offset="0" stopColor="rgba(255,255,255,0.40)" />
          <stop offset="0.5" stopColor="rgba(255,255,255,0.08)" />
          <stop offset="0.78" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
        <clipPath id={id("clip")}>
          <path d={s.path} />
        </clipPath>
      </defs>
      {/* 1 — the silhouette itself */}
      <path d={s.path} fill={`url(#${id("base")})`} />
      <g clipPath={`url(#${id("clip")})`}>
        {/* 2 — layered liquid waves: light sweep + deep current + crest */}
        <path d={wave1(h)} fill="#FFFFFF" opacity="0.24" />
        <path d={wave2(h)} fill="#000000" opacity="0.08" />
        <path d={wave2(h)} transform={`translate(0,${(-h * 0.14).toFixed(0)})`} fill="#FFFFFF" opacity="0.12" />
        {extraWave ? <path d={extraWave} fill="#8AE8F2" opacity="0.30" /> : null}
        {/* specular sheen */}
        <rect x="0" y="0" width="400" height={h} fill={`url(#${id("sheen")})`} />
        {/* soft inner-edge rim */}
        <path d={s.path} fill="none" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="2.4" />
      </g>
    </svg>
  );
}

/* ============================================================
   bespoke glyphs — traced from the reference furniture
   ============================================================ */

/* the chunky golden crown (hero) — five finial balls, filled */
function CrownGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 32" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dg3-crown-g" x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0" stopColor="#FFE08A" />
          <stop offset="0.55" stopColor="#F5B52E" />
          <stop offset="1" stopColor="#E89B2C" />
        </linearGradient>
      </defs>
      {/* the golden diadem */}
      <path
        d="M4,25 L4,11 C4,9.4 5.6,8.6 6.9,9.5 L13.4,14.5 C14.3,15.2 15.6,15 16.2,14 L20.2,6.5 C21,5 23,5 23.8,6.5 L27.8,14 C28.4,15 29.7,15.2 30.6,14.5 L37.1,9.5 C38.4,8.6 40,9.4 40,11 L40,25 Z"
        fill="url(#dg3-crown-g)"
      />
      {/* the base band */}
      <rect x="4" y="25.5" width="36" height="4.6" rx="2.3" fill="#DE8E12" />
      {/* finial balls */}
      <g fill="#FFE08A">
        <circle cx="4.6" cy="8.2" r="2.4" />
        <circle cx="15.2" cy="4.2" r="2.4" />
        <circle cx="22" cy="3" r="2.7" />
        <circle cx="28.8" cy="4.2" r="2.4" />
        <circle cx="39.4" cy="8.2" r="2.4" />
      </g>
      {/* gloss */}
      <path d="M7,12.5 C9,11.5 11,12.5 12,14 L10,16.5 C8.5,15 7,14 7,12.5 Z" fill="#FFFFFF" opacity="0.4" />
    </svg>
  );
}

/* the glassy two-person group glyph (Students) — filled, not outlined */
function UsersGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 46 34" className={className} aria-hidden="true" focusable="false">
      {/* back person (lighter) */}
      <g opacity="0.72">
        <circle cx="31.5" cy="8.5" r="6" fill="currentColor" />
        <path d="M22,33 C22,25 25.5,21 31.5,21 C37.5,21 41,25 41,33 Z" fill="currentColor" />
      </g>
      {/* front person */}
      <circle cx="16" cy="10" r="7" fill="currentColor" />
      <path d="M5,34 C5,24.5 9.2,20.5 16,20.5 C22.8,20.5 27,24.5 27,34 Z" fill="currentColor" />
    </svg>
  );
}

/* the glassy necktie (Teachers) */
function TieGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 50" className={className} aria-hidden="true" focusable="false">
      {/* the knot — a fat diamond */}
      <path d="M4.5,2 L19.5,2 L15,12.5 L12,15 L9,12.5 Z" fill="currentColor" />
      {/* the blade — tapering to the point */}
      <path
        d="M8.6,15 L15.4,15 C17.2,22 16.8,30 15,36
           C14.1,39 13.2,42 12,47.5
           C10.8,42 9.9,39 9,36
           C7.2,30 6.8,22 8.6,15 Z"
        fill="currentColor"
      />
      {/* knot gloss */}
      <path d="M6.5,4 L10.5,4 L9,8 Z" fill="#FFFFFF" opacity="0.4" />
    </svg>
  );
}

/* the checkered racing flag (Year End) */
function FlagCheckGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 24" className={className} aria-hidden="true" focusable="false">
      <rect x="3" y="1" width="2.4" height="22" rx="1.2" fill="currentColor" opacity="0.9" />
      <g fill="currentColor">
        <rect x="6" y="2" width="5.5" height="4" rx="1" />
        <rect x="17" y="2" width="5.5" height="4" rx="1" opacity="0.45" />
        <rect x="11.5" y="6" width="5.5" height="4" rx="1" opacity="0.45" />
        <rect x="22.5" y="6" width="5.5" height="4" rx="1" />
        <rect x="6" y="10" width="5.5" height="4" rx="1" opacity="0.45" />
        <rect x="17" y="10" width="5.5" height="4" rx="1" />
        <rect x="11.5" y="14" width="5.5" height="4" rx="1" />
        <rect x="22.5" y="14" width="5.5" height="4" rx="1" opacity="0.45" />
        <rect x="6" y="18" width="5.5" height="4" rx="1" />
        <rect x="17" y="18" width="5.5" height="4" rx="1" opacity="0.45" />
      </g>
    </svg>
  );
}

/* the golden trophy (Latest News) — a chunky 2-tone cup */
function TrophyGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dg3-trophy-g" x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#FFD75E" />
          <stop offset="0.55" stopColor="#F5B520" />
          <stop offset="1" stopColor="#DE8E12" />
        </linearGradient>
      </defs>
      {/* handles */}
      <path d="M6,7 L6,16 C6,21 10,24 14,23.5 L12.5,19.5 C10,19 9,17 9,14 L9,10 C7.6,10.4 6.7,9.5 6,7 Z" fill="#DE8E12" opacity="0.9" />
      <path d="M34,7 L34,16 C34,21 30,24 26,23.5 L27.5,19.5 C30,19 31,17 31,14 L31,10 C32.4,10.4 33.3,9.5 34,7 Z" fill="#DE8E12" opacity="0.9" />
      {/* cup */}
      <path d="M11,5 L29,5 L28,19 C27.6,23.5 24.5,26 20,26 C15.5,26 12.4,23.5 12,19 Z" fill="url(#dg3-trophy-g)" />
      {/* stem + base */}
      <rect x="17.5" y="26" width="5" height="5" rx="1.4" fill="#E8A012" />
      <rect x="12.5" y="31" width="15" height="4.5" rx="2.2" fill="url(#dg3-trophy-g)" />
      {/* cup gloss */}
      <path d="M13,7 L19,7 L18.2,17 C18,19 17,20.2 15.6,20.6 C13.8,18.6 13.2,15 13,7 Z" fill="#FFFFFF" opacity="0.35" />
    </svg>
  );
}

/* the three rounded ascending bars (Results) */
function BarsGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <g fill="currentColor">
        <rect x="3" y="13" width="4.6" height="8" rx="2.2" />
        <rect x="9.7" y="8.5" width="4.6" height="12.5" rx="2.2" />
        <rect x="16.4" y="3.5" width="4.6" height="17.5" rx="2.2" />
      </g>
    </svg>
  );
}

export function DirectorHome({ user }: { user: SessionUser }) {
  const nav = useNav();
  const { termLabel } = useSchoolYear();
  const news = useQuery<NewsData>({
    queryKey: ["cd-news"],
    queryFn: () => api<NewsData>("/api/news"),
    staleTime: 60_000,
  });
  const gallery = useQuery<GalleryData>({
    queryKey: ["dg-gallery"],
    queryFn: () => api<GalleryData>("/api/gallery"),
    staleTime: 60_000,
  });

  const now = new Date();
  const dateStr = now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const sem = /2/.test(termLabel.trim().split(/\s+/).pop() ?? "") ? "S2" : "S1";
  const headline = news.data?.articles?.[0] ?? null;

  /* two REAL photographs from the newest featured album */
  const album = gallery.data?.albums?.find((a) => a.photos?.length >= 2) ?? gallery.data?.albums?.[0] ?? null;
  const photos: string[] = album ? [album.photos[0] ?? album.coverPhoto, album.photos[1] ?? album.coverPhoto].filter(Boolean).slice(0, 2) : [];

  const go = (m: Module) => () => nav.navigate(m);

  /* the displayed director identity — honorific stripped, as in the mockup */
  const directorName =
    (user.displayName ?? "").replace(/^(?:Mr\.|Ms\.|Mrs\.|Dr\.)\s+/i, "").trim() || "Abeselom Tesfaye";

  return (
    <div className="dg-canvas" role="region" aria-label="Director dashboard">
      {/* ambient color pools breathing behind the deck */}
      <span className="dg-aura dg-aura--hero" aria-hidden />
      <span className="dg-aura dg-aura--students" aria-hidden />
      <span className="dg-aura dg-aura--teachers" aria-hidden />
      <span className="dg-aura dg-aura--news" aria-hidden />
      <span className="dg-aura dg-aura--gallery" aria-hidden />

      {/* ============ ROW 1 — the Director profile hero ============ */}
      <div className="dg-row dg-row--1">
        <section className="dg-card dg-card--static dg-card--hero" aria-label="Director profile">
          <ClayCardSvg slot="hero" />
          {/* the floating refractive orbs */}
          <span className="dg-orb dg-orb--hero" aria-hidden />
          {/* window-style triple dot, top right */}
          <span className="dg-triple" aria-hidden><i /><i /><i /></span>

          <div className="dg-content dg-content--hero">
            <div className="dg-hero-left">
              <span className="dg-crown" aria-hidden>
                <CrownGlyph />
              </span>
              <h1 className="dg-name">{directorName}</h1>
              <span className="dg-meta">
                <CalendarDays strokeWidth={2.2} aria-hidden />
                <span>{dateStr}</span>
                <span aria-hidden className="dg-meta-dot">•</span>
                <span className="dg-sem">{sem}</span>
              </span>
            </div>
            {/* the glassy ShieldCheck medallion riding the right lobe */}
            <span className="dg-medal" aria-hidden>
              <ShieldCheck strokeWidth={2.1} />
            </span>
          </div>
        </section>
      </div>

      {/* ============ ROW 2 — Students · Teachers ============ */}
      <div className="dg-row dg-row--2">
        <div
          className="dg-card dg-card--students"
          role="button"
          tabIndex={0}
          aria-label="Students — open the student body"
          onClick={go("admin-students")}
          onKeyDown={(e) => cardActivate(e, go("admin-students"))}
        >
          <ClayCardSvg slot="students" />
          <span className="dg-orb dg-orb--students" aria-hidden />
          <div className="dg-content dg-content--pair">
            <span className="dg-glyph dg-glyph--users" aria-hidden>
              <UsersGlyph />
            </span>
            <span className="dg-label dg-label--pair">Students</span>
            <span className="dg-arrow" aria-hidden>
              <ArrowRight strokeWidth={2.6} />
            </span>
          </div>
        </div>

        <div
          className="dg-card dg-card--teachers"
          role="button"
          tabIndex={0}
          aria-label="Teachers — open the faculty"
          onClick={go("admin-teachers")}
          onKeyDown={(e) => cardActivate(e, go("admin-teachers"))}
        >
          <ClayCardSvg slot="teachers" />
          <span className="dg-orb dg-orb--teachers" aria-hidden />
          <div className="dg-content dg-content--pair">
            <span className="dg-glyph dg-glyph--tie" aria-hidden>
              <TieGlyph />
            </span>
            <span className="dg-label dg-label--pair">Teachers</span>
            <span className="dg-arrow" aria-hidden>
              <ArrowRight strokeWidth={2.6} />
            </span>
          </div>
        </div>
      </div>

      {/* ============ ROW 3 — Add · Results · School Activity ============ */}
      <div className="dg-row dg-row--3">
        <div
          className="dg-card dg-card--add"
          role="button"
          tabIndex={0}
          aria-label="Add — open admissions"
          onClick={go("admin-intake")}
          onKeyDown={(e) => cardActivate(e, go("admin-intake"))}
        >
          <ClayCardSvg slot="add" />
          <span className="dg-orb dg-orb--add" aria-hidden />
          <div className="dg-content dg-content--trio">
            <div className="dg-trio-head">
              <span className="dg-disc" aria-hidden>
                <Plus strokeWidth={2.6} />
              </span>
              <span className="dg-arrow dg-arrow--mini" aria-hidden>
                <ArrowRight strokeWidth={2.8} />
              </span>
            </div>
            <span className="dg-label dg-label--trio">Add</span>
          </div>
        </div>

        <div
          className="dg-card dg-card--results"
          role="button"
          tabIndex={0}
          aria-label="Results — open the marks board"
          onClick={go("admin-results")}
          onKeyDown={(e) => cardActivate(e, go("admin-results"))}
        >
          <ClayCardSvg slot="results" />
          <div className="dg-content dg-content--trio">
            <div className="dg-trio-head">
              <span className="dg-glyph dg-glyph--bars" aria-hidden>
                <BarsGlyph />
              </span>
              <span className="dg-arrow dg-arrow--mini" aria-hidden>
                <ArrowRight strokeWidth={2.8} />
              </span>
            </div>
            <span className="dg-label dg-label--trio dg-trio-label--center">Results</span>
          </div>
        </div>

        <div
          className="dg-card dg-card--activity"
          role="button"
          tabIndex={0}
          aria-label="School Activity — open the live school analytics"
          onClick={go("admin-analytics")}
          onKeyDown={(e) => cardActivate(e, go("admin-analytics"))}
        >
          <ClayCardSvg slot="activity" />
          <div className="dg-content dg-content--trio">
            <div className="dg-trio-head">
              <span className="dg-glyph dg-glyph--pulse" aria-hidden>
                <Activity strokeWidth={2.4} />
              </span>
              <span className="dg-arrow dg-arrow--mini" aria-hidden>
                <ArrowRight strokeWidth={2.8} />
              </span>
            </div>
            <span className="dg-label dg-label--trio dg-label--two dg-trio-label--center">School Activity</span>
          </div>
        </div>
      </div>

      {/* ============ ROW 4 — Latest News · Gallery ============ */}
      <div className="dg-row dg-row--4">
        <div
          className="dg-card dg-card--news"
          role="button"
          tabIndex={0}
          aria-label={headline ? `Latest story: ${headline.title} — write a new story` : "News — write a story"}
          onClick={go("news-compose")}
          onKeyDown={(e) => cardActivate(e, go("news-compose"))}
        >
          {/* the cyan liquid sweep along the right edge */}
          <ClayCardSvg slot="news" extraWave="M290,0 C330,26 360,86 382,170 C388,196 392,228 393,285 L400,285 L400,0 Z" />
          <span className="dg-orb dg-orb--news" aria-hidden />

          <div className="dg-content dg-content--news">
            {/* top bar — heading + live dot | See All pill */}
            <div className="dg-news-top">
              <div className="dg-news-heading">
                <Newspaper strokeWidth={2.2} aria-hidden />
                <span className="dg-label dg-label--news">Latest News</span>
                <span className="dg-dot-live" aria-hidden />
              </div>
              <button
                type="button"
                className="dg-seeall"
                aria-label="See all news"
                onClick={(e) => { e.stopPropagation(); nav.navigate("feed"); }}
              >
                See All
                <ArrowRight strokeWidth={2.6} aria-hidden />
              </button>
            </div>

            {/* the real latest announcement title */}
            <div className="dg-news-body">
              {news.isLoading ? (
                <span className="dg-skel dg-skel--line" aria-hidden />
              ) : (
                <p className="dg-headline">{headline ? headline.title : "A quiet week at Comboni"}</p>
              )}
              <span className="dg-underline" aria-hidden />
            </div>

            {/* bottom rail — the golden trophy on its glass capsule + dots */}
            <div className="dg-news-foot">
              <span className="dg-trophy" aria-hidden>
                <TrophyGlyph />
              </span>
              <span className="dg-dots" aria-hidden>
                <span className="dg-dot dg-dot--on" />
                <span className="dg-dot" />
                <span className="dg-dot" />
              </span>
            </div>
          </div>
        </div>

        <div
          className="dg-card dg-card--gallery"
          role="button"
          tabIndex={0}
          aria-label="Gallery — open the photo gallery"
          onClick={go("gallery")}
          onKeyDown={(e) => cardActivate(e, go("gallery"))}
        >
          <ClayCardSvg slot="gallery" />
          <span className="dg-orb dg-orb--gallery" aria-hidden />

          <div className="dg-content dg-content--gallery">
            {/* top bar — icon tile + label | arrow */}
            <div className="dg-gallery-top">
              <div className="dg-gallery-heading">
                <span className="dg-tile" aria-hidden>
                  <Images strokeWidth={2.1} />
                </span>
                <span className="dg-label dg-label--gallery">Gallery</span>
              </div>
              <span className="dg-arrow" aria-hidden>
                <ArrowRight strokeWidth={2.6} />
              </span>
            </div>

            {/* two real gallery photographs, side-by-side, glossy white frames */}
            <div className="dg-photos">
              {gallery.isLoading || photos.length < 2 ? (
                <>
                  <span className="dg-skel dg-skel--photo" aria-hidden />
                  <span className="dg-skel dg-skel--photo" aria-hidden />
                </>
              ) : (
                photos.map((src, i) => (
                  <span className="dg-photo" key={`${src}-${i}`}>
                    <SafeImg src={src} alt={album?.title ?? "School life"} draggable={false} />
                  </span>
                ))
              )}
            </div>

            {/* pagination dots */}
            <div className="dg-dots-row" aria-hidden>
              <span className="dg-dots">
                <span className="dg-dot dg-dot--on" />
                <span className="dg-dot" />
                <span className="dg-dot" />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ============ ROW 5 — Audit · Year End ============ */}
      <div className="dg-row dg-row--5">
        <div
          className="dg-card dg-card--audit"
          role="button"
          tabIndex={0}
          aria-label="Audit — every write, recorded"
          onClick={go("admin-audit")}
          onKeyDown={(e) => cardActivate(e, go("admin-audit"))}
        >
          <ClayCardSvg slot="audit" />
          <div className="dg-content dg-content--pill">
            <span className="dg-tile" aria-hidden>
              <FileSearch strokeWidth={2.1} />
            </span>
            <span className="dg-label dg-label--pill">Audit</span>
            <span className="dg-arrow" aria-hidden>
              <ArrowRight strokeWidth={2.6} />
            </span>
          </div>
        </div>

        <div
          className="dg-card dg-card--yearend"
          role="button"
          tabIndex={0}
          aria-label="Year End — promote the school"
          onClick={go("admin-promotion")}
          onKeyDown={(e) => cardActivate(e, go("admin-promotion"))}
        >
          <ClayCardSvg slot="yearend" />
          <div className="dg-content dg-content--pill">
            <span className="dg-tile" aria-hidden>
              <FlagCheckGlyph />
            </span>
            <span className="dg-label dg-label--pill">Year End</span>
            <span className="dg-arrow" aria-hidden>
              <ArrowRight strokeWidth={2.6} />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
