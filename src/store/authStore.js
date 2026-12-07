
import { create } from "zustand";
import axios from "axios";
import apiUrl from "../config";
import { jwtDecode } from "jwt-decode";
import Swal from "sweetalert2";
import usePermisosStore from "./permisosStore";

let logoutTimer;

// ============================================================
// AUTH STORE - APHELIOS
// ============================================================

const useAuthStore = create((set) => ({
  token: localStorage.getItem("token"),
  user: JSON.parse(localStorage.getItem("user") || "null"),

  // ==========================================================
  // INICIAR SESIÓN
  // ==========================================================

  setSession: (token, user) => {
    // Invalidar permisos de cualquier sesión anterior
    usePermisosStore.getState().limpiarPermisos();

    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(user));

    set({ token, user });

    if (logoutTimer) {
      clearTimeout(logoutTimer);
      logoutTimer = null;
    }

    try {
      const decoded = jwtDecode(token);
      const now = Math.floor(Date.now() / 1000);
      const exp = decoded.exp;
      const timeLeftMs = (exp - now) * 1000;

      if (timeLeftMs > 0) {
        // Cargar permisos efectivos del usuario autenticado
        usePermisosStore.getState().cargarPermisos();

        logoutTimer = setTimeout(async () => {
          // Evitar que un temporizador anterior cierre
          // una sesión diferente
          if (localStorage.getItem("token") !== token) {
            return;
          }

          await Swal.fire({
            title: "Sesión expirada",
            text: "Tu sesión ha expirado. Por favor, inicia sesión nuevamente.",
            icon: "info",
            confirmButtonText: "Aceptar",
            allowOutsideClick: false,
            allowEscapeKey: false,
          });

          if (localStorage.getItem("token") !== token) {
            return;
          }

          useAuthStore.getState().logout();
          window.location.href = "/login";
        }, timeLeftMs);
      } else {
        useAuthStore.getState().logout();
        window.location.href = "/login";
      }
    } catch (err) {
      console.error("Error decodificando token:", err);
      useAuthStore.getState().logout();
      window.location.href = "/login";
    }
  },

  // ==========================================================
  // ACTUALIZAR DATOS DEL USUARIO
  // ==========================================================

  updateUser: (changes) => {
    set((state) => {
      const updatedUser = {
        ...state.user,
        ...changes,
      };

      localStorage.setItem(
        "user",
        JSON.stringify(updatedUser)
      );

      return {
        user: updatedUser,
      };
    });
  },

  // ==========================================================
  // CERRAR SESIÓN
  // ==========================================================

  logout: () => {
    // Invalidar y limpiar permisos globales
    usePermisosStore.getState().limpiarPermisos();

    localStorage.removeItem("token");
    localStorage.removeItem("user");

    set({
      token: null,
      user: null,
    });

    if (logoutTimer) {
      clearTimeout(logoutTimer);
      logoutTimer = null;
    }
  },

  // ==========================================================
  // VALIDAR SESIÓN
  // ==========================================================

  validateSession: async () => {
    const token = localStorage.getItem("token");

    if (!token) {
      useAuthStore.getState().logout();
      return false;
    }

    try {
      const response = await axios.get(
        `${apiUrl}/auth/validate`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      // Si la sesión cambió mientras se validaba,
      // no utilizar una respuesta anterior.
      if (localStorage.getItem("token") !== token) {
        return false;
      }

      localStorage.setItem(
        "user",
        JSON.stringify(response.data.user)
      );

      set({
        token,
        user: response.data.user,
      });

      // Obtener los permisos actuales desde el backend
      await usePermisosStore.getState().cargarPermisos();

      return localStorage.getItem("token") === token;
    } catch (error) {
      // No cerrar una sesión nueva por el fallo de
      // una validación perteneciente a una sesión anterior.
      if (localStorage.getItem("token") === token) {
        useAuthStore.getState().logout();
      }

      return false;
    }
  },
}));

export default useAuthStore;
