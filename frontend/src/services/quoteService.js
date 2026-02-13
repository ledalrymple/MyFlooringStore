import api from "../utils/api";

export const fetchMyQuotes = async () => {
  const res = await api.get("/api/customers/me/quotes");
  return res.data || [];
};

export const fetchQuotesAdmin = async () => {
  const res = await api.get("/api/admin/quotes");
  return res.data || [];
};

export default {
  fetchMyQuotes,
  fetchQuotesAdmin,
};
