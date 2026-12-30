"use client";

import Image from "next/image";
import { useRef, useState, useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const PicksForYou = () => {
  const desktopSectionRef = useRef(null);
  const [activeMobileIndex, setActiveMobileIndex] = useState(0);

  // Desktop GSAP Scroll Animation using official useGSAP hook and matchMedia
  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(min-width: 768px)", () => {
        const points = {
          enter: { x: 980, y: 112, rotate: 18 },
          right: { x: 610, y: 78, rotate: 14 },
          center: { x: 0, y: 0, rotate: 0 },
          left: { x: -610, y: 78, rotate: -14 },
          exit: { x: -980, y: 112, rotate: -18 },
        };

        gsap.set(".desktop-pick-card", {
          xPercent: -50,
          yPercent: -50,
          x: points.enter.x,
          y: points.enter.y,
          rotate: points.enter.rotate,
          scale: 0.96,
          opacity: 0,
          transformOrigin: "50% 50%",
        });

        // Background title reveal
        gsap.fromTo(
          ".desktop-pick-title",
          {
            opacity: 0,
            scale: 0.8,
            y: 50,
            filter: "blur(10px)",
          },
          {
            opacity: 1,
            scale: 1,
            y: 0,
            filter: "blur(0px)",
            duration: 1.4,
            ease: "power3.out",
            scrollTrigger: {
              trigger: desktopSectionRef.current,
              start: "top 75%",
              toggleActions: "play none none reverse",
            },
          }
        );

        // Scrubbed Card Timeline across the section
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: desktopSectionRef.current,
            start: "top top",
            end: "bottom bottom",
            scrub: 1.2,
            invalidateOnRefresh: true,
            fastScrollEnd: true,
          },
        });

        tl.to({}, { duration: 0 }, 0)
          .to(
            ".card-1",
            {
              keyframes: [
                { ...points.right, opacity: 1, scale: 0.98, duration: 1.0, ease: "sine.out" },
                { ...points.center, opacity: 1, scale: 1, duration: 1.4, ease: "sine.inOut" },
                { ...points.left, opacity: 1, scale: 0.98, duration: 1.0, ease: "sine.inOut" },
                { ...points.exit, opacity: 0, scale: 0.94, duration: 1.0, ease: "sine.in" },
              ],
              duration: 4.4,
              ease: "none",
            },
            0
          )
          .to(
            ".card-2",
            {
              keyframes: [
                { ...points.right, opacity: 1, scale: 0.98, duration: 1.0, ease: "sine.out" },
                { ...points.center, opacity: 1, scale: 1.01, duration: 1.4, ease: "sine.inOut" },
                { ...points.left, opacity: 1, scale: 0.98, duration: 1.0, ease: "sine.inOut" },
                { ...points.exit, opacity: 0, scale: 0.94, duration: 1.0, ease: "sine.in" },
              ],
              duration: 4.4,
              ease: "none",
            },
            1.4
          )
          .to(
            ".card-3",
            {
              keyframes: [
                { ...points.right, opacity: 1, scale: 0.98, duration: 1.0, ease: "sine.out" },
                { ...points.center, opacity: 1, scale: 1.01, duration: 1.4, ease: "sine.inOut" },
                { ...points.left, opacity: 1, scale: 0.98, duration: 1.0, ease: "sine.inOut" },
                { ...points.exit, opacity: 0, scale: 0.94, duration: 1.0, ease: "sine.in" },
              ],
              duration: 4.4,
              ease: "none",
            },
            2.8
          );
      });

      // Synchronize ScrollTrigger after DOM hydration, image loading & font settling
      const refreshTriggers = () => {
        ScrollTrigger.refresh();
      };

      const rafId = requestAnimationFrame(refreshTriggers);
      const timer1 = setTimeout(refreshTriggers, 200);
      const timer2 = setTimeout(refreshTriggers, 600);
      const timer3 = setTimeout(refreshTriggers, 1500);

      if (typeof document !== "undefined" && document.fonts?.ready) {
        document.fonts.ready.then(refreshTriggers).catch(() => {});
      }

      if (typeof window !== "undefined") {
        if (document.readyState === "complete") {
          refreshTriggers();
        } else {
          window.addEventListener("load", refreshTriggers, { once: true });
        }
      }

      return () => {
        cancelAnimationFrame(rafId);
        clearTimeout(timer1);
        clearTimeout(timer2);
        clearTimeout(timer3);
        if (typeof window !== "undefined") {
          window.removeEventListener("load", refreshTriggers);
        }
      };
    },
    { scope: desktopSectionRef }
  );

  const handleMobileScroll = (e) => {
    const el = e.currentTarget;
    const cardWidth = el.offsetWidth * 0.75;
    const index = Math.round(el.scrollLeft / cardWidth);
    setActiveMobileIndex(Math.min(Math.max(index, 0), 2));
  };

  return (
    <>
      {/* ======================================================== */}
      {/* MOBILE EXPERIENCE (< 768px): Native, Clean Touch Showcase */}
      {/* ======================================================== */}
      <section className="md:hidden py-10 bg-[#FAF9F5] border-y border-[#ECE8DC]">
        {/* Title */}
        <div className="text-center px-4 mb-6">
          <p className="text-[10px] font-bold tracking-[0.28em] text-[#8C968D] uppercase mb-1.5">
            Curated For You
          </p>
          <h2 className="text-3xl font-bold uppercase tracking-tight text-[#2d3150] leading-none">
            PURE PICKS FOR YOU
          </h2>
        </div>

        {/* Swipeable Product Cards Track */}
        <div
          onScroll={handleMobileScroll}
          className="flex gap-4 overflow-x-auto snap-x snap-mandatory px-6 pb-4 pt-1 no-scrollbar"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {/* Card 1 */}
          <div className="w-[75vw] max-w-[270px] aspect-[4/5] rounded-3xl overflow-hidden bg-white shadow-[0_12px_35px_rgba(45,49,80,0.12)] shrink-0 snap-center relative border border-black/5">
            <Image
              src="/home/highlight1.png"
              alt="Curated pick 1"
              fill
              priority
              sizes="270px"
              className="object-cover"
            />
          </div>

          {/* Card 2 */}
          <div className="w-[75vw] max-w-[270px] aspect-[4/5] rounded-3xl overflow-hidden bg-white shadow-[0_12px_35px_rgba(45,49,80,0.12)] shrink-0 snap-center relative border border-black/5">
            <Image
              src="/home/highlight2.png"
              alt="Curated pick 2"
              fill
              priority
              sizes="270px"
              className="object-cover"
            />
          </div>

          {/* Card 3 */}
          <div className="w-[75vw] max-w-[270px] aspect-[4/5] rounded-3xl overflow-hidden bg-white shadow-[0_12px_35px_rgba(45,49,80,0.12)] shrink-0 snap-center relative border border-black/5">
            <Image
              src="/home/highlight3.png"
              alt="Curated pick 3"
              fill
              sizes="270px"
              className="object-cover"
            />
          </div>
        </div>

        {/* Carousel Pagination Indicator Dots */}
        <div className="flex justify-center items-center gap-1.5 mt-3">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                activeMobileIndex === idx ? "w-6 bg-[#2d3150]" : "w-1.5 bg-[#D5D3C8]"
              }`}
            />
          ))}
        </div>
      </section>

      {/* ======================================================== */}
      {/* DESKTOP EXPERIENCE (>= 768px): Full-Screen GSAP Scroll   */}
      {/* ======================================================== */}
      <section
        ref={desktopSectionRef}
        className="hidden md:block relative h-[600vh]"
      >
        <div className="sticky top-0 flex h-screen min-h-[580px] items-center justify-center overflow-hidden">
          {/* Background Typography: responsive clamp so it fits cleanly on all viewports without clipping */}
          <div className="absolute inset-0 z-0 flex items-center justify-center overflow-hidden px-4 pointer-events-none select-none">
            <h2
              className="
                desktop-pick-title
                max-w-full
                text-center
                text-[clamp(3.8rem,7.5vw,9rem)]
                font-bold
                uppercase
                leading-[0.92]
                tracking-normal
                text-[#2d3150]
              "
            >
              PURE PICKS <br />
              FOR YOU
            </h2>
          </div>

          {/* Card 1 */}
          <div
            className="
              desktop-pick-card
              card-1
              absolute
              left-1/2
              top-1/2
              z-20
              aspect-[127/180]
              w-[17rem] md:w-[19rem] lg:w-[22rem] xl:w-[25rem]
              max-h-[56vh]
              rounded-2xl
              overflow-hidden
              bg-white
              shadow-[0_24px_70px_rgba(45,49,80,0.16)]
            "
          >
            <Image
              src="/home/highlight1.png"
              alt="Skincare cleanser pick"
              fill
              priority
              sizes="(max-width: 1024px) 304px, 400px"
              className="object-cover"
              onLoad={() => ScrollTrigger.refresh()}
            />
          </div>

          {/* Card 2 */}
          <div
            className="
              desktop-pick-card
              card-2
              absolute
              left-1/2
              top-1/2
              z-30
              aspect-[127/180]
              w-[17rem] md:w-[19rem] lg:w-[22rem] xl:w-[25rem]
              max-h-[56vh]
              rounded-2xl
              overflow-hidden
              bg-white
              shadow-[0_24px_70px_rgba(45,49,80,0.16)]
            "
          >
            <Image
              src="/home/highlight2.png"
              alt="Foam cleanser pick"
              fill
              priority
              sizes="(max-width: 1024px) 304px, 400px"
              className="object-cover"
              onLoad={() => ScrollTrigger.refresh()}
            />
          </div>

          {/* Card 3 */}
          <div
            className="
              desktop-pick-card
              card-3
              absolute
              left-1/2
              top-1/2
              z-10
              aspect-[127/180]
              w-[17rem] md:w-[19rem] lg:w-[22rem] xl:w-[25rem]
              max-h-[56vh]
              rounded-2xl
              overflow-hidden
              bg-white
              shadow-[0_24px_70px_rgba(45,49,80,0.16)]
            "
          >
            <Image
              src="/home/highlight3.png"
              alt="Sunscreen pick"
              fill
              sizes="(max-width: 1024px) 304px, 400px"
              className="object-cover"
              onLoad={() => ScrollTrigger.refresh()}
            />
          </div>
        </div>
      </section>
    </>
  );
};

export default PicksForYou;
