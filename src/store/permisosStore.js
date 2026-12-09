
import { create } from "zustand";
import api from "../services/api";

// ============================================================
// ESTADO INICIAL
// ============================================================

const estadoInicial = {
  permisos: [],
  usuarioId: null,
  cargando: false,
  cargado: false,
  error: null,
};

// Identificador para invalidar solicitudes anteriores
let solicitudActual = 0;

// ============================================================
// STORE GLOBAL DE PERMISOS - APHELIOS
// ============================================================

const usePermisosStore = create((set, get) => ({
  ...estadoInicial,

  // ==========================================================
  // CARGAR PERMISOS EFECTIVOS
  // ==========================================================

  cargarPermisos: async () => {
    const token = localStorage.getItem("token");

    // Cada carga invalida cualquier solicitud anterior
    const solicitudId = ++solicitudActual;

    if (!token) {
      set({ ...estadoInicial });
      return false;
    }

    set({
      permisos: [],
      usuarioId: null,
      cargando: true,
      cargado: false,
      error: null,
    });

    try {
      const response = await api.get(
        "/permisos/misPermisos",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      // Ignorar respuestas antiguas
      if (
        solicitudId !== solicitudActual ||
        localStorage.getItem("token") !== token
      ) {
        return false;
      }

      const data = response.data;

      if (
        data?.ok !== true ||
        !Array.isArray(data.permisos) ||
        !Number.isSafeInteger(Number(data.usuarioId)) ||
        Number(data.usuarioId) <= 0
      ) {
        throw new Error(
          "La respuesta de permisos del servidor no es válida."
        );
      }

      // Normalizar y eliminar permisos duplicados
      const permisos = [
        ...new Set(
          data.permisos
            .filter(
              (permiso) =>
                typeof permiso === "string" &&
                permiso.trim().length > 0
            )
            .map((permiso) => permiso.trim())
        ),
      ];

      set({
        permisos,
        usuarioId: Number(data.usuarioId),
        cargando: false,
        cargado: true,
        error: null,
      });

      return true;
    } catch (error) {
      // No permitir que un error antiguo afecte
      // una sesión nueva
      if (
        solicitudId !== solicitudActual ||
        localStorage.getItem("token") !== token
      ) {
        return false;
      }

      console.error(
        "[PermisosStore] Error al cargar permisos:",
        error
      );

      set({
        permisos: [],
        usuarioId: null,
        cargando: false,
        cargado: false,
        error:
          error?.response?.data?.message ||
          error.message ||
          "No fue posible obtener los permisos.",
      });

      return false;
    }
  },

  // ==========================================================
  // REFRESCAR PERMISOS
  // ==========================================================

  refrescarPermisos: async () => {
    return get().cargarPermisos();
  },

  // ==========================================================
  // VERIFICAR UN PERMISO
  // ==========================================================

  tienePermiso: (clave) => {
    const { permisos, cargado } = get();

    if (
      !cargado ||
      typeof clave !== "string" ||
      !clave.trim()
    ) {
      return false;
    }

    return permisos.includes(clave);
  },

  // ==========================================================
  // VERIFICAR TODOS LOS PERMISOS
  // ==========================================================

  tieneTodos: (claves = []) => {
    const { permisos, cargado } = get();

    if (
      !cargado ||
      !Array.isArray(claves) ||
      claves.length === 0
    ) {
      return false;
    }

    return claves.every(
      (clave) =>
        typeof clave === "string" &&
        permisos.includes(clave)
    );
  },

  // ==========================================================
  // VERIFICAR AL MENOS UN PERMISO
  // ==========================================================

  tieneAlguno: (claves = []) => {
    const { permisos, cargado } = get();

    if (
      !cargado ||
      !Array.isArray(claves) ||
      claves.length === 0
    ) {
      return false;
    }

    return claves.some(
      (clave) =>
        typeof clave === "string" &&
        permisos.includes(clave)
    );
  },

  // ==========================================================
  // LIMPIAR PERMISOS
  // ==========================================================

  limpiarPermisos: () => {
    // Invalida peticiones pendientes
    solicitudActual++;

    set({ ...estadoInicial });
  },
}));

export default usePermisosStore;
