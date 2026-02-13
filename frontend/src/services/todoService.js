import api, { formatApiError } from "../utils/api";

const handleError = (error) => {
  throw formatApiError(error);
};

export const fetchTodos = async (params = {}) => {
  try {
    const response = await api.get("/api/todos", { params });
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const createTodo = async (payload) => {
  try {
    const response = await api.post("/api/todos", payload);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const updateTodo = async (id, payload) => {
  try {
    const response = await api.put(`/api/todos/${id}`, payload);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const toggleTodo = async (id) => {
  try {
    const response = await api.patch(`/api/todos/${id}/toggle`);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const deleteTodo = async (id) => {
  try {
    const response = await api.delete(`/api/todos/${id}`);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export default {
  fetchTodos,
  createTodo,
  updateTodo,
  toggleTodo,
  deleteTodo,
};
