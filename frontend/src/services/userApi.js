// Kept for the activation page; delegates to the new API layer.
import { authApi } from "./campusApi";

export const userApi = {
  validateInvite: (token) => authApi.validateInvite(token),
  completeInvite: (token, password) => authApi.completeInvite(token, password),
};
