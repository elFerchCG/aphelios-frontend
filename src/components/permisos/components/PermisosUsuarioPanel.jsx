import React from "react";
import { Alert, Box, Button, Chip, CircularProgress, Paper, Stack, Typography } from "@mui/material";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import AppDataGrid from "../../common/AppDataGrid";
import { toolbarButtonSx } from "../../common/formStyles";

export default function PermisosUsuarioPanel({
  errorUsuario, detalleUsuario, catalogo, filtroEstado, setFiltroEstado,
  rowsUsuarioFiltradas, columnsUsuario, loadingUsuario, setOpenEditarUsuario
}) {
  return (
        <Box sx={{ mx: "30px" }}>
          {errorUsuario && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errorUsuario}
            </Alert>
          )}
          {detalleUsuario && (
            <Paper
              elevation={0}
              sx={{
                px: 2.5,
                py: 1.75,
                mb: 2,
                border: "1px solid #e0e0e0",
                borderRadius: 3,
              }}
            >
              <Stack
                direction={{ xs: "column", md: "row" }}
                justifyContent="space-between"
                alignItems={{ xs: "flex-start", md: "center" }}
                spacing={1.5}
              >
                <Box>
                  <Typography
                    variant="subtitle1"
                    fontWeight={700}
                    color="#1a237e"
                  >
                    {detalleUsuario.usuario?.nombre}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Rol: {detalleUsuario.usuario?.rol} · ID:{" "}
                    {detalleUsuario.usuario?.id} · Los permisos del rol se
                    heredan automáticamente.
                  </Typography>
                </Box>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Chip
                    size="small"
                    label={`Heredados del rol · ${detalleUsuario.permisoIdsRol?.length || 0}`}
                  />
                  <Chip
                    size="small"
                    color="info"
                    variant="outlined"
                    label={`Excepciones · ${detalleUsuario.excepciones?.length || 0}`}
                  />
                  <Chip
                    size="small"
                    clickable
                    onClick={() => setFiltroEstado("asignados")}
                    color={filtroEstado === "asignados" ? "primary" : "success"}
                    label={`Permitidos · ${detalleUsuario.permisosEfectivos?.length || 0}`}
                  />
                  <Chip
                    size="small"
                    clickable
                    onClick={() => setFiltroEstado("no_asignados")}
                    color={
                      filtroEstado === "no_asignados" ? "primary" : "default"
                    }
                    variant={
                      filtroEstado === "no_asignados" ? "filled" : "outlined"
                    }
                    label={`No permitidos · ${Math.max(0, catalogo.length - (detalleUsuario.permisosEfectivos?.length || 0))}`}
                  />
                </Stack>
              </Stack>
            </Paper>
          )}
          <Paper
            elevation={0}
            sx={{
              borderRadius: 3,
              border: "1px solid #e0e0e0",
              overflow: "hidden",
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
              {/* TÍTULO Y DESCRIPCIÓN */}
              <Box>
                <Typography variant="h6" fontWeight={700}>
                  Permisos individuales
                </Typography>

                <Typography variant="body2" color="text.secondary">
                  {detalleUsuario
                    ? `${rowsUsuarioFiltradas.length} permisos encontrados. Los heredados del rol se muestran como informativos; las excepciones se administran en el modal.`
                    : "Busca y selecciona un usuario para consultar sus accesos."}
                </Typography>
              </Box>

              {/* BOTÓN EDITAR */}
              <Button
                variant="contained"
                startIcon={<EditOutlinedIcon />}
                disabled={!detalleUsuario}
                onClick={() => setOpenEditarUsuario(true)}
                sx={toolbarButtonSx}
              >
                Editar permisos
              </Button>
            </Box>
            {loadingUsuario ? (
              <Box display="flex" justifyContent="center" py={8}>
                <CircularProgress />
              </Box>
            ) : detalleUsuario ? (
              <AppDataGrid
                rows={rowsUsuarioFiltradas}
                columns={columnsUsuario}
                getRowId={(row) => row.id}
                exportFileName="permisos-individuales-aphelios"
                initialColumnVisibilityModel={{ clave: false }}
              />
            ) : (
              <Box p={4}>
                <Alert severity="info">
                  Busca y selecciona un usuario por nombre para ver sus permisos.
                </Alert>
              </Box>
            )}
          </Paper>
        </Box>
  );
}
