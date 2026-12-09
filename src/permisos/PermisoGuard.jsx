
import React from "react";
import {
  Box,
  Tooltip,
  Typography,
} from "@mui/material";

import usePermisosStore from "../store/permisosStore";

// ============================================================
// PERMISO GUARD - APHELIOS
// Componente reutilizable para controlar la interfaz
// ============================================================

const PermisoGuard = ({
  permiso,
  permisos,
  operador = "todos",
  modo = "deshabilitar",
  mensaje = "No tienes permisos para realizar esta acción.",
  fallback = null,
  children,
}) => {
  const permisosUsuario = usePermisosStore(
    (state) => state.permisos
  );

  const cargado = usePermisosStore(
    (state) => state.cargado
  );

  const cargando = usePermisosStore(
    (state) => state.cargando
  );

  // ==========================================================
  // NORMALIZAR PERMISOS REQUERIDOS
  // ==========================================================

  const requeridos = [
    ...(typeof permiso === "string" ? [permiso] : []),
    ...(Array.isArray(permisos) ? permisos : []),
  ].filter(
    (clave) =>
      typeof clave === "string" &&
      clave.trim().length > 0
  );

  // ==========================================================
  // EVALUAR AUTORIZACIÓN
  // ==========================================================

  const autorizado =
    cargado &&
    requeridos.length > 0 &&
    (operador === "alguno"
      ? requeridos.some((clave) =>
          permisosUsuario.includes(clave)
        )
      : requeridos.every((clave) =>
          permisosUsuario.includes(clave)
        ));

  // ==========================================================
  // USUARIO AUTORIZADO
  // ==========================================================

  if (autorizado) {
    return <>{children}</>;
  }

  // ==========================================================
  // OCULTAR
  // ==========================================================

  if (modo === "ocultar") {
    return null;
  }

  // ==========================================================
  // REEMPLAZAR
  // ==========================================================

  if (modo === "reemplazar") {
    return fallback;
  }

  // ==========================================================
  // DESHABILITAR + TOOLTIP
  // ==========================================================

  const textoTooltip =
    cargando || !cargado
      ? "Verificando permisos..."
      : mensaje;

  return (
    <Tooltip
      title={
        <Typography variant="caption">
          {textoTooltip}
        </Typography>
      }
      arrow
      placement="top"
    >
      <Box
        component="span"
        sx={{
          display: "inline-flex",
          alignItems: "center",
          cursor: "not-allowed",

          "& > *": {
            pointerEvents: "none",
            opacity: 0.45,
            filter: "grayscale(1)",
          },
        }}
      >
        {children}
      </Box>
    </Tooltip>
  );
};

export default PermisoGuard;
