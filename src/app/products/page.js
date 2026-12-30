"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import ProductHero from "./components/ProductHero";
import ProductLayout from "./components/ProductLayout";
import SidebarFilter from "./components/SidebarFilter";
import ProductGrid from "./components/ProductGrid";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { getProductsApi, getFeaturedProductsApi, getProductFilterOptionsApi, extractQueryFromPageUrl } from "@/services/productsApi";
import { getCategoriesApi } from "@/services/categoryApi";
import { addToCartApi } from "@/services/cartApi";

import { toast } from "react-hot-toast";
import { CheckCircle2, ChevronLeft, ChevronRight, X } from "lucide-react";

function ProductsContent() {
  const [isLoading, setIsLoading] = useState(false);
  const [products, setProducts] = useState([]);
  const [categoriesList, setCategoriesList] = useState([]);

  const searchParams = useSearchParams();
  const initialCategory = searchParams.get('category') || "";

  // Filter States
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedBrand, setSelectedBrand] = useState("");
  const [priceRange, setPriceRange] = useState([0, 1000]);
  const [sortBy, setSortBy] = useState(""); // default sort from backend if empty

  const [brands, setBrands] = useState([]);
  const [sortOptions, setSortOptions] = useState([]);
  const [nextPageUrl, setNextPageUrl] = useState(null);
  const [prevPageUrl, setPrevPageUrl] = useState(null);
  const [totalCount, setTotalCount] = useState(0);

  const filterKey = `${selectedCategory}|${selectedBrand}|${sortBy}`;
  const [pageState, setPageState] = useState({ filterKey, query: null });
  const activePageQuery = pageState.filterKey === filterKey ? pageState.query : null;

  // Fetch categories on mount
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await getCategoriesApi();
        if (res.status === 200) {
          const apiCats = res.data?.data || res.data || [];
          setCategoriesList(apiCats.map(c => c.name.toLowerCase()));
        }
      } catch (err) {
        console.error("Failed to fetch categories", err);
      }
    };
    fetchCategories();
  }, []);

  // Fetch products and filters when filters or active API page change
  useEffect(() => {
    const fetchProductsPage = async () => {
      setIsLoading(true);
      try {
        const filterParams = new URLSearchParams();
        if (selectedCategory) filterParams.append('category', selectedCategory.replace(/ /g, '-'));
        if (selectedBrand) filterParams.append('brand', selectedBrand);
        if (sortBy) filterParams.append('ordering', sortBy);

        const filterQueryStr = filterParams.toString();
        const queryStr = activePageQuery !== null ? activePageQuery : filterQueryStr;

        // 1. Fetch filter options on filter load
        if (activePageQuery === null) {
          try {
            const filterRes = await getProductFilterOptionsApi(filterQueryStr);
            if (filterRes.status === 200) {
              const data = filterRes.data?.data || filterRes.data;
              if (data.brands) setBrands(data.brands);
              if (data.sort_options) setSortOptions(data.sort_options);
            }
          } catch (err) {
            console.error("Failed to fetch filters", err);
          }
        }

        // 2. Fetch products using API pagination
        let res = await getProductsApi(queryStr);
        if (res.status === 200) {
          const rawProducts = res.data?.data?.results || res.data?.data || [];
          const nextUrl = res.data?.next || null;
          const prevUrl = res.data?.previous || null;
          const count = typeof res.data?.count === "number" ? res.data.count : rawProducts.length;

          setNextPageUrl(nextUrl);
          setPrevPageUrl(prevUrl);
          setTotalCount(count);

          const formattedProducts = rawProducts.map(p => ({
            ...p,
            category: typeof p.category === 'object' ? p.category?.name?.toLowerCase() : p.category?.toLowerCase() || 'other',
            image: p.primary_image || p.image
          }));

          // If sort by featured is selected, show only featured products
          if (sortBy === 'featured') {
            try {
              const featRes = await getFeaturedProductsApi();
              if (featRes.status === 200) {
                const featRaw = featRes.data?.data?.results || featRes.data?.data || [];
                let featFormatted = featRaw.map(p => ({
                  ...p,
                  category: 'featured',
                  image: p.primary_image || p.image
                }));

                if (selectedCategory) {
                  featFormatted = featFormatted.filter(p => p.category_name?.toLowerCase() === selectedCategory.toLowerCase() || (p.category && p.category.toLowerCase() === selectedCategory.toLowerCase()));
                }
                if (selectedBrand) {
                  featFormatted = featFormatted.filter(p => p.brand?.name === selectedBrand || p.brand === selectedBrand);
                }

                setNextPageUrl(null);
                setPrevPageUrl(null);
                setTotalCount(featFormatted.length);
                setProducts(featFormatted);
                return;
              }
            } catch (featErr) {
              console.error("Failed to fetch featured products", featErr);
            }
            setNextPageUrl(null);
            setPrevPageUrl(null);
            setTotalCount(0);
            setProducts([]);
            return;
          }

          // If no filters are applied on page 1, optionally fetch and prepend featured products
          if (!prevUrl && !selectedCategory && !selectedBrand && !sortBy) {
            try {
              const featRes = await getFeaturedProductsApi();
              if (featRes.status === 200) {
                const featRaw = featRes.data?.data?.results || featRes.data?.data || [];
                const featFormatted = featRaw.map(p => ({
                  ...p,
                  category: 'featured',
                  image: p.primary_image || p.image
                }));
                setProducts([...featFormatted, ...formattedProducts]);
                return;
              }
            } catch (featErr) {
              console.error("Failed to fetch featured products", featErr);
            }
          }

          setProducts(formattedProducts);
        }
      } catch (err) {
        console.error("Failed to fetch products", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchProductsPage();
  }, [selectedCategory, selectedBrand, sortBy, activePageQuery]);

  const handleApiPageLink = (pageUrl) => {
    if (!pageUrl || isLoading) return;
    setPageState({ filterKey, query: extractQueryFromPageUrl(pageUrl) });
    window.scrollTo({ top: 360, behavior: "smooth" });
  };

  // Real Cart Add handler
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
    <div className="min-h-screen flex flex-col selection:bg-[#2d3150] selection:text-white">
      <Navbar />
      {/* Main Product Hero section */}
      <ProductHero category={selectedCategory} />

      {/* Product list section wrapper */}
      <ProductLayout
        sidebar={
          <SidebarFilter
            categories={categoriesList.length > 0 ? categoriesList : ["beauty care", "kitchen essential", "powders"]}
            selectedCategory={selectedCategory}
            setSelectedCategory={setSelectedCategory}
            brands={brands}
            selectedBrand={selectedBrand}
            setSelectedBrand={setSelectedBrand}
            sortOptions={sortOptions}
            sortBy={sortBy}
            setSortBy={setSortBy}
            priceRange={priceRange}
            setPriceRange={setPriceRange}
          />
        }
      >


        {/* Product Card grid layout */}
        <ProductGrid
          products={products}
          isLoading={isLoading}
          onAddToCart={handleAddToCart}
        />

        {(prevPageUrl || nextPageUrl) && (
          <div className="mt-8 pt-6 border-t border-[#2d3150]/10 flex items-center justify-between gap-4">
            <p className="text-xs md:text-sm font-medium text-[#5A635B]">
              Total {totalCount} products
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
      </ProductLayout>

      {/* Spacer to create a clean white gap before the footer (matches about-us layout) */}
      <div className="w-full h-12 md:h-20 bg-[#f1f0ee]  relative z-10"></div>

      <Footer />
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f1f0ee]" />}>
      <ProductsContent />
    </Suspense>
  );
}
