import { api } from "./serverUrl";
import { commonAPI } from "./commonAPI";

export const addProductApi = async (reqBody) => {
    return await commonAPI("POST", `${api}/products/`, reqBody);
};

export const getProductsApi = async (query = "") => {
    return await commonAPI("GET", `${api}/products/${query ? `?${query}` : ''}`, "");
};

export const getProductDetailApi = async (id) => {
    return await commonAPI("GET", `${api}/products/${id}/`, "");
};

export const getFeaturedProductsApi = async () => {
    return await commonAPI("GET", `${api}/products/featured/`, "");
};

export const getProductsByCategoryApi = async (slug, query = "") => {
    return await commonAPI("GET", `${api}/products/by-category/${slug}/${query ? `?${query}` : ''}`, "");
};

export const extractQueryFromPageUrl = (pageUrl) => {
    if (!pageUrl) return "";
    try {
        const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost";
        const parsed = new URL(pageUrl, origin);
        return parsed.search.startsWith("?") ? parsed.search.slice(1) : parsed.search;
    } catch {
        return "";
    }
};

export const getVisiblePageNumbers = (currentPage, totalPages) => {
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

export const searchProductsApi = async (searchQuery, rawQuery = "") => {
    const query = rawQuery || `search=${encodeURIComponent(searchQuery)}`;
    return await commonAPI("GET", `${api}/products/search/?${query}`, "");
};

export const getProductFilterOptionsApi = async (query = "") => {
    return await commonAPI("GET", `${api}/products/filters/${query ? `?${query}` : ''}`, "");
};

export const updateProductApi = async (id, reqBody) => {
    return await commonAPI("PUT", `${api}/products/${id}/`, reqBody);
};

export const deleteProductApi = async (id) => {
    return await commonAPI("DELETE", `${api}/products/${id}/`, "");
};

export const addProductImageApi = async (productId, reqBody, reqHeader) => {
    return await commonAPI("POST", `${api}/products/${productId}/images/`, reqBody, reqHeader);
};

export const addProductVariantApi = async (productId, reqBody) => {
    return await commonAPI("POST", `${api}/products/${productId}/variants/`, reqBody);
};

export const updateProductVariantApi = async (variantId, reqBody) => {
    return await commonAPI("PUT", `${api}/variants/${variantId}/`, reqBody);
};

export const getProductVariantsApi = async (productId) => {
    return await commonAPI("GET", `${api}/products/${productId}/variants/`, "");
};

export const deleteProductVariantApi = async (variantId) => {
    return await commonAPI("DELETE", `${api}/variants/${variantId}/`, "");
};

export const deleteProductImageApi = async (imageId) => {
    return await commonAPI("DELETE", `${api}/images/${imageId}/`, "");
};

export const importCatalogApi = async (data, dryRun = false, reqHeader) => {
    const formData = data instanceof FormData ? data : new FormData();
    if (!(data instanceof FormData) && data) {
        formData.append("file", data);
    }
    const query = dryRun ? "?dry_run=true" : "";
    const headers = { "Content-Type": "multipart/form-data", ...reqHeader };
    return await commonAPI("POST", `${api}/api/catalog/import/${query}`, formData, headers);
};

export {
    getStockSummaryApi,
    adjustStockApi,
    bulkAdjustStockApi,
    exportStockApi,
    importStockApi,
} from "./inventoryApi";
