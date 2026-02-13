import api, { formatApiError } from "../utils/api";

const handleError = (error) => {
  throw formatApiError(error);
};

export const getNotes = async ({ targetType, targetId }) => {
  try {
    const response = await api.get("/api/notes", {
      params: { targetType, targetId },
    });
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const createNote = async ({ targetType, targetId, text }) => {
  try {
    const response = await api.post("/api/notes", { targetType, targetId, text });
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const deleteNote = async (id) => {
  try {
    const response = await api.delete(`/api/notes/${id}`);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export default {
  getNotes,
  createNote,
  deleteNote,
};
