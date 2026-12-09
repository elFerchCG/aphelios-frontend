import React from "react";
import { Alert, Box, Button, Chip, CircularProgress, LinearProgress, Paper, Stack, Typography } from "@mui/material";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import AppDataGrid from "../../common/AppDataGrid";
import { toolbarButtonSx } from "../../common/formStyles";

export default function PermisosRolPanel({
  detalleRol, totalAsignados, totalDisponibles, totalSinAsignar,
  filtroEstado, setFiltroEstado, errorCarga, rowsFiltradas, columns,
  loadingInicial, loadingRol, setOpenEditar
}) {
  return (
        <>
          {/* RESUMEN COMPACTO Y FILTROS RÁPIDOS */}
          <Paper
            elevation={0}
            sx={{
              mx: "30px",
              mb: 2,
              px: 2.5,
              py: 1.75,
              borderRadius: 3,
              border: "1px solid #e0e0e0",
              backgroundColor: "rgba(255, 255, 255, 0.72)",
            }}
          >
            <Stack
              direction={{ xs: "column", sm: "row" }}
              alignItems={{ xs: "stretch", sm: "center" }}
              justifyContent="space-between"
              spacing={1.5}
            >
              <Box>
                <Typography
                  variant="subtitle1"
                  fontWeight={700}
                  color="#1a237e"
                >
                  Resumen de {detalleRol?.rol?.descripcion || "rol"}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {totalAsignados} de {totalDisponibles} permisos asignados
                </Typography>
              </Box>
              <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                <Chip
                  size="small"
                  clickable
                  onClick={() => setFiltroEstado("todos")}
                  label={`Todos · ${totalDisponibles}`}
                  color={filtroEstado === "todos" ? "primary" : "default"}
                  variant={filtroEstado === "todos" ? "filled" : "outlined"}
                />
                <Chip
                  size="small"
                  clickable
                  onClick={() => setFiltroEstado("asignados")}
                  label={`Asignados · ${totalAsignados}`}
                  color={filtroEstado === "asignados" ? "primary" : "default"}
                  variant={filtroEstado === "asignados" ? "filled" : "outlined"}
                />
                <Chip
                  size="small"
                  clickable
                  onClick={() => setFiltroEstado("no_asignados")}
                  label={`Sin asignar · ${totalSinAsignar}`}
                  color={
                    filtroEstado === "no_asignados" ? "primary" : "default"
                  }
                  variant={
                    filtroEstado === "no_asignados" ? "filled" : "outlined"
                  }
                />
              </Stack>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={
                totalDisponibles ? (totalAsignados / totalDisponibles) * 100 : 0
              }
              sx={{ mt: 1.5, height: 6, borderRadius: 5, bgcolor: "#e3f2fd" }}
            />
          </Paper>

          {/* ======================================================
          ERRORES
      ====================================================== */}

          {errorCarga && (
            <Box sx={{ mx: "30px", mb: 2 }}>
              <Alert severity="error">
                No fue posible cargar la información.
              </Alert>
            </Box>
          )}

          {/* ======================================================
          TABLA ESTÁNDAR
      ====================================================== */}

          <Box sx={{ mx: "30px" }}>
            <Paper
              elevation={0}
              sx={{
                borderRadius: 3,
                border: "1px solid #e0e0e0",
                overflow: "hidden",
                backgroundColor: "rgba(255, 255, 255, 0.72)",
              }}
            >
              <Box
                sx={{
                  p: 2,
                  borderBottom: "1px solid #e0e0e0",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 2,
                  flexWrap: "wrap",
                }}
              >
                <Box>
                  <Typography variant="h6" fontWeight={700}>
                    Permisos de {detalleRol?.rol?.descripcion || "rol"}
                  </Typography>

                  <Typography variant="body2" color="text.secondary">
                    {rowsFiltradas.length} permisos encontrados
                  </Typography>
                </Box>

                <Button
                  variant="contained"
                  startIcon={<EditOutlinedIcon />}
                  disabled={!detalleRol || loadingRol}
                  onClick={() => setOpenEditar(true)}
                  sx={toolbarButtonSx}
                >
                  Editar permisos
                </Button>
              </Box>

              {loadingInicial && !detalleRol ? (
                <Box display="flex" justifyContent="center" py={8}>
                  <CircularProgress />
                </Box>
              ) : (
                <AppDataGrid
                  rows={rowsFiltradas}
                  columns={columns}
                  loading={loadingRol}
                  getRowId={(row) => row.id}
                  exportFileName="permisos-aphelios"
                  initialColumnVisibilityModel={{
                    clave: false,
                  }}
                />
              )}
            </Paper>
          </Box>

        </>
  );
}
