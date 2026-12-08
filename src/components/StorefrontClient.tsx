"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Play,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import type {
  Course,
  CurriculumModule,
  Material,
  PortfolioItem,
  StudioSlot,
} from "@/db/schema";
import { buildPortfolioWhatsAppUrl, STUDIO_WHATSAPP } from "@/lib/whatsapp";
import { STUDIO_FAQS } from "@/lib/seo";
import { BrandLogo } from "./BrandLogo";
import { CartDrawer, type CartItem } from "./CartDrawer";
import { EnrollmentModal } from "./EnrollmentModal";
import { isNavbarAdmin, Navbar, type NavbarUser } from "./Navbar";

export interface CourseWithModules extends Course {
  modules: CurriculumModule[];
}

interface StorefrontClientProps {
  user: NavbarUser | null;
  courses: CourseWithModules[];
  materials: Material[];
  portfolio: PortfolioItem[];
  portfolioCategories: string[];
  materialCategories: string[];
  slots: StudioSlot[];
}

function safeImageSrc(url: string): string {
  if (!url) return "/images/portfolio-peacock.jpg";
  if (url.startsWith("/")) return url;
  if (url.includes("res.cloudinary.com") && url.includes("/image/upload/")) {
    const marker = "/image/upload/";
    const idx = url.indexOf(marker);
    const before = url.slice(0, idx + marker.length);
    const after = url.slice(idx + marker.length);
    if (!after.startsWith("f_auto")) {
      return `${before}f_auto,q_auto,c_limit,w_900/${after}`;
    }
  }
  return url;
}

export function StorefrontClient({
  user,
  courses,
  materials,
  portfolio,
  portfolioCategories,
  materialCategories,
  slots,
}: StorefrontClientProps) {
  const portfolioTabs = useMemo(() => {
    const set = new Set<string>(["All", ...portfolioCategories]);
    for (const p of portfolio) set.add(p.category);
    return Array.from(set);
  }, [portfolioCategories, portfolio]);

  const materialTabs = useMemo(() => {
    const set = new Set<string>(["All", ...materialCategories]);
    for (const m of materials) set.add(m.category);
    return Array.from(set);
  }, [materialCategories, materials]);
  const [portfolioFilter, setPortfolioFilter] = useState<string>("All");
  const [materialFilter, setMaterialFilter] = useState<string>("All");
  const [materialSearch, setMaterialSearch] = useState("");
  const [expandedCourseId, setExpandedCourseId] = useState<number | null>(null);
  const [lightboxItem, setLightboxItem] = useState<PortfolioItem | null>(null);
  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setLightboxItem(null);
        setSelectedMaterial(null);
        setCartOpen(false);
        setTrialModalState((prev) => ({ ...prev, open: false }));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const [trialModalState, setTrialModalState] = useState<{
    open: boolean;
    courseId: number | null;
    isFreeTrial: boolean;
  }>({ open: false, courseId: null, isFreeTrial: true });

  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("saa_cart_v1");
      if (!saved) return;
      const parsed = JSON.parse(saved) as Array<{ id: number; qty: number }>;
      const matMap = new Map(materials.map((m) => [m.id, m]));
      const hydrated: CartItem[] = [];
      for (const entry of parsed) {
        const mat = matMap.get(entry.id);
        if (mat && entry.qty > 0) {
          hydrated.push({ material: mat, quantity: Math.min(entry.qty, mat.stockQty) });
        }
      }
      if (hydrated.length > 0) setCart(hydrated);
    } catch {
      // ignore malformed cart
    }
  }, [materials]);

  useEffect(() => {
    try {
      localStorage.setItem(
        "saa_cart_v1",
        JSON.stringify(cart.map((c) => ({ id: c.material.id, qty: c.quantity })))
      );
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  const filteredPortfolio = useMemo(() => {
    if (portfolioFilter === "All") return portfolio;
    return portfolio.filter((item) => item.category === portfolioFilter);
  }, [portfolio, portfolioFilter]);

  const filteredMaterials = useMemo(() => {
    return materials.filter((item) => {
      const matchesCategory =
        materialFilter === "All" || item.category === materialFilter;
      const q = materialSearch.trim().toLowerCase();
      const matchesQuery = !q || item.name.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [materials, materialFilter, materialSearch]);

  const featuredKit = materials[0] ?? null;
  const secondaryKit = materials[3] ?? materials[1] ?? null;
  const cartCount = cart.reduce((sum, entry) => sum + entry.quantity, 0);

  function addToCart(material: Material) {
    setCart((prev) => {
      const existing = prev.find((c) => c.material.id === material.id);
      if (existing) {
        return prev.map((c) =>
          c.material.id === material.id
            ? { ...c, quantity: Math.min(c.quantity + 1, material.stockQty) }
            : c
        );
      }
      return [...prev, { material, quantity: 1 }];
    });
    setCartOpen(true);
  }

  function updateCartQty(materialId: number, delta: number) {
    setCart((prev) =>
      prev
        .map((c) =>
          c.material.id === materialId
            ? {
                ...c,
                quantity: Math.min(Math.max(0, c.quantity + delta), c.material.stockQty),
              }
            : c
        )
        .filter((c) => c.quantity > 0)
    );
  }

  function removeFromCart(materialId: number) {
    setCart((prev) => prev.filter((c) => c.material.id !== materialId));
  }

  return (
    <>
      <Navbar
        user={user}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        onOpenTrial={() =>
          setTrialModalState({ open: true, courseId: null, isFreeTrial: true })
        }
      />

      {/* SECTION 1: FULL-BLEED CENTERED HERO */}
      <section className="bg-gradient-to-b from-[#E3F3EE] via-[#F4FAF7] to-[#D9ECE5] pt-12 pb-10">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs font-semibold tracking-widest text-[#0F5C4D] uppercase">
              Kodungaiyur, Chennai · Online &amp; Studio
            </p>
            <h1 className="font-display mt-4 text-4xl leading-[1.15] font-bold text-[#11221E] sm:text-5xl lg:text-[58px]">
              Precision in Every Stitch
              <br />
              Craft in Every Detail
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#4A5E58] sm:text-base">
              Bridal maggam, zardosi, and structured Aari training led by Dyana Benjamin.
            </p>
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() =>
                  setTrialModalState({ open: true, courseId: null, isFreeTrial: true })
                }
                className="inline-flex h-11 items-center rounded-full bg-[#0F5C4D] px-7 text-xs font-semibold text-white transition hover:bg-[#0E3B31]"
              >
                Book Free Trial
              </button>
            </div>
          </div>

          {/* Symmetrical 3-column lower hero stage */}
          <div className="mt-10 grid grid-cols-1 items-end gap-6 lg:grid-cols-12">
            {/* Left stacked cards */}
            <div className="min-w-0 space-y-4 lg:col-span-4">
              <a
                href="https://www.youtube.com/@sarahannaaridesigner"
                target="_blank"
                rel="noopener noreferrer"
                className="card-lift flex items-center gap-3.5 rounded-2xl border border-[#11221E]/10 bg-white/90 p-4 backdrop-blur-sm"
              >
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0F5C4D] text-white">
                  <Play className="h-4 w-4 fill-current" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#11221E]">Free Video Tutorials</p>
                  <p className="truncate text-xs text-[#4A5E58]">@sarahannaaridesigner</p>
                </div>
              </a>

              <div className="rounded-2xl bg-[#0E3B31] p-5 text-white">
                <p className="text-xs font-semibold tracking-wider text-[#CFE7DF] uppercase">
                  Student Mastery
                </p>
                <p className="font-display tabular-nums mt-2 text-5xl font-bold leading-none">
                  96.0%
                </p>
                <p className="mt-2 text-xs text-[#CFE7DF]">
                  Frame-by-frame review across 40+ stitches
                </p>
              </div>
            </div>

            {/* Center artwork */}
            <div className="min-w-0 overflow-hidden rounded-2xl border border-[#11221E]/10 bg-white lg:col-span-4">
              <img
                src="/images/hero-bridal-aari.jpg"
                alt="Sarah Ann Aari embroidery frame"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>

            {/* Right stacked product cards */}
            <div className="min-w-0 space-y-4 lg:col-span-4">
              {secondaryKit && (
                <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#11221E]/10 bg-white/90 p-4 backdrop-blur-sm">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#4A5E58]">Studio Essential</p>
                    <p className="truncate text-sm font-bold text-[#11221E]">
                      {secondaryKit.name}
                    </p>
                    <p className="tabular-nums mt-0.5 text-sm font-bold text-[#0F5C4D]">
                      ₹{secondaryKit.priceInr.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => addToCart(secondaryKit)}
                    className="h-9 shrink-0 rounded-full border border-[#11221E]/15 bg-white px-4 text-xs font-semibold text-[#11221E] hover:bg-[#E6F3EE]"
                  >
                    Add
                  </button>
                </div>
              )}

              {featuredKit && (
                <div className="rounded-2xl border border-[#11221E]/10 bg-white/95 p-5 backdrop-blur-sm">
                  <p className="text-xs font-semibold text-[#0F5C4D] uppercase">
                    Most Ordered Kit
                  </p>
                  <p className="mt-1 text-base font-bold text-[#11221E]">
                    {featuredKit.name}
                  </p>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="tabular-nums font-display text-2xl font-bold text-[#11221E]">
                      ₹{featuredKit.priceInr.toLocaleString("en-IN")}
                    </span>
                    <button
                      type="button"
                      onClick={() => addToCart(featuredKit)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0F5C4D] px-4 text-xs font-semibold text-white hover:bg-[#0E3B31]"
                    >
                      Add to Bag
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-[1200px] px-4 sm:px-6">
        {/* SECTION 2: STUDIO INTRO + ASYMMETRIC BENTO */}
        <section className="py-16">
          <div className="grid items-center gap-6 md:grid-cols-12">
            <h2 className="font-display text-3xl leading-[1.15] font-bold text-[#11221E] sm:text-4xl lg:text-[44px] md:col-span-8">
              Master Aari Work, One Stitch at a Time
            </h2>
            <div className="overflow-hidden rounded-2xl border border-[#11221E]/10 md:col-span-4">
              <img
                src="/images/portfolio-cutwork.jpg"
                alt="Lotus organza cutwork"
                className="aspect-[16/10] w-full object-cover"
              />
            </div>
          </div>

          <div className="mt-8 grid grid-cols-3 gap-4 border-y border-[#11221E]/10 py-4 text-xs font-semibold text-[#4A5E58]">
            <span>CHENNAI STUDIO</span>
            <span className="text-center">40+ STITCHES</span>
            <span className="text-right">PAN-INDIA COURIER</span>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <div className="grid items-center gap-6 rounded-2xl bg-[#E8F4F0] p-6 sm:grid-cols-2 lg:col-span-7">
              <img
                src="/images/portfolio-student-jaal.jpg"
                alt="Student practice frame"
                className="aspect-[4/3] w-full rounded-xl object-cover"
              />
              <div>
                <h3 className="font-display text-2xl leading-[1.18] font-bold text-[#11221E] sm:text-[28px]">
                  Learn With Purpose, Stitch With Confidence
                </h3>
                <a
                  href="#classes"
                  className="mt-5 inline-flex h-9 items-center rounded-full bg-[#0F5C4D] px-5 text-xs font-semibold text-white hover:bg-[#0E3B31]"
                >
                  Explore Classes
                </a>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl bg-[#0E3B31] p-6 text-white lg:col-span-5">
              <div>
                <h3 className="font-display text-2xl leading-[1.18] font-bold sm:text-[28px]">
                  Track Your Progress Online
                </h3>
                <p className="mt-2.5 text-xs leading-relaxed text-[#CFE7DF] text-pretty">
                  Submit practice frame photos from home or studio benches for direct stitch-by-stitch feedback from Dyana Benjamin.
                </p>
              </div>
              <Link
                href={isNavbarAdmin(user) ? "/admin" : "/portal"}
                className="mt-6 inline-flex items-center gap-2 text-xs font-semibold text-white underline underline-offset-4"
              >
                Open Student Portal
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>

        {/* SECTION 3: 3-COLUMN CENTERED FREE TRIAL SHOWCASE */}
        <section className="border-t border-[#11221E]/10 py-16">
          <div className="grid items-stretch gap-6 lg:grid-cols-12">
            <div className="overflow-hidden rounded-2xl border border-[#11221E]/10 lg:col-span-4">
              <img
                src="/images/portfolio-peacock.jpg"
                alt="Peacock bridal maggam work"
                className="h-full min-h-[260px] w-full object-cover"
              />
            </div>

            <div className="flex flex-col items-center justify-center rounded-2xl bg-[#F3F8F6] p-8 text-center lg:col-span-4">
              <p className="text-xs font-semibold text-[#0F5C4D] uppercase">
                Free Demo Session
              </p>
              <h2 className="font-display mt-2 text-3xl leading-[1.15] font-bold text-[#11221E] sm:text-4xl">
                Refine Your Craft, Build Your Boutique
              </h2>
              <button
                type="button"
                onClick={() =>
                  setTrialModalState({ open: true, courseId: null, isFreeTrial: true })
                }
                className="mt-6 inline-flex h-10 items-center rounded-full bg-[#0F5C4D] px-6 text-xs font-semibold text-white hover:bg-[#0E3B31]"
              >
                Book Free Trial
              </button>
              <p className="mt-4 text-xs font-semibold text-[#4A5E58]">
                Online Live or Kodungaiyur Studio
              </p>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#11221E]/10 lg:col-span-4">
              <img
                src="/images/portfolio-student-doli.jpg"
                alt="Bridal doli embroidery showcase"
                className="h-full min-h-[260px] w-full object-cover"
              />
            </div>
          </div>

          <div className="mt-6 grid gap-6 border-t border-[#11221E]/10 pt-5 text-xs font-semibold text-[#11221E] sm:grid-cols-2">
            <span>100% Free Demo Class · Zero Commitment</span>
            <span className="sm:text-right">Verified Studio Certification</span>
          </div>
        </section>

        {/* SECTION 4: CLASSES & PORTFOLIO */}
        <section id="classes" className="border-t border-[#11221E]/10 py-16 scroll-mt-20">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-3xl leading-[1.15] font-bold text-[#11221E] sm:text-4xl">
                Tailored Classes for Every Learner
              </h2>
            </div>
            <p className="max-w-sm text-xs leading-relaxed text-[#4A5E58] text-pretty">
              Structured Basic-to-Bridal tracks with flexible morning, evening, and weekend
              timings.
            </p>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            {courses.map((course) => {
              const isExpanded = expandedCourseId === course.id;
              return (
                <div
                  key={course.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#11221E]/10 bg-[#F3F8F6] p-6"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-[#0F5C4D]">
                      <span>{course.level}</span>
                      <span className="tabular-nums text-[#4A5E58]">
                        {course.durationWeeks} Weeks · {course.mode}
                      </span>
                    </div>
                    <h3 className="font-display mt-2 text-2xl leading-[1.2] font-bold text-[#11221E]">
                      {course.title}
                    </h3>
                    <p className="mt-2.5 text-xs leading-relaxed text-[#4A5E58] text-pretty">
                      {course.summary}
                    </p>
                    <p className="tabular-nums font-display mt-4 text-3xl font-bold text-[#11221E]">
                      ₹{course.feeInr.toLocaleString("en-IN")}
                    </p>

                    {course.modules.length > 0 && (
                      <div className="mt-4">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCourseId(isExpanded ? null : course.id)
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F5C4D]"
                        >
                          {isExpanded ? "Hide Syllabus" : `${course.modules.length} Modules`}
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                        {isExpanded && (
                          <div className="mt-2.5 space-y-1.5 rounded-xl bg-white p-3 text-xs text-[#4A5E58]">
                            {course.modules.map((mod) => (
                              <p key={mod.id} className="font-medium text-[#11221E]">
                                {mod.moduleOrder}. {mod.title}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-6 flex gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setTrialModalState({
                          open: true,
                          courseId: course.id,
                          isFreeTrial: false,
                        })
                      }
                      className="inline-flex h-10 flex-1 items-center justify-center rounded-full bg-[#0F5C4D] text-xs font-semibold text-white hover:bg-[#0E3B31]"
                    >
                      Enroll Now
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setTrialModalState({
                          open: true,
                          courseId: course.id,
                          isFreeTrial: true,
                        })
                      }
                      className="inline-flex h-10 items-center justify-center rounded-full border border-[#11221E]/20 bg-white px-4 text-xs font-semibold text-[#11221E] hover:bg-[#E6F3EE]"
                    >
                      Trial
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* PORTFOLIO GALLERY */}
          <div id="portfolio" className="mt-16 scroll-mt-20">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <h2 className="font-display text-4xl font-bold text-[#11221E] uppercase">
                Bridal Portfolio
              </h2>
              <div className="flex flex-wrap gap-2">
                {portfolioTabs.map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setPortfolioFilter(category)}
                    className={`h-9 rounded-full px-4 text-xs font-semibold transition ${
                      portfolioFilter === category
                        ? "bg-[#0F5C4D] text-white"
                        : "border border-[#11221E]/15 bg-white text-[#4A5E58] hover:bg-[#F3F8F6]"
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>

            {filteredPortfolio.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-[#11221E]/10 bg-[#F3F8F6] p-8 text-center">
                <p className="text-sm font-semibold text-[#11221E]">
                  No pieces in this category yet.
                </p>
                <button
                  type="button"
                  onClick={() => setPortfolioFilter("All")}
                  className="mt-3 inline-flex h-9 items-center rounded-full bg-[#0F5C4D] px-5 text-xs font-semibold text-white"
                >
                  Show All Works
                </button>
              </div>
            ) : (
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filteredPortfolio.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLightboxItem(item)}
                    className="card-lift group relative overflow-hidden rounded-2xl border border-[#11221E]/10 bg-[#0E3B31] text-left"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden">
                      <img
                        src={safeImageSrc(item.imageUrl)}
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div
                      className="absolute inset-0 flex flex-col justify-end p-5"
                      style={{
                        background:
                          "linear-gradient(to top, rgba(14,59,49,0.9) 10%, rgba(14,59,49,0.12) 60%)",
                      }}
                    >
                      <p className="tabular-nums text-xs font-semibold text-[#CFE7DF]">
                        {item.category} · {item.stitchHours} hrs
                      </p>
                      <h3 className="mt-1 text-base font-bold text-white">{item.title}</h3>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* SECTION 5: MATERIAL STORE SPLIT + GRID */}
        <section id="materials" className="border-t border-[#11221E]/10 py-16 scroll-mt-20">
          <div className="grid items-stretch gap-6 lg:grid-cols-12">
            <div className="overflow-hidden rounded-2xl border border-[#11221E]/10 bg-[#E6F3EE] lg:col-span-5">
              <img
                src="/images/kit-starter.jpg"
                alt="Sarah Ann Aari Starter Kit"
                className="h-full min-h-[280px] w-full object-cover"
              />
            </div>

            <div className="flex flex-col justify-between gap-6 lg:col-span-7">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <h2 className="font-display text-3xl leading-[1.15] font-bold text-[#11221E] sm:text-4xl">
                    Beyond the Frame, Into Your Studio
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-[#4A5E58]">
                    Free Pan-India courier on orders above ₹1,999.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCartOpen(true)}
                  className="inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-full bg-[#0F5C4D] px-5 text-xs font-semibold text-white hover:bg-[#0E3B31]"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  Open Bag ({cartCount})
                </button>
              </div>

              <div className="grid gap-6 sm:grid-cols-2">
                {materials.slice(0, 2).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-2xl bg-[#F3F8F6] p-5"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#0F5C4D]">{item.category}</p>
                      <h3 className="mt-1 text-base font-bold text-[#11221E]">{item.name}</h3>
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <span className="tabular-nums font-display text-2xl font-bold text-[#11221E]">
                        ₹{item.priceInr.toLocaleString("en-IN")}
                      </span>
                      <button
                        type="button"
                        onClick={() => addToCart(item)}
                        className="h-8 rounded-full bg-white px-4 text-xs font-semibold text-[#11221E] border border-[#11221E]/15 hover:bg-[#E6F3EE]"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {materialTabs.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setMaterialFilter(category)}
                  className={`h-9 rounded-full px-4 text-xs font-semibold transition ${
                    materialFilter === category
                      ? "bg-[#0F5C4D] text-white"
                      : "border border-[#11221E]/15 bg-white text-[#4A5E58] hover:bg-[#F3F8F6]"
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#4A5E58]" />
              <input
                value={materialSearch}
                onChange={(e) => setMaterialSearch(e.target.value)}
                placeholder="Search kits, needles..."
                className="h-9 rounded-full border border-[#11221E]/15 bg-white pr-4 pl-8 text-xs text-[#11221E] outline-none focus:border-[#0F5C4D]"
              />
            </div>
          </div>

          {filteredMaterials.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-[#11221E]/10 bg-[#F3F8F6] p-8 text-center">
              <p className="text-sm font-semibold text-[#11221E]">
                No materials match your search.
              </p>
              <button
                type="button"
                onClick={() => {
                  setMaterialFilter("All");
                  setMaterialSearch("");
                }}
                className="mt-3 inline-flex h-9 items-center rounded-full bg-[#0F5C4D] px-5 text-xs font-semibold text-white"
              >
                Reset Store Filters
              </button>
            </div>
          ) : (
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMaterials.map((item) => (
                <div
                  key={item.id}
                  className="card-lift flex flex-col justify-between overflow-hidden rounded-2xl border border-[#11221E]/10 bg-white"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedMaterial(item)}
                    className="text-left"
                  >
                    <div className="aspect-[4/3] overflow-hidden bg-[#F3F8F6]">
                      <img
                        src={safeImageSrc(item.imageUrl)}
                        alt={item.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="p-5">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#4A5E58]">
                        <span className="text-[#0F5C4D]">{item.category}</span>
                        <span className="tabular-nums">
                          {item.stockQty > 0 ? `${item.stockQty} left` : "Out of stock"}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-base font-bold text-[#11221E]">{item.name}</h3>
                    </div>
                  </button>

                  <div className="flex items-center justify-between border-t border-[#11221E]/10 px-5 py-4">
                    <span className="tabular-nums font-display text-2xl font-bold text-[#11221E]">
                      ₹{item.priceInr.toLocaleString("en-IN")}
                    </span>
                    <button
                      type="button"
                      disabled={item.stockQty <= 0}
                      onClick={() => addToCart(item)}
                      className="inline-flex h-9 items-center rounded-full bg-[#0F5C4D] px-4 text-xs font-semibold text-white hover:bg-[#0E3B31] disabled:opacity-40"
                    >
                      Add to Bag
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 6: TRUSTED BY LEARNERS + TUTORIALS */}
        <section id="tutorials" className="border-t border-[#11221E]/10 py-16 scroll-mt-20">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <h2 className="font-display text-3xl leading-[1.15] font-bold text-[#11221E] sm:text-4xl">
              Trusted by Learners Worldwide
            </h2>
            <p className="max-w-sm text-xs leading-relaxed text-[#4A5E58] text-pretty">
              From Kodungaiyur studio benches to live online learners across India.
            </p>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            <div className="flex flex-col justify-between rounded-2xl bg-[#F3F8F6] p-6">
              <p className="font-display tabular-nums text-4xl font-bold text-[#11221E]">
                15–30 MIN
              </p>
              <p className="mt-4 text-xs text-[#4A5E58]">
                Daily practice rhythm for steady chain tension.
              </p>
            </div>

            <a
              href="https://www.youtube.com/@sarahannaaridesigner"
              target="_blank"
              rel="noopener noreferrer"
              className="card-lift flex flex-col justify-between rounded-2xl bg-[#0E3B31] p-6 text-white"
            >
              <div>
                <p className="text-xs font-semibold text-[#CFE7DF] uppercase">
                  YouTube Studio
                </p>
                <p className="font-display mt-2 text-3xl font-bold uppercase">
                  Free Video Library
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-2 text-xs font-semibold">
                <Play className="h-3.5 w-3.5 fill-current" />
                Watch @sarahannaaridesigner
              </span>
            </a>

            <div className="flex flex-col justify-between rounded-2xl bg-[#F3F8F6] p-6">
              <p className="font-display tabular-nums text-4xl font-bold text-[#11221E]">
                40+
              </p>
              <p className="mt-4 text-xs text-[#4A5E58]">
                Traditional bridal stitches taught step by step.
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 7: FREQUENTLY ASKED QUESTIONS (AEO & GEO) */}
        <section id="faq" className="border-t border-[#11221E]/10 py-16 scroll-mt-20">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold text-[#0F5C4D] uppercase">
                Admissions, Kits &amp; Studio Guide
              </p>
              <h2 className="font-display mt-2 text-3xl leading-[1.15] font-bold text-[#11221E] sm:text-4xl">
                Frequently Asked Questions
              </h2>
            </div>
            <p className="max-w-sm text-xs leading-relaxed text-[#4A5E58] text-pretty">
              Direct answers on Chennai studio timings, online classes, courier starter kits, and
              student portal access.
            </p>
          </div>

          <dl className="mt-8 grid gap-4 md:grid-cols-2">
            {STUDIO_FAQS.map((faq) => (
              <div
                key={faq.question}
                className="rounded-2xl border border-[#11221E]/10 bg-[#F3F8F6] p-5"
              >
                <dt className="text-sm font-bold text-[#11221E]">{faq.question}</dt>
                <dd className="mt-2 text-xs leading-relaxed text-[#4A5E58] text-pretty">
                  {faq.answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      {/* CLEAN MINT FOOTER */}
      <footer className="bg-[#E6F3EE] px-4 py-12 text-[#11221E] sm:px-6">
        <div className="mx-auto grid max-w-[1200px] gap-8 sm:grid-cols-4">
          <div className="sm:col-span-1">
            <BrandLogo href="" />
            <p className="font-display mt-2 text-xl font-bold text-[#0F5C4D] uppercase">
              CRAFT BEYOND THREADS
            </p>
            <p className="mt-3 text-xs text-[#4A5E58]">Kodungaiyur, Chennai, Tamil Nadu</p>
          </div>

          <div className="space-y-2 text-xs text-[#4A5E58]">
            <p className="font-bold text-[#11221E] uppercase">Studio</p>
            <a href="#portfolio" className="block hover:text-[#11221E]">
              Portfolio
            </a>
            <a href="#classes" className="block hover:text-[#11221E]">
              Classes
            </a>
            <a href="#materials" className="block hover:text-[#11221E]">
              Material Store
            </a>
            <a href="#faq" className="block hover:text-[#11221E]">
              FAQs
            </a>
          </div>

          <div className="space-y-2 text-xs text-[#4A5E58]">
            <p className="font-bold text-[#11221E] uppercase">WhatsApp</p>
            <a
              href={`https://wa.me/${STUDIO_WHATSAPP.classes}`}
              target="_blank"
              rel="noopener noreferrer"
              className="block hover:text-[#11221E]"
            >
              Classes: {STUDIO_WHATSAPP.classesDisplay}
            </a>
            <a
              href={`https://wa.me/${STUDIO_WHATSAPP.materials}`}
              target="_blank"
              rel="noopener noreferrer"
              className="block hover:text-[#11221E]"
            >
              Store: {STUDIO_WHATSAPP.materialsDisplay}
            </a>
          </div>

          <div className="space-y-2 text-xs text-[#4A5E58]">
            <p className="font-bold text-[#11221E] uppercase">Account &amp; Social</p>
            <Link href="/portal" className="block hover:text-[#11221E]">
              Student Portal
            </Link>
            <Link href="/admin" className="block hover:text-[#11221E]">
              Instructor Admin
            </Link>
            <a
              href="https://www.instagram.com/sarah_ann_aari_designer/"
              target="_blank"
              rel="noopener noreferrer"
              className="block hover:text-[#11221E]"
            >
              Instagram
            </a>
          </div>
        </div>
      </footer>

      {/* MATERIAL QUICK-VIEW MODAL */}
      {selectedMaterial && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#11221E]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedMaterial(null);
          }}
        >
          <div className="relative grid max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-2xl border border-[#11221E]/10 bg-white shadow-xl md:grid-cols-2">
            <button
              type="button"
              onClick={() => setSelectedMaterial(null)}
              aria-label="Close material preview"
              className="absolute top-3 right-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#11221E] shadow"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="bg-[#F3F8F6]">
              <img
                src={safeImageSrc(selectedMaterial.imageUrl)}
                alt={selectedMaterial.name}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex flex-col justify-between p-6">
              <div>
                <p className="tabular-nums text-xs font-bold text-[#0F5C4D] uppercase">
                  {selectedMaterial.category} · {selectedMaterial.courierWeightGrams}g
                </p>
                <h3 className="font-display mt-2 text-2xl leading-snug font-bold text-[#11221E]">
                  {selectedMaterial.name}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#4A5E58] text-pretty">
                  {selectedMaterial.description}
                </p>
                <div className="mt-4 flex items-baseline gap-2.5">
                  <span className="tabular-nums font-display text-3xl font-bold text-[#11221E]">
                    ₹{selectedMaterial.priceInr.toLocaleString("en-IN")}
                  </span>
                  {selectedMaterial.compareAtInr && (
                    <span className="tabular-nums text-xs text-[#4A5E58] line-through">
                      ₹{selectedMaterial.compareAtInr.toLocaleString("en-IN")}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={selectedMaterial.stockQty <= 0}
                onClick={() => {
                  addToCart(selectedMaterial);
                  setSelectedMaterial(null);
                }}
                className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#0F5C4D] text-xs font-semibold text-white hover:bg-[#0E3B31] disabled:opacity-40"
              >
                <ShoppingBag className="h-4 w-4" />
                {selectedMaterial.stockQty > 0 ? "Add to Bag" : "Out of Stock"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PORTFOLIO LIGHTBOX */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#11221E]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxItem(null);
          }}
        >
          <div className="relative grid max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-2xl border border-[#11221E]/10 bg-white shadow-xl md:grid-cols-2">
            <button
              type="button"
              onClick={() => setLightboxItem(null)}
              aria-label="Close lightbox"
              className="absolute top-3 right-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#11221E] shadow"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="bg-[#0E3B31]">
              <img
                src={safeImageSrc(lightboxItem.imageUrl)}
                alt={lightboxItem.title}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex flex-col justify-between p-6">
              <div>
                <p className="tabular-nums text-xs font-bold text-[#0F5C4D] uppercase">
                  {lightboxItem.category} · {lightboxItem.stitchHours} Craft Hours
                </p>
                <h3 className="font-display mt-2 text-2xl leading-snug font-bold text-[#11221E]">
                  {lightboxItem.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#4A5E58] text-pretty">
                  {lightboxItem.craftNotes}
                </p>
              </div>
              <div className="mt-6 space-y-2.5">
                <a
                  href={buildPortfolioWhatsAppUrl(lightboxItem.title)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#0F5C4D] text-xs font-semibold text-white hover:bg-[#0E3B31]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Consult on WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setLightboxItem(null);
                    setTrialModalState({ open: true, courseId: null, isFreeTrial: true });
                  }}
                  className="inline-flex h-10 w-full items-center justify-center rounded-full border border-[#11221E]/20 text-xs font-semibold text-[#11221E] hover:bg-[#F3F8F6]"
                >
                  Book Free Trial
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <EnrollmentModal
        open={trialModalState.open}
        onClose={() => setTrialModalState((prev) => ({ ...prev, open: false }))}
        courses={courses}
        slots={slots}
        initialCourseId={trialModalState.courseId}
        initialFreeTrial={trialModalState.isFreeTrial}
        defaultEmail={user?.email ?? ""}
        defaultName={user?.fullName ?? ""}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={updateCartQty}
        onRemoveItem={removeFromCart}
        onClearCart={() => setCart([])}
        defaultEmail={user?.email ?? ""}
        defaultName={user?.fullName ?? ""}
      />
    </>
  );
}
