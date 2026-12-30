"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Plus,
  Search,
  Filter,
  Edit,
  Trash2,
  Eye,
  ShoppingBag,
  Layers,
  CheckCircle,
  AlertCircle,
  ArrowLeft,
  Upload,
  X,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Info,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import { addProductApi, getProductsApi, getProductDetailApi, updateProductApi, addProductImageApi, addProductVariantApi, updateProductVariantApi, getProductVariantsApi, deleteProductVariantApi, deleteProductImageApi, deleteProductApi, importCatalogApi, extractQueryFromPageUrl } from "@/services/productsApi";
import { getCategoriesApi } from "@/services/categoryApi";
import ManageVariantsSection from "@/components/ManageVariantsSection";

export default function AdminProducts() {
  const [viewMode, setViewMode] = useState("list"); // "list" | "add" | "edit"
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  const [productList, setProductList] = useState([]);
  const [totalProductsCount, setTotalProductsCount] = useState(0);
  const [overallTotalCount, setOverallTotalCount] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [nextPageUrl, setNextPageUrl] = useState(null);
  const [prevPageUrl, setPrevPageUrl] = useState(null);
  const currentQueryRef = useRef("");
  const categoriesRef = useRef([]);
  const [categoriesList, setCategoriesList] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [detailProduct, setDetailProduct] = useState(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [existingImageIds, setExistingImageIds] = useState({});
  const [productToDelete, setProductToDelete] = useState(null);

  // Bulk Import state
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [isDryRun, setIsDryRun] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const importFileInputRef = useRef(null);

  // Variant States
  const [variantProduct, setVariantProduct] = useState(null);

  // Dynamic Product Creation Variants
  const [productVariants, setProductVariants] = useState([]);
  const [availableVariantNames, setAvailableVariantNames] = useState([]);

  const [formError, setFormError] = useState(null);

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "0",
    stock: "0",
    category: "",
    isActive: true,
    isFeatured: false,
    about_title: "",
    about_heading: "",
    recommended_for: "",
    good_to_know: "",
    ingredients_title: "",
    ingredients: "",
    usage: "",
    faqs: [],
  });

  const [images, setImages] = useState({
    main: null,
    close: null,
    other1: null,
    other2: null,
    other3: null,
    other4: null,
  });

  const [imageFiles, setImageFiles] = useState({
    main: null,
    close: null,
    other1: null,
    other2: null,
    other3: null,
    other4: null,
  });

  // File input refs
  const fileRefs = {
    main: useRef(null),
    close: useRef(null),
    other1: useRef(null),
    other2: useRef(null),
    other3: useRef(null),
    other4: useRef(null),
  };

  const fetchCategories = async () => {
    try {
      const response = await getCategoriesApi();
      if (response && response.status === 200 && response.data?.status === "success") {
        setCategoriesList(response.data.data);
        if (response.data.data.length > 0) {
          setFormData(prev => ({ ...prev, category: response.data.data[0].id }));
        }
      }
    } catch (error) {
      console.error("Failed to fetch categories:", error);
    }
  };

  useEffect(() => {
    categoriesRef.current = categoriesList;
  }, [categoriesList]);

  const buildFilterQuery = useCallback((search, category) => {
    const params = new URLSearchParams();
    if (search && search.trim()) {
      params.append("search", search.trim());
    }
    if (category && category !== "All") {
      const matchedCat = categoriesRef.current.find(
        (c) => c.name.toLowerCase() === category.toLowerCase()
      );
      params.append("category", matchedCat?.slug || category.replace(/\s+/g, "-"));
    }
    return params.toString();
  }, []);

  const fetchProducts = useCallback(async (queryOverride = null) => {
    setIsLoading(true);
    try {
      const query = queryOverride !== null ? queryOverride : currentQueryRef.current;
      currentQueryRef.current = query;

      let activeQuery = query;
      let response = await getProductsApi(activeQuery);

      // If deleting the last item on a later page leaves it empty, follow backend's previous link
      if (
        response &&
        response.status === 200 &&
        response.data?.status === "success" &&
        (response.data.data || []).length === 0 &&
        response.data.previous
      ) {
        activeQuery = extractQueryFromPageUrl(response.data.previous);
        currentQueryRef.current = activeQuery;
        response = await getProductsApi(activeQuery);
      }

      if (response && response.status === 200 && response.data?.status === "success") {
        const rawProducts = response.data.data || [];
        const count = typeof response.data.count === "number" ? response.data.count : rawProducts.length;
        const nextUrl = response.data.next || null;
        const prevUrl = response.data.previous || null;

        const pageFromQuery = Number(new URLSearchParams(activeQuery).get("page")) || 1;
        setCurrentPage(pageFromQuery);
        if (nextUrl && rawProducts.length > 0) {
          setPageSize(rawProducts.length);
        }
        setTotalProductsCount(count);
        setNextPageUrl(nextUrl);
        setPrevPageUrl(prevUrl);
        if (!activeQuery || (!activeQuery.includes("search=") && !activeQuery.includes("category="))) {
          setOverallTotalCount(count);
        }

        if (rawProducts.length > 0) {
          const firstProductId = rawProducts[0].id;
          try {
            const variantsRes = await getProductVariantsApi(firstProductId);
            if (variantsRes && variantsRes.status === 200) {
              const data = variantsRes.data?.status === "success" ? variantsRes.data.data : variantsRes.data;
              const names = (data || [])
                .filter(v => v.name && v.name.trim() !== "" && v.name !== "Default Variant")
                .map(v => v.name.trim());
              setAvailableVariantNames(Array.from(new Set(names)));
            }
          } catch (err) {
            console.error("Error fetching variants via getProductVariantsApi:", err);
          }
        }

        const mapped = rawProducts.map(product => {
          // Use backend stock_quantity (or variant sum if variants array is present); never fabricate a hardcoded fallback
          let stock = null;
          if (typeof product.stock_quantity === "number") {
            stock = product.stock_quantity;
          } else if (product.variants && product.variants.length > 0) {
            stock = product.variants.reduce((acc, curr) => acc + (curr.stock_quantity || 0), 0);
          }
          const isInStock = stock !== null ? stock > 0 : Boolean(product.in_stock);
          return {
            id: product.id,
            name: product.name,
            price: `₹${product.base_price}`,
            image: product.primary_image || null,
            category: product.category ? product.category.name : "",
            stock: stock,
            status: isInStock ? "In Stock" : "Out of Stock",
            statusClass: isInStock ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600",
            isActive: product.is_active,
            sku: product.sku
          };
        });
        setProductList(mapped);
      } else {
        setProductList([]);
        setTotalProductsCount(0);
        setNextPageUrl(null);
        setPrevPageUrl(null);
      }
    } catch (error) {
      console.error("Failed to fetch products:", error);
      setProductList([]);
      setTotalProductsCount(0);
      setNextPageUrl(null);
      setPrevPageUrl(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleApiPageLink = (pageUrl) => {
    if (!pageUrl || isLoading) return;
    fetchProducts(extractQueryFromPageUrl(pageUrl));
  };

  const totalPages = Math.max(1, Math.ceil(totalProductsCount / pageSize));

  const getVisiblePageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages = [1];
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    if (start > 2) pages.push("left-ellipsis");
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < totalPages - 1) pages.push("right-ellipsis");
    pages.push(totalPages);
    return pages;
  };

  const handleGoToPage = (page) => {
    if (isLoading || page === currentPage || page < 1 || page > totalPages) return;
    const params = new URLSearchParams(buildFilterQuery(debouncedSearch, selectedCategory));
    if (page > 1) {
      params.set("page", String(page));
    }
    fetchProducts(params.toString());
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchCategories();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    const query = buildFilterQuery(debouncedSearch, selectedCategory);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchProducts(query);
  }, [debouncedSearch, selectedCategory, buildFilterQuery, fetchProducts]);

  // Bulk Import Handlers
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.name.toLowerCase().endsWith(".xlsx")) {
        toast.error("Only .xlsx files are supported.");
        return;
      }
      setImportFile(file);
      setImportResult(null);
    }
  };

  const handleBulkImport = async () => {
    if (!importFile) {
      toast.error("Please select an Excel (.xlsx) file to upload.");
      return;
    }

    setIsImporting(true);
    setImportResult(null);

    try {
      const response = await importCatalogApi(importFile, isDryRun);

      if (response && (response.status === 200 || response.status === 201)) {
        const data = response.data;
        setImportResult(data);
        if (isDryRun) {
          toast.success("Dry run validation passed! No issues found.");
        } else {
          toast.success("Catalog imported successfully!");
          resetImportModal();
          fetchProducts();
          fetchCategories();
        }
      } else {
        const errorData = response?.data || {};
        setImportResult(errorData);
        if (errorData.detail) {
          toast.error(errorData.detail);
        } else if (errorData.errors && errorData.errors.length > 0) {
          toast.error(`Import failed with ${errorData.errors.length} error(s). Review below.`);
        } else {
          toast.error(response?.message || "Failed to process catalog import.");
        }
      }
    } catch (err) {
      console.error("Bulk import failed:", err);
      toast.error(err.response?.data?.detail || "An unexpected error occurred during import.");
    } finally {
      setIsImporting(false);
    }
  };

  const resetImportModal = () => {
    setImportFile(null);
    setImportResult(null);
    setIsDryRun(false);
    setIsImportModalOpen(false);
    if (importFileInputRef.current) {
      importFileInputRef.current.value = "";
    }
  };

  const startManageVariants = (product) => {
    setVariantProduct(product);
    setViewMode("variants");
  };

  const addVariantField = () => {
    setProductVariants(prev => [...prev, { name: "", price: formData.price || "0", stock: "0" }]);
  };

  const removeVariantField = (index) => {
    setProductVariants(prev => prev.filter((_, i) => i !== index));
  };

  const handleVariantFieldChange = (index, field, value) => {
    setProductVariants(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };

  const addFaqField = () => {
    setFormData(prev => ({ ...prev, faqs: [...(Array.isArray(prev.faqs) ? prev.faqs : []), { question: "", answer: "" }] }));
  };

  const removeFaqField = (index) => {
    setFormData(prev => ({
      ...prev,
      faqs: prev.faqs.filter((_, i) => i !== index)
    }));
  };

  const handleFaqFieldChange = (index, field, value) => {
    setFormData(prev => ({
      ...prev,
      faqs: prev.faqs.map((item, i) => i === index ? { ...item, [field]: value } : item)
    }));
  };

  const handleImageChange = (key, file) => {
    if (file) {
      const url = URL.createObjectURL(file);
      setImages((prev) => ({ ...prev, [key]: url }));
      setImageFiles((prev) => ({ ...prev, [key]: file }));
    }
  };

  const removeImage = async (key) => {
    if (editingProduct && existingImageIds[key]) {
      try {
        await deleteProductImageApi(existingImageIds[key]);
        const newExistingIds = { ...existingImageIds };
        delete newExistingIds[key];
        setExistingImageIds(newExistingIds);
      } catch (err) {
        console.error("Failed to delete image from server:", err);
        toast.error("Failed to delete image. Please try again.");
        return; // Exit early if server deletion fails
      }
    }
    setImages((prev) => ({ ...prev, [key]: null }));
    setImageFiles((prev) => ({ ...prev, [key]: null }));
    if (fileRefs[key].current) {
      fileRefs[key].current.value = "";
    }
  };

  const resetForm = () => {
    setFormError(null);
    setFormData({
      name: "",
      description: "",
      price: "000.00",
      stock: "0",
      category: categoriesList[0]?.id || "",
      isActive: true,
      isFeatured: false,
      about_title: "",
      about_heading: "",
      recommended_for: "",
      good_to_know: "",
      ingredients_title: "",
      ingredients: "",
      usage: "",
      faqs: [],
    });
    setImages({
      main: null,
      close: null,
      other1: null,
      other2: null,
      other3: null,
      other4: null,
    });
    setImageFiles({
      main: null,
      close: null,
      other1: null,
      other2: null,
      other3: null,
      other4: null,
    });
    setEditingProduct(null);
    setProductVariants([]);
    setExistingImageIds({});
    setViewMode("list");
  };

  const startEdit = async (product) => {
    setIsLoading(true);
    try {
      const response = await getProductDetailApi(product.id);
      if (response && response.status === 200 && response.data?.status === "success") {
        const prodDetail = response.data.data;
        setEditingProduct(prodDetail);

        const defaultVariant = prodDetail.variants?.find(v => v.is_default) || prodDetail.variants?.[0];
        const stockQty = defaultVariant ? defaultVariant.stock_quantity.toString() : "0";

        setFormData({
          name: prodDetail.name,
          description: prodDetail.description || "",
          price: prodDetail.base_price.toString(),
          stock: stockQty,
          category: prodDetail.category ? prodDetail.category.id : "",
          isActive: prodDetail.is_active,
          isFeatured: prodDetail.is_featured || false,
          about_title: prodDetail.about_title || "",
          about_heading: prodDetail.about_heading || "",
          recommended_for: Array.isArray(prodDetail.recommended_for) ? prodDetail.recommended_for.join(", ") : "",
          good_to_know: Array.isArray(prodDetail.good_to_know) ? prodDetail.good_to_know.join(", ") : "",
          ingredients_title: prodDetail.ingredients_title || "",
          ingredients: prodDetail.ingredients || "",
          usage: prodDetail.usage || "",
          faqs: Array.isArray(prodDetail.faqs) ? prodDetail.faqs : [],
        });

        const newImages = {
          main: null,
          close: null,
          other1: null,
          other2: null,
          other3: null,
          other4: null,
        };

        const newExistingIds = {};
        if (prodDetail.images && prodDetail.images.length > 0) {
          prodDetail.images.forEach((imgObj, idx) => {
            const keys = ["main", "close", "other1", "other2", "other3", "other4"];
            if (idx < keys.length) {
              newImages[keys[idx]] = imgObj.image;
              newExistingIds[keys[idx]] = imgObj.id;
            }
          });
        }
        setImages(newImages);
        setExistingImageIds(newExistingIds);
        setImageFiles({
          main: null,
          close: null,
          other1: null,
          other2: null,
          other3: null,
          other4: null,
        });

        if (prodDetail.variants && prodDetail.variants.length > 0) {
          const mappedVariants = prodDetail.variants.map(v => ({
            id: v.id,
            name: v.name,
            sku: v.sku,
            attributes: v.attributes,
            weight: v.weight,
            price: v.price?.toString() || "0",
            stock: v.stock_quantity?.toString() || "0",
            is_default: v.is_default
          }));
          setProductVariants(mappedVariants);

          const newNames = prodDetail.variants.map(v => v.name).filter(Boolean);
          if (newNames.length > 0) {
            setAvailableVariantNames(prev => Array.from(new Set([...prev, ...newNames])));
          }
        } else {
          setProductVariants([]);
        }

        setViewMode("edit");
      } else {
        toast.error("Failed to fetch product details.");
      }
    } catch (err) {
      console.error("Failed to load product for editing:", err);
      toast.error("An error occurred while fetching product details.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (productId) => {
    setProductToDelete(null);


    setIsLoading(true);
    try {
      const response = await deleteProductApi(productId);
      if (response && (response.status === 200 || response.status === 204)) {
        toast.success("Product deleted successfully!");
        fetchProducts();
      } else {
        toast.error("Failed to delete product.");
      }
    } catch (err) {
      console.error("Failed to delete product:", err);
      toast.error("Error deleting product.");
    } finally {
      setIsLoading(false);
    }
  };

  const showProductDetails = async (productId) => {
    setIsLoading(true);
    try {
      const response = await getProductDetailApi(productId);
      if (response && response.status === 200 && response.data?.status === "success") {
        setDetailProduct(response.data.data);
        setActiveImageIndex(0);
      } else {
        toast.error("Failed to fetch product details.");
      }
    } catch (err) {
      console.error("Failed to load product details:", err);
      toast.error("Error loading product details.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) return;

    setIsLoading(true);

    const cleanPrice = formData.price.replace(/[^\d.]/g, "");
    const basePrice = parseFloat(cleanPrice) || 0.0;
    const sku = editingProduct
      ? editingProduct.sku
      : `PROD-${formData.name.toUpperCase().replace(/[^A-Z0-9]/g, "")}-${Date.now().toString().slice(-4)}`;

    const reqBody = {
      category: formData.category,
      name: formData.name,
      sku: sku,
      brand: "Lumora",
      description: formData.description || "",
      short_description: formData.description ? formData.description.slice(0, 150) : "",
      base_price: basePrice.toFixed(2),
      sale_price: null,
      is_featured: formData.isFeatured || false,
      is_active: formData.isActive,
      about_title: formData.about_title,
      about_heading: formData.about_heading,
      recommended_for: formData.recommended_for ? formData.recommended_for.split(",").map(i => i.trim()).filter(i => i) : [],
      good_to_know: formData.good_to_know ? formData.good_to_know.split(",").map(i => i.trim()).filter(i => i) : [],
      ingredients_title: formData.ingredients_title,
      ingredients: formData.ingredients,
      usage: formData.usage,
      faqs: Array.isArray(formData.faqs) ? formData.faqs.filter(f => f.question.trim() || f.answer.trim()) : []
    };

    setFormError(null);
    let success = false;
    try {
      if (viewMode === "add") {
        const response = await addProductApi(reqBody);
        if (response && (response.status === 201 || response.status === 200)) {
          const createdProduct = response.data.data;
          const createdProductId = createdProduct.id;

          // 1. Create variants based on the productVariants list, or create one default if empty
          const variantsToCreate = productVariants.length > 0
            ? productVariants
            : [{ name: "Default", price: basePrice.toFixed(2), stock: formData.stock }];

          for (let i = 0; i < variantsToCreate.length; i++) {
            const v = variantsToCreate[i];
            const cleanVPrice = (v.price || "0").toString().replace(/[^\d.]/g, "");
            const vPrice = parseFloat(cleanVPrice) || basePrice;
            const nameSlug = (v.name || "DEF").toUpperCase().replace(/[^A-Z0-9]/g, "");

            const variantBody = {
              name: v.name || "Default",
              sku: `${sku}-VAR-${nameSlug}-${i}-${Date.now().toString().slice(-3)}`,
              attributes: { size: v.name || "Default" },
              price: vPrice.toFixed(2),
              sale_price: null,
              stock_quantity: parseInt(v.stock) || 0,
              weight: "0.100",
              is_default: i === 0, // first one is default
              is_active: true
            };
            try {
              await addProductVariantApi(createdProductId, variantBody);
            } catch (vErr) {
              console.error("Failed to create variant:", v.name, vErr);
            }
          }

          // 2. Upload images sequentially if any to prevent database lock issues
          for (const [key, file] of Object.entries(imageFiles)) {
            if (file !== null) {
              const imageKeys = ["main", "close", "other1", "other2", "other3", "other4"];
              const slotIndex = imageKeys.indexOf(key);
              const sortOrder = slotIndex >= 0 ? slotIndex : 0;

              const imageData = new FormData();
              imageData.append("image", file);
              imageData.append("alt_text", `${formData.name} ${key}`);
              imageData.append("sort_order", sortOrder);

              const imageHeaders = {
                "Content-Type": "multipart/form-data",
              };

              try {
                await addProductImageApi(createdProductId, imageData, imageHeaders);
              } catch (err) {
                console.error(`Failed to upload ${key} image:`, err);
              }
            }
          }

          toast.success("Product created successfully!");
          fetchProducts();
          success = true;
        } else {
          setFormError("Failed to save product to the server.");
          toast.error("Failed to save product to the server.");
        }
      } else if (viewMode === "edit" && editingProduct) {
        const response = await updateProductApi(editingProduct.id, reqBody);
        if (response && (response.status === 200 || response.status === 204)) {

          const variantsToSave = productVariants.length > 0
            ? productVariants
            : [{ name: "Default Variant", price: basePrice.toFixed(2), stock: formData.stock }];

          for (let i = 0; i < variantsToSave.length; i++) {
            const v = variantsToSave[i];
            const cleanVPrice = (v.price || "0").toString().replace(/[^\d.]/g, "");
            const vPrice = parseFloat(cleanVPrice) || basePrice;
            const nameSlug = (v.name || "DEF").toUpperCase().replace(/[^A-Z0-9]/g, "");
            const stockNum = parseInt(v.stock) || 0;

            const variantBody = {
              name: v.name || "Default",
              sku: v.sku || `${sku}-VAR-${nameSlug}-${i}-${Date.now().toString().slice(-3)}`,
              attributes: v.attributes || { size: v.name || "Default" },
              price: vPrice.toFixed(2),
              sale_price: null,
              stock_quantity: stockNum,
              weight: v.weight || "0.100",
              is_default: i === 0,
              is_active: true
            };

            try {
              if (v.id) {
                await updateProductVariantApi(v.id, variantBody);
              } else {
                await addProductVariantApi(editingProduct.id, variantBody);
              }
            } catch (vErr) {
              console.error("Failed to update product variant:", vErr);
            }
          }

          if (editingProduct.variants && editingProduct.variants.length > 0) {
            const currentVariantIds = variantsToSave.map(v => v.id).filter(id => id);
            for (const oldVar of editingProduct.variants) {
              if (!currentVariantIds.includes(oldVar.id)) {
                try {
                  await deleteProductVariantApi(oldVar.id);
                } catch (delErr) {
                  console.error("Failed to delete product variant:", delErr);
                }
              }
            }
          }

          // 2. Upload images sequentially if any new ones are selected
          for (const [key, file] of Object.entries(imageFiles)) {
            if (file !== null) {
              const imageKeys = ["main", "close", "other1", "other2", "other3", "other4"];
              const slotIndex = imageKeys.indexOf(key);
              const sortOrder = slotIndex >= 0 ? slotIndex : 0;

              const imageData = new FormData();
              imageData.append("image", file);
              imageData.append("alt_text", `${formData.name} ${key}`);
              imageData.append("sort_order", sortOrder);

              const imageHeaders = {
                "Content-Type": "multipart/form-data",
              };

              try {
                await addProductImageApi(editingProduct.id, imageData, imageHeaders);
              } catch (err) {
                console.error(`Failed to upload ${key} image:`, err);
              }
            }
          }

          toast.success("Product updated successfully!");
          fetchProducts();
          success = true;
        } else {
          setFormError("Failed to update product on the server.");
          toast.error("Failed to update product on the server.");
        }
      }
    } catch (error) {
      console.error("Error saving product:", error);
      let errorMsg = "API request failed. Failed to save product.";
      if (error.response && error.response.data) {
        const data = error.response.data;
        if (data.errors) {
          errorMsg = Object.entries(data.errors).map(([k, v]) => `${k}: ${v.join(" ")}`).join(" | ");
        } else if (data.message) {
          errorMsg = data.message;
        }
      }
      setFormError(errorMsg);
      toast.error("Failed to save product to the server.");
    } finally {
      setIsLoading(false);
      if (success) {
        resetForm();
      }
    }
  };

  // Filtering and pagination are handled directly by the backend API
  const filteredProducts = productList;

  const categories = ["All", ...categoriesList.map(c => c.name.toLowerCase())];

  if (viewMode === "add" || viewMode === "edit") {
    return (
      <div className="space-y-6 animate-in fade-in duration-500 pb-8 px-2 text-slate-800">
        {formError && (
          <div className="p-4 mb-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Failed to save product</p>
              <p>{formError}</p>
            </div>
          </div>
        )}
        {/* Header with toggle */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={resetForm}
              className="p-2 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer text-slate-500 hover:text-slate-800 mr-1"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-2xl font-bold text-[#553C9A] tracking-tight">
              Product Management{" "}
              <span className="text-[#8D96A0] font-normal">
                / {viewMode === "add" ? "Add Product" : "Edit Product"}
              </span>
            </h1>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 sm:border-r border-slate-200 sm:pr-4">
              <span className="text-sm font-bold text-[#553C9A]">Product Active</span>
              <button
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, isActive: !prev.isActive }))}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${formData.isActive ? "bg-[#553C9A]" : "bg-slate-200"
                  }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${formData.isActive ? "translate-x-5" : "translate-x-0"
                    }`}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={resetForm}
              className="px-5 py-2.5 text-sm font-bold text-slate-500 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors cursor-pointer text-center hidden sm:block"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="product-form"
              className="px-5 py-2.5 text-sm font-bold text-white bg-[#553C9A] rounded-xl hover:bg-[#432F7A] transition-colors cursor-pointer text-center shadow-md shadow-[#553C9A]/10"
            >
              {viewMode === "add" ? "Save Product" : "Update Product"}
            </button>
          </div>
        </div>

        {/* Form Container */}
        <form id="product-form" onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">

          {/* Left Column */}
          <div className="space-y-6">
            {/* Basic Information Card */}
            <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-xs space-y-4">
              <h2 className="text-lg font-bold text-slate-800 border-b border-slate-50 pb-2">
                Basic Information
              </h2>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Product Name</label>
                <input
                  type="text"
                  required
                  placeholder="Enter product name"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-4 text-sm outline-none transition-all focus:border-[#553C9A] focus:ring-1 focus:ring-[#553C9A] font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Description</label>
                <textarea
                  rows={4}
                  placeholder="Enter product description"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-4 text-sm outline-none transition-all focus:border-[#553C9A] focus:ring-1 focus:ring-[#553C9A] font-medium resize-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Category</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-4 text-sm outline-none transition-all focus:border-[#553C9A] focus:ring-1 focus:ring-[#553C9A] font-medium capitalize"
                >
                  {categoriesList.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Base Price</label>
                <input
                  type="text"
                  required
                  placeholder="Enter base price"
                  value={formData.price}
                  onChange={(e) => setFormData(prev => ({ ...prev, price: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-4 text-sm outline-none transition-all focus:border-[#553C9A] focus:ring-1 focus:ring-[#553C9A] font-medium"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="text-sm font-bold text-slate-700">Featured Product</label>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, isFeatured: !prev.isFeatured }))}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${formData.isFeatured ? "bg-[#553C9A]" : "bg-slate-200"
                    }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${formData.isFeatured ? "translate-x-5" : "translate-x-0"
                      }`}
                  />
                </button>
              </div>
            </div>
            {/* Price  */}
            <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-xs space-y-4">
              <div className="flex justify-between items-center border-b border-slate-50 pb-2">
                <h2 className="text-lg font-bold text-slate-800">
                  Price by Variants
                </h2>
                <button
                  type="button"
                  onClick={addVariantField}
                  className="flex items-center gap-1.5 text-xs font-bold text-[#553C9A] hover:text-[#432F7A] transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Variant
                </button>
              </div>

              {/*  Product Variants Lists */}
              {productVariants.length > 0 && (
                <div className="border-t border-slate-100 pt-2 space-y-2">
                  {productVariants.map((item, index) => (
                    <div key={index} className="grid grid-cols-3 gap-3 items-end bg-slate-50/50 p-2 rounded-2xl border border-slate-100 relative group animate-in slide-in-from-top-2 duration-200">

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500">Variant Name</label>
                        <select
                          required
                          value={item.name}
                          onChange={(e) => handleVariantFieldChange(index, "name", e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white py-1.5 px-2.5 text-xs outline-none focus:border-[#553C9A]"
                        >
                          <option value="">Select Variant</option>
                          {availableVariantNames.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500">Price (₹)</label>
                        <input
                          type="text"
                          required
                          placeholder="399.00"
                          value={item.price}
                          onChange={(e) => handleVariantFieldChange(index, "price", e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white py-1.5 px-2.5 text-xs outline-none focus:border-[#553C9A]"
                        />
                      </div>

                      <div className="space-y-1 relative pr-8">
                        <label className="text-[10px] font-bold text-slate-500">Stock</label>
                        <input
                          type="number"
                          required
                          min="0"
                          value={item.stock}
                          onChange={(e) => handleVariantFieldChange(index, "stock", e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white py-1.5 px-2.5 text-xs outline-none focus:border-[#553C9A]"
                        />
                        <button
                          type="button"
                          onClick={() => removeVariantField(index)}
                          className="absolute right-1 bottom-1.5 p-1 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Detailed Content */}
            <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-xs space-y-4">
              <h2 className="text-lg font-bold text-slate-800 border-b border-slate-50 pb-2">
                Product Content & Details
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">About Title</label>
                  <input
                    type="text"
                    placeholder="e.g., ABOUT THE PRODUCT"
                    value={formData.about_title}
                    onChange={(e) => setFormData(prev => ({ ...prev, about_title: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-4 text-sm outline-none transition-all focus:border-[#553C9A] focus:ring-1 focus:ring-[#553C9A] font-medium"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">About Heading</label>
                  <input
                    type="text"
                    placeholder="e.g., A boost of anti-oxidant rich..."
                    value={formData.about_heading}
                    onChange={(e) => setFormData(prev => ({ ...prev, about_heading: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-4 text-sm outline-none transition-all focus:border-[#553C9A] focus:ring-1 focus:ring-[#553C9A] font-medium"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Recommended For (Comma Separated)</label>
                  <input
                    type="text"
                    placeholder="e.g., Dull Skin, Uneven Skin Tone"
                    value={formData.recommended_for}
                    onChange={(e) => setFormData(prev => ({ ...prev, recommended_for: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-4 text-sm outline-none transition-all focus:border-[#553C9A] focus:ring-1 focus:ring-[#553C9A] font-medium"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Good to Know (Comma Separated)</label>
                  <input
                    type="text"
                    placeholder="e.g., Vegan, Cruelty-Free"
                    value={formData.good_to_know}
                    onChange={(e) => setFormData(prev => ({ ...prev, good_to_know: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-4 text-sm outline-none transition-all focus:border-[#553C9A] focus:ring-1 focus:ring-[#553C9A] font-medium"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Ingredients Title</label>
                  <input
                    type="text"
                    placeholder="e.g., INGREDIENTS"
                    value={formData.ingredients_title}
                    onChange={(e) => setFormData(prev => ({ ...prev, ingredients_title: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-4 text-sm outline-none transition-all focus:border-[#553C9A] focus:ring-1 focus:ring-[#553C9A] font-medium"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Ingredients</label>
                <textarea
                  rows={2}
                  placeholder="Ingredients list..."
                  value={formData.ingredients}
                  onChange={(e) => setFormData(prev => ({ ...prev, ingredients: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-4 text-sm outline-none transition-all focus:border-[#553C9A] focus:ring-1 focus:ring-[#553C9A] font-medium resize-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Usage Instructions</label>
                <textarea
                  rows={2}
                  placeholder="How to use..."
                  value={formData.usage}
                  onChange={(e) => setFormData(prev => ({ ...prev, usage: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 px-4 text-sm outline-none transition-all focus:border-[#553C9A] focus:ring-1 focus:ring-[#553C9A] font-medium resize-none"
                />
              </div>
              <div className="space-y-4">
                <div className="flex justify-between items-center border-b border-slate-50 pb-2">
                  <h2 className="text-sm font-bold text-slate-700">
                    FAQs
                  </h2>
                  <button
                    type="button"
                    onClick={addFaqField}
                    className="flex items-center gap-1.5 text-xs font-bold text-[#553C9A] hover:text-[#432F7A] transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add FAQ
                  </button>
                </div>

                {Array.isArray(formData.faqs) && formData.faqs.length > 0 && (
                  <div className="space-y-3">
                    {formData.faqs.map((faq, index) => (
                      <div key={index} className="flex flex-col gap-2 bg-slate-50/50 p-3 rounded-2xl border border-slate-100 relative group animate-in slide-in-from-top-2 duration-200">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500">Question</label>
                          <input
                            type="text"
                            placeholder="e.g., Is this vegan?"
                            value={faq.question}
                            onChange={(e) => handleFaqFieldChange(index, "question", e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white py-1.5 px-2.5 text-xs outline-none focus:border-[#553C9A]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500">Answer</label>
                          <textarea
                            rows={2}
                            placeholder="e.g., Yes, it is 100% vegan."
                            value={faq.answer}
                            onChange={(e) => handleFaqFieldChange(index, "answer", e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white py-1.5 px-2.5 text-xs outline-none focus:border-[#553C9A] resize-none"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFaqField(index)}
                          className="absolute top-2 right-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 p-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>



          </div>

          {/* Right Column: Images */}
          <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-xs space-y-4">
            <h2 className="text-lg font-bold text-slate-800 border-b border-slate-50 pb-2">
              Product Images
            </h2>

            <div className="grid grid-cols-2 gap-4">
              {/* Image Slots */}
              {[
                { label: "Main Image", key: "main" },
                { label: "Close View", key: "close" },
                { label: "Other Image 1", key: "other1" },
                { label: "Other Image 2", key: "other2" },
                { label: "Other Image 3", key: "other3" },
                { label: "Other Image 4", key: "other4" },
              ].map(({ label, key }) => (
                <div key={key} className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 block">{label}</label>

                  <div className="relative group border-2 border-dashed border-slate-200 rounded-2xl h-36 flex flex-col items-center justify-center p-3 text-center transition-colors hover:border-[#553C9A] bg-slate-50/50">
                    <input
                      type="file"
                      ref={fileRefs[key]}
                      accept="image/*"
                      onChange={(e) => handleImageChange(key, e.target.files[0])}
                      className="hidden"
                      id={`file-${key}`}
                    />

                    {images[key] ? (
                      <div className="absolute inset-0 w-full h-full rounded-2xl overflow-hidden p-1.5 bg-white">
                        <img
                          src={images[key]}
                          alt={label}
                          className="w-full h-full object-cover rounded-xl"
                        />
                        <button
                          type="button"
                          onClick={() => removeImage(key)}
                          className="absolute top-2 right-2 bg-rose-500 hover:bg-rose-600 text-white rounded-full p-1 shadow-md transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <label
                        htmlFor={`file-${key}`}
                        className="cursor-pointer flex flex-col items-center gap-1.5 h-full justify-center w-full select-none"
                      >
                        <Plus className="w-6 h-6 text-slate-400 group-hover:text-[#553C9A] transition-colors" />
                        <span className="text-xs text-slate-400 font-medium">Drag and drop here</span>
                        <span className="text-xs font-bold text-[#553C9A] hover:underline">Browse Files</span>
                      </label>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </form>
      </div>
    );
  }

  if (viewMode === "variants") {
    return (
      <ManageVariantsSection
        product={variantProduct}
        onBack={() => setViewMode("list")}
        onRefreshProducts={fetchProducts}
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-8 px-2">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-[#2C3B5E] tracking-tight">
            Products
          </h1>
          <p className="text-sm font-medium text-slate-400 mt-1">
            Manage your inventory, pricing, and skincare variants
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              if (productList.length > 0) {
                startManageVariants(productList[0]);
              } else {
                toast.error("No products available to manage variants.");
              }
            }}
            className="flex items-center gap-2 text-sm font-bold text-white bg-[#2C3B5E] px-5 py-2.5 rounded-xl hover:bg-[#1E2A47] transition-all shadow-md shadow-[#2C3B5E]/10 cursor-pointer"
          >
            <Layers className="w-4 h-4" />
            <span>Product variant</span>
          </button>


          <button
            onClick={() => {
              setImportResult(null);
              setImportFile(null);
              setIsImportModalOpen(true);
            }}
            className="flex items-center gap-2 text-sm font-bold text-[#2C3B5E] bg-white border-2 border-[#2C3B5E]/20 px-5 py-2.5 rounded-xl hover:bg-slate-50 hover:border-[#2C3B5E] transition-all shadow-sm cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Bulk Upload</span>
          </button>
          <button
            onClick={() => setViewMode("add")}
            className="flex items-center gap-2 text-sm font-bold text-white bg-[#2C3B5E] px-5 py-2.5 rounded-xl hover:bg-[#1E2A47] transition-all shadow-md shadow-[#2C3B5E]/10 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Overview stats cards */}
      <div className="grid gap-6 sm:grid-cols-3">
        <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-pink-50 flex items-center justify-center">
            <ShoppingBag className="w-6 h-6 text-pink-500" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 tracking-wider uppercase block">Total Products</span>
            <span className="text-2xl font-extrabold text-slate-800">{overallTotalCount ?? totalProductsCount}</span>
          </div>
        </div>
        <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center">
            <Layers className="w-6 h-6 text-blue-500" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 tracking-wider uppercase block">Categories</span>
            <span className="text-2xl font-extrabold text-slate-800">{categories.length - 1}</span>
          </div>
        </div>
        <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center">
            <CheckCircle className="w-6 h-6 text-emerald-500" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 tracking-wider uppercase block">Active Items</span>
            <span className="text-2xl font-extrabold text-slate-800">
              {productList.filter(p => p.status !== "Out of Stock").length}
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Search controls */}
      <div className=" flex flex-col md:flex-row gap-4 justify-between items-center">
        {/* Search */}
        <div className="relative w-full md:max-w-md">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
            <Search className="h-4 w-4 text-slate-400" />
          </div>
          <input
            type="search"
            placeholder="Search products by name or category..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none transition-all focus:border-[#2C3B5E] focus:bg-white focus:ring-1 focus:ring-[#2C3B5E] font-medium"
          />
        </div>

        {/* Category Filter selector */}
        <div className="flex items-center gap-3 w-full md:w-auto">
          <Filter className="w-4 h-4 text-slate-400 hidden sm:block" />
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-2 py-1 rounded-xl text-xs font-semibold transition-all capitalize border ${selectedCategory === cat
                  ? "bg-[#2C3B5E] text-white border-[#2C3B5E]"
                  : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                  }`}
              >
                {cat === "All" ? "All Categories" : cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Products Table Card */}
      <div className="rounded-3xl border border-slate-100 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="bg-[#EAF5FF] text-[11px] font-extrabold text-[#7E8B9B] uppercase tracking-wider">
                <th className="py-4.5 px-6">Product Details</th>
                <th className="py-4.5 px-6">Category</th>
                {/* <th className="py-4.5 px-6">Price</th> */}
                <th className="py-4.5 px-6">Stock Status</th>
                <th className="py-4.5 px-6">Quantity</th>
                <th className="py-4.5 px-6 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="text-sm font-semibold text-slate-700 divide-y divide-slate-50">
              {filteredProducts.length > 0 ? (
                filteredProducts.map((product) => (
                  <tr
                    key={product.id}
                    className="hover:bg-slate-50/50 transition-colors cursor-pointer"
                    onClick={() => showProductDetails(product.id)}
                  >
                    {/* Product Image and Name */}
                    <td className="py-4.5 px-6">
                      <div className="flex items-center gap-3">
                        <div className={`w-12 h-12 rounded-xl ${product.bgColor || "bg-pink-50"} overflow-hidden flex items-center justify-center border border-slate-100 shrink-0 font-bold text-xs text-slate-700`}>
                          {product.image ? (
                            <img
                              src={product.image}
                              alt={product.name}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.target.style.display = "none";
                                e.target.parentNode.innerText = product.name ? product.name.split(" ").map(n => n[0]).join("") : "";
                              }}
                            />
                          ) : (
                            <span>{product.name ? product.name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase() : "P"}</span>
                          )}
                        </div>
                        <div>
                          <span className="text-slate-800 font-bold block">{product.name}</span>
                          <span className="text-xs text-slate-400 font-medium">ID: #PROD-00{product.id}</span>
                        </div>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="py-4.5 px-6">
                      <span className="text-slate-500 font-medium capitalize">{product.category}</span>
                    </td>

                    {/* Price */}
                    {/* <td className="py-4.5 px-6 text-slate-800 font-bold">{product.price}</td> */}

                    {/* Stock status tag */}
                    <td className="py-4.5 px-6">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold ${product.statusClass}`}>
                        {product.status}
                      </span>
                    </td>

                    {/* Quantity in stock */}
                    <td className="py-4.5 px-6">
                      <span className="text-slate-600 font-bold">
                        {product.stock !== null ? `${product.stock} units` : "—"}
                      </span>
                    </td>

                    {/* Action buttons */}
                    <td className="py-4.5 px-6 text-center">
                      <div className="flex items-center justify-center gap-2">
                        {/* View Product Details page */}
                        <button
                          onClick={(e) => { e.stopPropagation(); showProductDetails(product.id); }}
                          className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-all cursor-pointer"
                          title="View Product Details"
                        >
                          <Eye className="w-4.5 h-4.5" />
                        </button>
                        {/* Manage Variants button */}
                        <button
                          onClick={(e) => { e.stopPropagation(); startManageVariants(product); }}
                          className="text-slate-400 hover:text-[#4A5D8A] p-1.5 rounded-lg hover:bg-slate-100 transition-all cursor-pointer"
                          title="Manage Variants"
                        >
                          <Layers className="w-4.5 h-4.5" />
                        </button>
                        {/* Edit button */}
                        <button
                          onClick={(e) => { e.stopPropagation(); startEdit(product); }}
                          className="text-slate-400 hover:text-[#2C3B5E] p-1.5 rounded-lg hover:bg-slate-100 transition-all cursor-pointer"
                          title="Edit Product"
                        >
                          <Edit className="w-4.5 h-4.5" />
                        </button>
                        {/* Delete button */}
                        <button
                          onClick={(e) => { e.stopPropagation(); setProductToDelete(product.id); }}
                          className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 transition-all cursor-pointer"
                          title="Delete Product"
                        >
                          <Trash2 className="w-4.5 h-4.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center gap-2">
                      <AlertCircle className="w-8 h-8 text-slate-300" />
                      <span className="font-bold">No products found matching filters</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer / Pagination */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-6 py-4.5 border-t border-slate-50 text-xs font-bold text-slate-500">
          <span>Showing {filteredProducts.length} of {totalProductsCount} products</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleApiPageLink(prevPageUrl)}
              disabled={!prevPageUrl || isLoading}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 disabled:text-slate-300 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {getVisiblePageNumbers().map((item) =>
              typeof item === "string" ? (
                <span key={item} className="px-1 text-slate-400 select-none">
                  ...
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => handleGoToPage(item)}
                  disabled={isLoading}
                  className={`w-7.5 h-7.5 rounded-lg text-xs font-bold flex items-center justify-center transition-all cursor-pointer ${
                    currentPage === item
                      ? "bg-[#2C3B5E] text-white shadow-sm shadow-[#2C3B5E]/20"
                      : "border border-slate-200 hover:bg-slate-50 text-slate-600"
                  }`}
                >
                  {item}
                </button>
              )
            )}

            <button
              type="button"
              onClick={() => handleApiPageLink(nextPageUrl)}
              disabled={!nextPageUrl || isLoading}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 disabled:text-slate-300 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {detailProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-300">
          <div className="bg-white rounded-3xl w-full max-w-4xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300 flex flex-col max-h-[90vh]">

            {/* Modal Header */}
            <div className="flex items-center justify-between px-2 py-2 border-b border-slate-100 shrink-0 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#2C3B5E]" />
                <h2 className="text-md font-medium text-[#2C3B5E]">Product Detail</h2>
              </div>
              <button
                onClick={() => setDetailProduct(null)}
                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-2 overflow-y-auto space-y-2 flex-1 text-slate-700">

              {/* Product Info Summary */}
              <div className="flex flex-col md:flex-row gap-4">

                {/* Images display */}
                <div className="w-full md:w-2/5 shrink-0 space-y-1">
                  <div className="aspect-square bg-slate-100 rounded-2xl overflow-hidden border border-slate-100 flex items-center justify-center">
                    <img
                      src={detailProduct.images?.[activeImageIndex]?.image || detailProduct.images?.[0]?.image || "/product1.png"}
                      alt={detailProduct.name}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.target.style.display = "none";
                        e.target.parentNode.className = "aspect-square bg-pink-50 flex items-center justify-center font-bold text-xl text-slate-700 w-full h-full";
                        e.target.parentNode.innerText = detailProduct.name.slice(0, 2).toUpperCase();
                      }}
                    />
                  </div>
                  {/* Thumbnail gallery */}
                  {detailProduct.images && detailProduct.images.length > 1 && (
                    <div className="grid grid-cols-4 gap-2">
                      {detailProduct.images.map((imgObj, idx) => (
                        <div
                          key={imgObj.id || idx}
                          onClick={() => setActiveImageIndex(idx)}
                          className={`aspect-square bg-slate-50 border rounded-lg overflow-hidden cursor-pointer transition-all ${activeImageIndex === idx
                            ? "border-[#2C3B5E] ring-2 ring-[#2C3B5E]/20"
                            : "border-slate-100 hover:border-slate-300"
                            }`}
                        >
                          {imgObj.image ? (
                            <img src={imgObj.image} alt="Thumbnail" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-400 font-bold">Img</div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Main Details */}
                <div className="flex-1 space-y-2 text-left">
                  <div>
                    <span className="text-[10px] font-extrabold text-[#2C3B5E] bg-[#EAF5FF] px-2 py-1 rounded-md uppercase tracking-wider">
                      {detailProduct.category?.name || "Uncategorized"}
                    </span>
                    <h3 className="text-xl font-extrabold text-slate-800 mt-2 leading-tight">
                      {detailProduct.name}
                    </h3>
                    <span className="text-xs text-slate-400 font-medium block mt-1">SKU: {detailProduct.sku}</span>
                  </div>

                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-semibold text-slate-800">
                      ₹{detailProduct.base_price}
                    </span>
                    {detailProduct.sale_price && (
                      <span className="text-sm font-medium text-slate-400 line-through">
                        ₹{detailProduct.sale_price}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4 border-t border-b border-slate-100 py-3.5">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Brand</span>
                      <span className="text-sm font-bold text-slate-700">{detailProduct.brand || "Lumora"}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Status</span>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider uppercase mt-0.5 border ${detailProduct.in_stock
                        ? "bg-emerald-50 text-emerald-600 border-emerald-100"
                        : "bg-rose-50 text-rose-600 border-rose-100"
                        }`}>
                        {detailProduct.in_stock ? "In Stock" : "Out of Stock"}
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Visibility</span>
                    <span className={`text-xs font-bold ${detailProduct.is_active ? "text-emerald-600" : "text-slate-500"}`}>
                      {detailProduct.is_active ? "Active & Visible in Catalog" : "Inactive / Hidden"}
                    </span>
                  </div>
                  {/* Description */}

                  {detailProduct.description && (
                    <div className="space-y-1.5 border-t border-slate-100 pt-4 text-left">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-bold">Description</span>
                      <p className="text-sm font-medium text-slate-600 leading-relaxed whitespace-pre-line bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                        {detailProduct.description}
                      </p>
                    </div>
                  )}
                </div>

              </div>

              {/* Variants list */}
              {detailProduct.variants && detailProduct.variants.length > 0 && (
                <div className="space-y-2 border-t border-slate-100 pt-4 text-left">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-bold">Variants</span>
                  <div className="grid gap-2">
                    {detailProduct.variants.map((variant) => (
                      <div key={variant.id} className="flex items-center justify-between bg-slate-50/50 hover:bg-slate-50 border border-slate-100 rounded-xl p-3.5 transition-colors">
                        <div>
                          <span className="text-sm font-bold text-slate-700 block">{variant.name}</span>
                          <span className="text-[10px] text-slate-400 font-semibold block mt-0.5 font-semibold">SKU: {variant.sku}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-extrabold text-slate-800 block font-bold">₹{variant.price}</span>
                          <span className="text-xs text-slate-500 font-medium">{variant.stock_quantity} units available</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-3 shrink-0 bg-slate-50/50">
              <button
                onClick={() => setDetailProduct(null)}
                className="px-5 py-2.5 text-sm font-bold text-slate-500 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-all cursor-pointer shadow-xs"
              >
                Close Details
              </button>
              <button
                onClick={() => {
                  setDetailProduct(null);
                  startEdit(detailProduct);
                }}
                className="px-5 py-2.5 text-sm font-bold text-white bg-[#2C3B5E] hover:bg-[#1E2A47] rounded-xl transition-all cursor-pointer shadow-md shadow-[#2C3B5E]/10"
              >
                Edit Product
              </button>
            </div>

          </div>
        </div>
      )}
      {/* Delete Confirmation Modal */}
      {productToDelete && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0F172A]/40 backdrop-blur-sm animate-in fade-in duration-200 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 text-center">
              <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
                <Trash2 className="w-8 h-8 text-red-500" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 mb-2">Delete Product</h3>
              <p className="text-slate-500 text-sm">
                Are you sure you want to delete this product? This action cannot be undone.
              </p>
            </div>
            <div className="flex bg-slate-50 border-t border-slate-100 p-3 gap-3">
              <button
                onClick={() => setProductToDelete(null)}
                className="flex-1 py-2.5 bg-white border border-slate-200 text-slate-600 font-semibold rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(productToDelete)}
                className="flex-1 py-2.5 bg-red-800 text-white font-semibold rounded-xl hover:bg-red-700 transition-colors shadow-md shadow-red-600/20 cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Upload Modal */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-300">
          <div className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300 flex flex-col max-h-[92vh]">

            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#EAF5FF] flex items-center justify-center text-[#2C3B5E]">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-800">Bulk Import Catalog</h2>
                  <p className="text-xs text-slate-500 font-medium">Upload an Excel (.xlsx) file to create or update products, categories, variants, and images</p>
                </div>
              </div>
              <button
                onClick={resetImportModal}
                disabled={isImporting}
                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1 text-slate-700">

              {/* Instructions Guide */}
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 text-xs space-y-2">
                <div className="flex items-center gap-2 font-bold text-[#2C3B5E]">
                  <Info className="w-4 h-4 text-[#2C3B5E]" />
                  <span>Required Excel Sheet Structure</span>
                </div>
                <p className="text-slate-600 leading-relaxed font-medium">
                  Your workbook can include the following sheets:
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1 font-medium">
                  <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                    <span className="font-bold text-slate-800 block text-[11px]">1. Categories</span>
                    <span className="text-[10px] text-slate-500">name, slug, parent, is_active</span>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                    <span className="font-bold text-slate-800 block text-[11px]">2. Products</span>
                    <span className="text-[10px] text-slate-500">sku, name, category, base_price, stock_quantity...</span>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                    <span className="font-bold text-slate-800 block text-[11px]">3. Variants</span>
                    <span className="text-[10px] text-slate-500">product_sku, sku, name, price, stock_quantity...</span>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                    <span className="font-bold text-slate-800 block text-[11px]">4. Images</span>
                    <span className="text-[10px] text-slate-500">product_sku, image_url, alt_text, sort_order</span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 italic pt-1">
                  * Upserts are matched by SKU. Unchanged cells can be left blank on update. Transactions are all-or-nothing.
                </p>
              </div>

              {/* File Dropzone / Picker */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 block">Select Spreadsheet (.xlsx)</label>

                <input
                  ref={importFileInputRef}
                  type="file"
                  accept=".xlsx"
                  className="hidden"
                  onChange={handleFileChange}
                />

                {!importFile ? (
                  <div
                    onClick={() => importFileInputRef.current?.click()}
                    className="border-2 border-dashed border-slate-200 hover:border-[#2C3B5E] bg-slate-50/50 hover:bg-[#EAF5FF]/30 rounded-2xl p-6 text-center cursor-pointer transition-all space-y-2"
                  >
                    <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-500">
                      <Upload className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-700">Click to choose Excel file or drag & drop</p>
                      <p className="text-xs text-slate-400 font-medium">Only Microsoft Excel files (.xlsx) up to 10MB</p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700">
                        <FileSpreadsheet className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-800 truncate max-w-xs">{importFile.name}</p>
                        <p className="text-xs text-slate-500 font-medium">{(importFile.size / 1024).toFixed(1)} KB</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isImporting}
                      onClick={() => {
                        setImportFile(null);
                        setImportResult(null);
                        if (importFileInputRef.current) importFileInputRef.current.value = "";
                      }}
                      className="p-1.5 hover:bg-emerald-100 rounded-lg text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                      title="Remove file"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Dry Run Checkbox Option */}
              <div className="flex items-start gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-2xl">
                <input
                  type="checkbox"
                  id="dry-run-checkbox"
                  checked={isDryRun}
                  onChange={(e) => setIsDryRun(e.target.checked)}
                  disabled={isImporting}
                  className="mt-0.5 w-4 h-4 text-[#2C3B5E] rounded border-slate-300 focus:ring-[#2C3B5E] cursor-pointer"
                />
                <label htmlFor="dry-run-checkbox" className="text-xs text-slate-700 cursor-pointer select-none">
                  <span className="font-bold text-slate-800 block">Dry run (Validate schema & rows only)</span>
                  <span className="text-slate-500 font-medium">
                    Runs the full validation check on all sheets without saving changes to the database. Useful for verifying large catalog updates first.
                  </span>
                </label>
              </div>

              {/* Loading State */}
              {isImporting && (
                <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl flex items-center gap-3 text-blue-700">
                  <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                  <div className="text-xs font-semibold">
                    <p className="font-bold">Processing catalog file...</p>
                    <p className="text-blue-600 font-normal">Validating rows, checking SKUs, and updating records. Please wait.</p>
                  </div>
                </div>
              )}

              {/* Import Results Display */}
              {importResult && (
                <div className="space-y-3 pt-2">
                  {importResult.ok ? (
                    <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-3">
                      <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        <span>{importResult.dry_run ? "Dry Run Completed Successfully (No Database Changes Made)" : "Catalog Imported Successfully!"}</span>
                      </div>

                      {/* Summary Metrics Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                        <div className="bg-white p-2.5 rounded-xl border border-emerald-100 text-center">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Categories</span>
                          <span className="text-sm font-extrabold text-slate-800">
                            +{importResult.created?.categories || 0} / {importResult.updated?.categories || 0} upd
                          </span>
                        </div>
                        <div className="bg-white p-2.5 rounded-xl border border-emerald-100 text-center">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Products</span>
                          <span className="text-sm font-extrabold text-slate-800">
                            +{importResult.created?.products || 0} / {importResult.updated?.products || 0} upd
                          </span>
                        </div>
                        <div className="bg-white p-2.5 rounded-xl border border-emerald-100 text-center">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Variants</span>
                          <span className="text-sm font-extrabold text-slate-800">
                            +{importResult.created?.variants || 0} / {importResult.updated?.variants || 0} upd
                          </span>
                        </div>
                        <div className="bg-white p-2.5 rounded-xl border border-emerald-100 text-center">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Images</span>
                          <span className="text-sm font-extrabold text-slate-800">
                            +{importResult.created?.images || 0} / {importResult.skipped?.images || 0} skip
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl space-y-3">
                      <div className="flex items-center gap-2 text-rose-800 font-bold text-sm">
                        <AlertTriangle className="w-5 h-5 text-rose-600" />
                        <span>Import Failed: Validation Issues Detected</span>
                      </div>

                      {importResult.errors && importResult.errors.length > 0 && (
                        <div className="max-h-48 overflow-y-auto space-y-1.5 p-2 bg-white rounded-xl border border-rose-200">
                          {importResult.errors.map((err, idx) => (
                            <div key={idx} className="text-xs text-rose-700 font-medium flex items-start gap-1.5 py-0.5">
                              <span className="font-bold text-rose-900">•</span>
                              <span>{err}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {importResult.detail && !importResult.errors && (
                        <p className="text-xs font-medium text-rose-700">{importResult.detail}</p>
                      )}

                      <p className="text-[11px] text-rose-600 font-medium italic">
                        * All changes were automatically rolled back. Please resolve the errors in your spreadsheet and try again.
                      </p>
                    </div>
                  )}
                </div>
              )}

            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-slate-50/50">
              <button
                type="button"
                onClick={resetImportModal}
                disabled={isImporting}
                className="px-5 py-2.5 text-sm font-bold text-slate-500 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-all cursor-pointer shadow-xs disabled:opacity-50"
              >
                Close
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleBulkImport}
                  disabled={!importFile || isImporting}
                  className="flex items-center gap-2 px-6 py-2.5 text-sm font-bold text-white bg-[#2C3B5E] hover:bg-[#1E2A47] rounded-xl transition-all cursor-pointer shadow-md shadow-[#2C3B5E]/10 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isDryRun ? "Validating..." : "Importing..."}</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span>{isDryRun ? "Run Validation Only" : "Import Catalog"}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}

