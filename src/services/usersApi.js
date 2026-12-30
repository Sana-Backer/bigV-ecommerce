import api from "./serverUrl";
import { commonAPI } from "./commonAPI";

/**
 * Fetch users from the admin panel
 * @param {string} role - Filter by role (e.g. 'customer', 'staff', 'manager', 'admin')
 * @param {string} search - Search query term
 * @param {boolean} isActive - Filter by active state
 * @returns {Promise<any>} Response from backend
 */
export const getUsersApi = async (role = "", search = "", isActive = null, page = null, pageSize = null) => {
  const params = new URLSearchParams();
  if (role) params.append("role", role);
  if (search) params.append("search", search);
  if (isActive !== null) params.append("is_active", String(isActive));
  if (page) params.append("page", String(page));
  if (pageSize) params.append("page_size", String(pageSize));

  const qs = params.toString();
  return await commonAPI("GET", `${api}/admin/users/${qs ? `?${qs}` : ""}`, {});
};

export const getUsersByQueryApi = async (query = "") => {
  return await commonAPI("GET", `${api}/admin/users/${query ? `?${query}` : ""}`, {});
};

/**
 * Update user details
 * @param {string} id - User ID (UUID)
 * @param {object} reqBody - Request body with first_name, last_name, phone, is_active
 * @returns {Promise<any>} Response from backend
 */
export const updateUserApi = async (id, reqBody) => {
  return await commonAPI("PUT", `${api}/admin/users/${id}/`, reqBody);
};

export const deactivateUserApi = async (id) => {
  return await commonAPI("DELETE", `${api}/admin/users/${id}/`, {});
};

export const activateUserApi = async (id, data = { is_active: true }, reqHeader) => {
  const reqBody = typeof data === "boolean" ? { is_active: data } : { is_active: true, ...data };
  return await commonAPI("POST", `${api}/admin/users/${id}/activate/`, reqBody, reqHeader);
};

export const adminUserActivateApi = activateUserApi;

/**
 * Change a user's role (Admin only)
 * @param {string} id - User ID (UUID)
 * @param {string} role - The new role ('customer', 'staff', 'manager', 'admin')
 * @returns {Promise<any>} Response from backend
 */
export const changeUserRoleApi = async (id, role) => {
  return await commonAPI("POST", `${api}/admin/users/${id}/role/`, { role });
};

export const getStaffListApi = async () => {
  return await commonAPI("GET", `${api}/admin/staff/`, "");
};

export const createStaffApi = async (reqBody) => {
  return await commonAPI("POST", `${api}/admin/staff/`, reqBody);
};
