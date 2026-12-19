"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Compass,
  Globe2,
  HeadphonesIcon,
  MapPin,
  Plane,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  TrainFront,
  Users,
} from "lucide-react";
import { LAUNCH_CONFIG } from "@/config/launch";

type BookingTab = "flights" | "hotels" | "holidays" | "rail" | "visa";

const TABS: { id: BookingTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "flights", label: "Flights", icon: Plane },
  { id: "hotels", label: "Hotels", icon: Building2 },
  { id: "holidays", label: "Holidays", icon: Compass },
  { id: "rail", label: "Trains & Bus", icon: TrainFront },
  { id: "visa", label: "Visa & Forex", icon: Globe2 },
];

const DESTINATIONS = [
  {
    city: "Agra",
    landmark: "Taj Mahal",
    region: "Uttar Pradesh",
    duration: "2N / 3D",
    highlight: "Sunrise monument pass & heritage stay",
    accent: "from-[#f5c451]/25 to-[#2d61a6]/30",
  },
  {
    city: "Hyderabad",
    landmark: "Charminar & Old City",
    region: "Telangana",
    duration: "2N / 3D",
    highlight: "Guided culinary & royal heritage circuit",
    accent: "from-[#3da8a4]/25 to-[#1e4b8b]/35",
  },
  {
    city: "Mumbai",
    landmark: "Gateway of India",
    region: "Maharashtra",
    duration: "3N / 4D",
    highlight: "Harbour ferry, Marine Drive & boutique stay",
    accent: "from-[#60a5fa]/25 to-[#14346d]/40",
  },
  {
    city: "New Delhi",
    landmark: "India Gate & Lutyens",
    region: "Delhi NCR",
    duration: "2N / 3D",
    highlight: "Capital landmarks & Golden Triangle kickoff",
    accent: "from-[#c41e22]/20 to-[#1e4b8b]/40",
  },
  {
    city: "Puri & Konark",
    landmark: "Coastal Temple Trail",
    region: "Odisha",
    duration: "3N / 4D",
    highlight: "Sun Temple excursion & beachfront resort",
    accent: "from-[#f5c451]/20 to-[#3da8a4]/25",
  },
  {
    city: "Jaipur",
    landmark: "Amber Fort & Palaces",
    region: "Rajasthan",
    duration: "3N / 4D",
    highlight: "Curated pink-city stays & desert evening",
    accent: "from-[#f472b6]/20 to-[#2d61a6]/35",
  },
];

const PILLARS = [
  {
    title: "All-India Network",
    description: "Seamless routes connecting 120+ domestic airports, rail hubs, and curated regional getaways.",
    icon: MapPin,
  },
  {
    title: "Transparent Pricing",
    description: "Clear fare breakdowns with zero hidden surprises across flights, stays, and custom packages.",
    icon: ShieldCheck,
  },
  {
    title: "24/7 Travel Concierge",
    description: "Dedicated India-based support from booking confirmation through smooth return home.",
    icon: HeadphonesIcon,
  },
];

export function ShowcaseClient() {
  const [activeTab, setActiveTab] = useState<BookingTab>("flights");
  const [origin, setOrigin] = useState("Hyderabad (HYD)");
  const [destination, setDestination] = useState("New Delhi (DEL)");
  const [travelDate, setTravelDate] = useState("2026-12-28");
  const [travelers, setTravelers] = useState("2 Travelers");
  const [inquirySubmitted, setInquirySubmitted] = useState(false);

  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handlePlanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setInquirySubmitted(true);
  };

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
  };

  return (
    <div className="min-h-screen royal-ambient-bg text-white">
      {/* Top navigation bar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#102957]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/explore" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#14346d] shadow-md transition-transform group-hover:scale-105">
              <Plane className="h-5 w-5 -rotate-12" />
            </div>
            <div className="leading-none">
              <span className="font-display text-xl font-extrabold tracking-tight text-white">
                {LAUNCH_CONFIG.brandName}
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f5c451]">
                {LAUNCH_CONFIG.tagline}
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-white/80">
            <a href="#plan" className="hover:text-white transition-colors">
              Plan a Trip
            </a>
            <a href="#destinations" className="hover:text-white transition-colors">
              Destinations
            </a>
            <a href="#why" className="hover:text-white transition-colors">
              Why Ntravel
            </a>
            <a href="#early-access" className="hover:text-white transition-colors">
              Launch Offer
            </a>
          </nav>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#f5c451]/45 bg-[#f5c451]/15 px-4 py-2 text-xs font-bold text-[#f5c451] transition-all hover:bg-[#f5c451]/25"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Replay Launch</span>
          </Link>
        </div>
      </header>

      {/* Hero section */}
      <section className="relative overflow-hidden border-b border-white/10">
        {/* Subtle grid aura */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255,255,255,0.45) 1px, transparent 1px)",
            backgroundSize: "26px 26px",
          }}
        />
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 lg:grid-cols-12 lg:items-center lg:py-24">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#f5c451]/40 bg-[#f5c451]/12 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#f5c451]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Officially Launched Across India</span>
            </div>

            <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Your One-Stop Travel Partner{" "}
              <span className="bg-gradient-to-r from-[#f5c451] via-[#ffe6a3] to-white bg-clip-text text-transparent">
                Across India
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">
              From weekend city escapes to full-family heritage holidays, book flights, curated stays, trains, and
              tailored itineraries seamlessly in one place.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href="#plan"
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#f5c451] to-[#ffdf85] px-6 py-3 text-sm font-bold text-[#0f2957] shadow-lg transition-transform hover:scale-[1.02]"
              >
                <span>Start Planning</span>
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#destinations"
                className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20"
              >
                <span>Explore Destinations</span>
              </a>
            </div>
          </div>

          {/* Framed launch finale preview card */}
          <div className="lg:col-span-5">
            <Link
              href="/"
              className="group relative block overflow-hidden rounded-3xl border border-white/20 bg-[#0d2248] shadow-[0_24px_80px_rgba(4,12,30,0.65)] transition-transform duration-300 hover:-translate-y-1"
            >
              <img
                src="/frames/frame-0192.webp"
                alt="Ntravel official website launch celebration"
                className="w-full aspect-video object-cover"
              />
              <div className="flex items-center justify-between px-5 py-3.5 text-xs">
                <span className="font-semibold text-white/90">Grand Launch Ceremony</span>
                <span className="inline-flex items-center gap-1 font-bold text-[#f5c451] group-hover:translate-x-0.5 transition-transform">
                  Watch Replay <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Interactive Trip Planner Bar */}
      <section id="plan" className="mx-auto max-w-6xl px-6 py-16">
        <div className="rounded-3xl border border-white/15 bg-[#0e2652]/75 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
          <div className="mb-6 flex flex-wrap gap-2">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setInquirySubmitted(false);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
                    isActive
                      ? "bg-white text-[#14346d] shadow-md"
                      : "bg-white/10 text-white/80 hover:bg-white/20 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {inquirySubmitted ? (
            <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#3da8a4]/40 bg-[#3da8a4]/15 p-6 text-center sm:flex-row sm:text-left">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-8 w-8 shrink-0 text-[#f5c451]" />
                <div>
                  <h3 className="font-display text-lg font-bold">Itinerary Request Ready!</h3>
                  <p className="text-sm text-white/80">
                    {activeTab.toUpperCase()} inquiry saved for {origin} → {destination} ({travelDate}, {travelers}).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInquirySubmitted(false)}
                className="cursor-pointer rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold hover:bg-white/20"
              >
                New Search
              </button>
            </div>
          ) : (
            <form onSubmit={handlePlanSubmit} className="grid gap-4 md:grid-cols-12 md:items-end">
              <div className="md:col-span-3">
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-white/70">
                  From
                </label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#f5c451]" />
                  <input
                    type="text"
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-white/10 py-2.5 pl-9 pr-3 text-sm text-white focus:border-[#f5c451] focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="md:col-span-3">
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-white/70">
                  To
                </label>
                <div className="relative">
                  <Compass className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#f5c451]" />
                  <input
                    type="text"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-white/10 py-2.5 pl-9 pr-3 text-sm text-white focus:border-[#f5c451] focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-white/70">
                  Date
                </label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#f5c451]" />
                  <input
                    type="date"
                    value={travelDate}
                    onChange={(e) => setTravelDate(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-white/10 py-2.5 pl-9 pr-2 text-sm text-white focus:border-[#f5c451] focus:outline-none [color-scheme:dark]"
                    required
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-white/70">
                  Guests
                </label>
                <div className="relative">
                  <Users className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#f5c451]" />
                  <select
                    value={travelers}
                    onChange={(e) => setTravelers(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#16366d] py-2.5 pl-9 pr-3 text-sm text-white focus:border-[#f5c451] focus:outline-none"
                  >
                    <option>1 Traveler</option>
                    <option>2 Travelers</option>
                    <option>Family (4)</option>
                    <option>Group (6+)</option>
                  </select>
                </div>
              </div>

              <div className="md:col-span-2">
                <button
                  type="submit"
                  className="w-full cursor-pointer rounded-xl bg-gradient-to-r from-[#f5c451] to-[#ffdf85] py-2.5 text-sm font-bold text-[#0f2957] shadow-lg transition-transform hover:scale-[1.02]"
                >
                  Request Quotes
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* Curated Indian Destinations */}
      <section id="destinations" className="mx-auto max-w-6xl px-6 py-12">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#f5c451]">Iconic India Circuits</p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Featured Launch Destinations
            </h2>
          </div>
          <span className="text-sm text-white/70">Curated itineraries ready for instant booking</span>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {DESTINATIONS.map((dest) => (
            <div
              key={dest.city}
              className={`group rounded-2xl border border-white/15 bg-gradient-to-br ${dest.accent} p-6 backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-[#f5c451]/45`}
            >
              <div className="mb-4 flex items-center justify-between text-xs">
                <span className="rounded-full bg-white/15 px-3 py-1 font-semibold text-white">{dest.region}</span>
                <span className="font-bold text-[#f5c451]">{dest.duration}</span>
              </div>
              <h3 className="font-display text-2xl font-bold text-white">{dest.city}</h3>
              <p className="mt-0.5 text-sm font-medium text-[#f5c451]/90">{dest.landmark}</p>
              <p className="mt-3 text-sm leading-relaxed text-white/80">{dest.highlight}</p>
              <button
                type="button"
                onClick={() => {
                  setDestination(dest.city);
                  setActiveTab("holidays");
                  setInquirySubmitted(false);
                  document.getElementById("plan")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="mt-5 inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white transition-colors group-hover:text-[#f5c451]"
              >
                <span>Plan this route</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Why Ntravel */}
      <section id="why" className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid gap-6 md:grid-cols-3">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="rounded-2xl border border-white/12 bg-[#0e2652]/65 p-6 backdrop-blur-md"
              >
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#f5c451]/15 text-[#f5c451]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-xl font-bold">{pillar.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/75">{pillar.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Launch Offer CTA */}
      <section id="early-access" className="mx-auto max-w-6xl px-6 pb-20">
        <div className="rounded-3xl border border-[#f5c451]/35 bg-gradient-to-r from-[#14346d] via-[#1e4b8b] to-[#14346d] p-8 text-center shadow-2xl sm:p-12">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#f5c451]">Grand Launch Privilege</p>
          <h2 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">
            Unlock Inaugural Travel Offers
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-white/80 sm:text-base">
            Join our launch-week list for exclusive domestic flight savings, complimentary itinerary planning, and early
            festive season packages.
          </p>

          {subscribed ? (
            <div className="mx-auto mt-6 inline-flex items-center gap-2 rounded-full border border-[#3da8a4]/50 bg-[#3da8a4]/20 px-5 py-2.5 text-sm font-semibold text-white">
              <CheckCircle2 className="h-4 w-4 text-[#f5c451]" />
              <span>Welcome aboard! Launch perks sent to {email}</span>
            </div>
          ) : (
            <form onSubmit={handleSubscribe} className="mx-auto mt-7 flex max-w-md flex-col gap-3 sm:flex-row">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="flex-1 rounded-full border border-white/20 bg-white/10 px-5 py-3 text-sm text-white placeholder-white/50 focus:border-[#f5c451] focus:outline-none"
              />
              <button
                type="submit"
                className="cursor-pointer rounded-full bg-gradient-to-r from-[#f5c451] to-[#ffdf85] px-6 py-3 text-sm font-bold text-[#0f2957] transition-transform hover:scale-[1.02]"
              >
                Claim Offer
              </button>
            </form>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#0d2248]/80 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 text-xs text-white/65 sm:flex-row">
          <div>
            <span className="font-display font-bold text-white">{LAUNCH_CONFIG.brandName}</span> —{" "}
            {LAUNCH_CONFIG.subtitle}
          </div>
          <Link href="/" className="inline-flex items-center gap-1.5 font-semibold text-[#f5c451] hover:underline">
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Replay Website Launch Ceremony</span>
          </Link>
        </div>
      </footer>
    </div>
  );
}
