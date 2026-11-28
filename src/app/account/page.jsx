"use client";
import React, { useState, useEffect, useRef, Suspense } from "react";
import { getMeApi } from "@/services/auth";
import { Loader2, User, MapPin, Package, LogOut, ChevronRight, ChevronLeft, Shield } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import ProfileTab from "./components/ProfileTab";
import AddressTab from "./components/AddressTab";
import OrdersTab from "./components/OrdersTab";
import SecurityTab from "./components/SecurityTab";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import LogoutConfirmModal from "@/components/LogoutConfirmModal";

function AccountPageContent() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("profile");
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const tabsRef = useRef(null);

  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  useEffect(() => {
    if (tabParam) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  useEffect(() => {
    fetchUser();
  }, []);

  const checkScroll = () => {
    if (!tabsRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = tabsRef.current;
    setCanScrollLeft(scrollLeft > 10);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
  };

  useEffect(() => {
    checkScroll();
    window.addEventListener("resize", checkScroll);
    return () => window.removeEventListener("resize", checkScroll);
  }, [user]);

  // Scroll active tab into view on mobile
  useEffect(() => {
    if (tabsRef.current) {
      const activeEl = tabsRef.current.querySelector('[data-active="true"]');
      if (activeEl) {
        activeEl.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
      }
    }
    setTimeout(checkScroll, 350);
  }, [activeTab]);

  const scrollTabs = (direction) => {
    if (!tabsRef.current) return;
    const offset = direction === "left" ? -180 : 180;
    tabsRef.current.scrollBy({ left: offset, behavior: "smooth" });
    setTimeout(checkScroll, 300);
  };

  const fetchUser = async () => {
    try {
      setLoading(true);
      const res = await getMeApi();
      if (res.status === 200) {
        setUser(res.data?.data || res.data);
      } else {
        router.push("/login");
      }
    } catch (err) {
      console.error("Error fetching user", err);
      router.push("/login");
    } finally {
      setLoading(false);
    }
  };

  const confirmLogout = () => {
    setIsLoggingOut(true);
    localStorage.removeItem("customerToken");
    localStorage.removeItem("customerUser");
    localStorage.removeItem("customerRefreshToken");
    window.dispatchEvent(new Event("storage"));
    window.location.href = "/";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F4F0] flex justify-center items-center">
        <Loader2 className="animate-spin text-[#2C332E]" size={48} />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#F5F4F0] font-sans pb-20">
      <Navbar theme="light" />
      <div className="max-w-[1400px] mx-auto px-6 lg:px-10 pt-32 md:pt-36 lg:pt-40">

        {/* Page Header */}
        <div className="mb-8 md:mb-10">
          <h1 className="text-3xl md:text-4xl font-serif text-[#2C332E] mb-2">My Account</h1>
          <p className="text-[#5A635B]">Welcome back, {user.first_name || user.email}!</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10">

          {/* Sidebar / Scrollable Tabs */}
          <div className="relative md:col-span-3">
            {/* Mobile Scroll Left Arrow */}
            {canScrollLeft && (
              <div className="md:hidden absolute left-0 top-0 bottom-4 flex items-center pl-0.5 z-20">
                <div className="absolute left-0 top-0 bottom-4 w-10 bg-gradient-to-r from-[#F5F4F0] via-[#F5F4F0]/80 to-transparent pointer-events-none" />
                <button
                  type="button"
                  onClick={() => scrollTabs("left")}
                  className="relative z-10 w-7 h-7 rounded-full bg-[#2C332E] text-white shadow-md flex items-center justify-center transition-all active:scale-90 hover:bg-black"
                  aria-label="Scroll tabs left"
                >
                  <ChevronLeft size={16} />
                </button>
              </div>
            )}

            {/* Scrollable Tabs */}
            <div
              ref={tabsRef}
              onScroll={checkScroll}
              className="flex md:flex-col gap-2 overflow-x-auto pb-4 md:pb-0 scroll-smooth snap-x [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] px-1"
            >
              <button
                data-active={activeTab === "profile"}
                onClick={() => setActiveTab("profile")}
                className={`shrink-0 md:w-full flex items-center gap-3 px-5 py-3 md:py-4 rounded-2xl transition-all font-bold text-left snap-start cursor-pointer ${activeTab === "profile"
                  ? "bg-[#2C332E] text-white shadow-lg"
                  : "text-[#5A635B] hover:bg-white hover:shadow-sm"
                  }`}
              >
                <User size={20} className="shrink-0" />
                <span className="whitespace-nowrap">Profile Details</span>
              </button>
              <button
                data-active={activeTab === "addresses"}
                onClick={() => setActiveTab("addresses")}
                className={`shrink-0 md:w-full flex items-center gap-3 px-5 py-3 md:py-4 rounded-2xl transition-all font-bold text-left snap-start cursor-pointer ${activeTab === "addresses"
                  ? "bg-[#2C332E] text-white shadow-lg"
                  : "text-[#5A635B] hover:bg-white hover:shadow-sm"
                  }`}
              >
                <MapPin size={20} className="shrink-0" />
                <span className="whitespace-nowrap">Saved Addresses</span>
              </button>
              <button
                data-active={activeTab === "orders"}
                onClick={() => setActiveTab("orders")}
                className={`shrink-0 md:w-full flex items-center gap-3 px-5 py-3 md:py-4 rounded-2xl transition-all font-bold text-left snap-start cursor-pointer ${activeTab === "orders"
                  ? "bg-[#2C332E] text-white shadow-lg"
                  : "text-[#5A635B] hover:bg-white hover:shadow-sm"
                  }`}
              >
                <Package size={20} className="shrink-0" />
                <span className="whitespace-nowrap">Order History</span>
              </button>
              <button
                data-active={activeTab === "security"}
                onClick={() => setActiveTab("security")}
                className={`shrink-0 md:w-full flex items-center gap-3 px-5 py-3 md:py-4 rounded-2xl transition-all font-bold text-left snap-start cursor-pointer ${activeTab === "security"
                  ? "bg-[#2C332E] text-white shadow-lg"
                  : "text-[#5A635B] hover:bg-white hover:shadow-sm"
                  }`}
              >
                <Shield size={20} className="shrink-0" />
                <span className="whitespace-nowrap">Security</span>
              </button>

              <div className="md:pt-6 md:mt-6 md:border-t border-[#E6E4DD] shrink-0">
                <button
                  type="button"
                  onClick={() => setIsLogoutModalOpen(true)}
                  className="shrink-0 md:w-full flex items-center gap-3 px-5 py-3 md:py-4 rounded-2xl transition-all font-bold text-left text-rose-500 hover:bg-rose-50 snap-start cursor-pointer"
                >
                  <LogOut size={20} className="shrink-0" />
                  <span className="whitespace-nowrap">Sign Out</span>
                </button>
              </div>
            </div>

            {/* Mobile Scroll Right Arrow */}
            {canScrollRight && (
              <div className="md:hidden absolute right-0 top-0 bottom-4 flex items-center pr-0.5 z-20">
                <div className="absolute right-0 top-0 bottom-4 w-12 bg-gradient-to-l from-[#F5F4F0] via-[#F5F4F0]/80 to-transparent pointer-events-none" />
                <button
                  type="button"
                  onClick={() => scrollTabs("right")}
                  className="relative z-10 w-7 h-7 rounded-full bg-[#2C332E] text-white shadow-md flex items-center justify-center transition-all active:scale-90 hover:bg-black"
                  aria-label="Scroll tabs right"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>

          {/* Main Content Area */}
          <div className="md:col-span-9">
            {activeTab === "profile" && <ProfileTab user={user} fetchUser={fetchUser} />}
            {activeTab === "addresses" && <AddressTab />}
            {activeTab === "orders" && <OrdersTab />}
            {activeTab === "security" && <SecurityTab />}
          </div>

        </div>
      </div>

      {/* Logout Confirmation Modal */}
      <LogoutConfirmModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        onConfirm={confirmLogout}
        isLoading={isLoggingOut}
      />
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#F5F4F0] flex justify-center items-center">
        <Loader2 className="animate-spin text-[#2C332E]" size={48} />
      </div>
    }>
      <AccountPageContent />
    </Suspense>
  );
}
