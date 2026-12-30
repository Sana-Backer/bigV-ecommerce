"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ProductGrid from "@/app/products/components/ProductGrid";
import { searchProductsApi, extractQueryFromPageUrl } from "@/services/productsApi";
import { addToCartApi } from "@/services/cartApi";
import { toast } from "react-hot-toast";
import { Search, CheckCircle2, ChevronLeft, ChevronRight, X } from "lucide-react";

function SearchResultsContent() {
  const searchParams = useSearchParams();
  const query = searchParams.get("q") || "";

  const [isLoading, setIsLoading] = useState(false);
  const [products, setProducts] = useState([]);
  const [nextPageUrl, setNextPageUrl] = useState(null);
  const [prevPageUrl, setPrevPageUrl] = useState(null);
  const [totalCount, setTotalCount] = useState(0);
  const [pageState, setPageState] = useState({ query, rawQuery: "" });
  const activeRawQuery = pageState.query === query ? pageState.rawQuery : "";

  useEffect(() => {
    const fetchSearchResults = async () => {
      if (!query.trim()) {
        setProducts([]);
        setNextPageUrl(null);
        setPrevPageUrl(null);
        setTotalCount(0);
        return;
      }

      setIsLoading(true);
      try {
        const res = await searchProductsApi(query, activeRawQuery);
        if (res && res.status === 200) {
          const rawProducts = res.data?.data || res.data || [];
          setNextPageUrl(res.data?.next || null);
          setPrevPageUrl(res.data?.previous || null);
          setTotalCount(typeof res.data?.count === "number" ? res.data.count : rawProducts.length);
          const formattedProducts = rawProducts.map(p => ({
            ...p,
            category: typeof p.category === 'object' ? p.category?.name?.toLowerCase() : p.category?.toLowerCase() || 'other',
            image: p.primary_image || p.image
          }));
          setProducts(formattedProducts);
        } else {
          setProducts([]);
          setNextPageUrl(null);
          setPrevPageUrl(null);
          setTotalCount(0);
        }
      } catch (err) {
        console.error("Failed to fetch search results", err);
        setProducts([]);
        setNextPageUrl(null);
        setPrevPageUrl(null);
        setTotalCount(0);
      } finally {
        setIsLoading(false);
      }
    };

    fetchSearchResults();
  }, [query, activeRawQuery]);

  const handleApiPageLink = (pageUrl) => {
    if (!pageUrl || isLoading) return;
    setPageState({ query, rawQuery: extractQueryFromPageUrl(pageUrl) });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleAddToCart = async (product) => {
    if (!product) return;

    try {
      const payload = {
        product_id: product.id,
        quantity: 1,
      };
      if (product.default_variant_id || product.variant_id) {
        payload.variant_id = product.default_variant_id || product.variant_id;
      }

      const res = await addToCartApi(payload);

      if (res?.response || res?.isAxiosError || (res?.status && res.status >= 400)) {
        const errorData = res?.response?.data || res?.data;
        const errMsg = errorData?.errors?.detail || errorData?.message || errorData?.detail || "Failed to add to cart";
        toast.error(errMsg, {
          style: {
            background: "#2d3150",
            color: "#fff",
            borderRadius: "12px",
          },
        });
        return;
      }

      if (res.status === 201 || res.status === 200) {
        window.dispatchEvent(new Event("cartUpdated"));

        toast.custom((t) => (
          <div
            className={`${t.visible ? 'animate-enter' : 'animate-leave'
              } max-w-sm w-full bg-[#2d3150] shadow-2xl rounded-xl pointer-events-auto flex ring-1 ring-black/10 overflow-hidden cursor-pointer`}
            onClick={() => {
              toast.dismiss(t.id);
              window.dispatchEvent(new Event("openCart"));
            }}
          >
            <div className="flex-1 w-0 p-4">
              <div className="flex items-start">
                <div className="flex-shrink-0 pt-0.5">
                  <CheckCircle2 className="h-10 w-10 text-[#c0a888]" strokeWidth={1.5} />
                </div>
                <div className="ml-3 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-white uppercase tracking-wider">
                      Added to Bag
                    </p>
                    <span className="text-[11px] text-[#c0a888] font-medium underline ml-2">
                      View Cart
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-gray-300 truncate">
                    {product.name}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex border-l border-white/10">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  toast.dismiss(t.id);
                }}
                className="w-full border border-transparent rounded-none rounded-r-xl p-4 flex items-center justify-center text-sm font-medium text-gray-400 hover:text-white hover:bg-white/5 transition-colors focus:outline-none"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        ), { duration: 3000 });
      } else {
        toast.error("Failed to add to cart");
      }
    } catch (err) {
      console.error("Error adding to cart:", err);
      toast.error("Something went wrong while adding to cart");
    }
  };

  return (
    <>
      <div className="mb-12">
        <h1 className="text-3xl md:text-5xl font-serif text-[#2C332E] mb-4">
          Search Results
        </h1>
        <p className="text-[#5A635B] text-lg font-medium">
          {query.trim() ? (
            <>Showing results for <span className="text-black font-bold">"{query}"</span></>
          ) : (
            "Please enter a search term above."
          )}
        </p>
      </div>

      {query.trim() && !isLoading && products.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <Search className="w-16 h-16 text-gray-300 mb-6" />
          <h2 className="text-2xl font-serif text-[#2C332E] mb-2">No products found</h2>
          <p className="text-[#5A635B]">
            We couldn't find anything matching "{query}". Try adjusting your search.
          </p>
        </div>
      ) : (
        <div className="w-full">
          <ProductGrid
            products={products}
            isLoading={isLoading}
            onAddToCart={handleAddToCart}
          />
          {(prevPageUrl || nextPageUrl) && (
            <div className="mt-8 pt-6 border-t border-[#2d3150]/10 flex items-center justify-between gap-4">
              <p className="text-xs md:text-sm font-medium text-[#5A635B]">
                Total {totalCount} results
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleApiPageLink(prevPageUrl)}
                  disabled={!prevPageUrl || isLoading}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-full border border-[#2d3150]/20 bg-white text-xs font-semibold text-[#2d3150] hover:bg-[#2d3150] hover:text-white disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleApiPageLink(nextPageUrl)}
                  disabled={!nextPageUrl || isLoading}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-full border border-[#2d3150]/20 bg-white text-xs font-semibold text-[#2d3150] hover:bg-[#2d3150] hover:text-white disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}

export default function SearchResultsPage() {
  return (
    <div className="min-h-screen flex flex-col selection:bg-[#2d3150] selection:text-white bg-[#FCFAF7]">
      <Navbar theme="dark" />

      <main className="flex-1 max-w-[1400px] w-full mx-auto px-6 lg:px-10 py-12 md:py-24 mt-20">
        <Suspense fallback={<div className="flex justify-center items-center py-24 text-gray-500">Loading search results...</div>}>
          <SearchResultsContent />
        </Suspense>
      </main>

      <Footer />
    </div>
  );
}
