
import React from "react";
import { Navigate } from "react-router-dom";
import { Box, CircularProgress, Typography, Button } from "@mui/material";

import usePermisosStore from "../store/permisosStore";

const PermissionRoute = ({ permiso, children }) => {
  const permisos = usePermisosStore((state) => state.permisos);
  const cargando = usePermisosStore((state) => state.cargando);
  const cargado = usePermisosStore((state) => state.cargado);
  const error = usePermisosStore((state) => state.error);
  const refrescarPermisos = usePermisosStore(
    (state) => state.refrescarPermisos
  );

  if (cargando) {
    return (
      <Box
        sx={{
          minHeight: "60vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "column",
          gap: 2,
        }}
      >
        <CircularProgress />
        <Typography>
          Verificando permisos...
        </Typography>
      </Box>
    );
  }

  if (!cargado && error) {
    return (
      <Box
        sx={{
          minHeight: "60vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "column",
          gap: 2,
          px: 3,
          textAlign: "center",
        }}
      >
        <Typography variant="h6">
          No fue posible verificar tus permisos.
        </Typography>

        <Typography color="text.secondary">
          {error}
        </Typography>

        <Button
          variant="contained"
          onClick={() => refrescarPermisos()}
        >
          Reintentar
        </Button>
      </Box>
    );
  }

  if (!cargado) {
    return (
      <Box
        sx={{
          minHeight: "60vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Typography>
          Esperando verificación de permisos...
        </Typography>
      </Box>
    );
  }

  if (!permisos.includes(permiso)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
};

export default PermissionRoute;
