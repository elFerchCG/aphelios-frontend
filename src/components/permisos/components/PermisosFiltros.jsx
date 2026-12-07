import React from "react";
import { Autocomplete, Box, Button, CircularProgress, FormControl, InputLabel, MenuItem, Select, Stack, TextField, Typography } from "@mui/material";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import PageToolbarCard from "../../common/PageToolbarCard";
import { toolbarFieldSx, toolbarButtonSx } from "../../common/formStyles";

export default function PermisosFiltros({
  pestana, roles, rolId, setRolId, loadingInicial,
  usuariosOpciones, usuarioSeleccionado, setUsuarioSeleccionado,
  busquedaUsuario, setBusquedaUsuario, loadingUsuarios, cargarPermisosUsuario,
  setDetalleUsuario, busqueda, setBusqueda, filtroEstado, setFiltroEstado,
  filtroTipo, setFiltroTipo, limpiarFiltros, actualizar
}) {
  return (
      <PageToolbarCard>
        <Stack
          direction={{ xs: "column", md: "row" }}
          alignItems={{ xs: "stretch", md: "center" }}
          spacing={2}
          flexWrap="wrap"
          useFlexGap
        >
          {pestana === 0 ? (
            <FormControl
              size="small"
              sx={{
                ...toolbarFieldSx,
                minWidth: 230,
                flex: { md: "0 1 270px" },
              }}
            >
              <InputLabel id="permisos-rol-label">Seleccionar rol</InputLabel>

              <Select
                labelId="permisos-rol-label"
                label="Seleccionar rol"
                value={rolId}
                onChange={(event) => setRolId(event.target.value)}
                disabled={loadingInicial}
              >
                {roles.map((rol) => (
                  <MenuItem key={rol.id} value={Number(rol.id)}>
                    {rol.descripcion}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          ) : (
            <Autocomplete
              options={usuariosOpciones}
              value={usuarioSeleccionado}
              inputValue={busquedaUsuario}
              loading={loadingUsuarios}
              filterOptions={(options) => options}
              isOptionEqualToValue={(option, value) =>
                Number(option.id) === Number(value.id)
              }
              getOptionLabel={(option) => option.nombre || ""}
              onInputChange={(_, value, reason) => {
                if (reason === "input" || reason === "clear") {
                  setBusquedaUsuario(value);
                }
              }}
              onChange={(_, usuario) => {
                setUsuarioSeleccionado(usuario);

                if (usuario) {
                  setBusquedaUsuario(usuario.nombre);
                  cargarPermisosUsuario(usuario.id);
                } else {
                  setDetalleUsuario(null);
                }
              }}
              noOptionsText="No se encontraron usuarios"
              loadingText="Buscando usuarios..."
              ListboxProps={{
                sx: {
                  maxHeight: 280,
                  overflowY: "auto",
                },
              }}
              renderOption={(props, option) => (
                <li {...props} key={option.id}>
                  <Box>
                    <Typography variant="body2" fontWeight={600}>
                      {option.nombre}
                    </Typography>

                    <Typography variant="caption" color="text.secondary">
                      {option.rol} · ID {option.id}
                    </Typography>
                  </Box>
                </li>
              )}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Buscar usuario"
                  placeholder="Escribe el nombre del usuario"
                  size="small"
                  sx={toolbarFieldSx}
                  InputProps={{
                    ...params.InputProps,
                    endAdornment: (
                      <>
                        {loadingUsuarios && (
                          <CircularProgress color="inherit" size={18} />
                        )}
                        {params.InputProps.endAdornment}
                      </>
                    ),
                  }}
                />
              )}
              sx={{
                minWidth: 250,
                flex: { md: "1 1 300px" },
              }}
            />
          )}

          <TextField
            size="small"
            label="Buscar permiso"
            placeholder="Módulo, nombre o clave"
            value={busqueda}
            onChange={(event) => setBusqueda(event.target.value)}
            InputProps={{
              startAdornment: (
                <SearchOutlinedIcon sx={{ mr: 1, color: "text.secondary" }} />
              ),
            }}
            sx={{
              ...toolbarFieldSx,
              minWidth: 220,
              flex: { md: "1 1 250px" },
            }}
          />

          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel id="permisos-estado-label">Estado</InputLabel>

            <Select
              labelId="permisos-estado-label"
              label="Estado"
              value={filtroEstado}
              onChange={(event) => setFiltroEstado(event.target.value)}
            >
              <MenuItem value="todos">Todos</MenuItem>
              <MenuItem value="asignados">Asignados</MenuItem>
              <MenuItem value="no_asignados">Sin asignar</MenuItem>
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel id="permisos-tipo-label">Tipo</InputLabel>

            <Select
              labelId="permisos-tipo-label"
              label="Tipo"
              value={filtroTipo}
              onChange={(event) => setFiltroTipo(event.target.value)}
            >
              <MenuItem value="todos">Todos</MenuItem>
              <MenuItem value="modulo">Módulo</MenuItem>
              <MenuItem value="componente">Componente</MenuItem>
              <MenuItem value="accion">Acción</MenuItem>
              <MenuItem value="operacion">Operación</MenuItem>
            </Select>
          </FormControl>

          <Button
            variant="outlined"
            color="inherit"
            onClick={limpiarFiltros}
            sx={{
              ...toolbarButtonSx,
              backgroundColor: "transparent",
              color: "#546e7a",
              border: "1px solid #cfd8dc",
              "&:hover": {
                backgroundColor: "#eceff1",
                borderColor: "#90a4ae",
              },
            }}
          >
            Limpiar
          </Button>

          <Button
            variant="contained"
            startIcon={<RefreshOutlinedIcon />}
            onClick={actualizar}
            disabled={loadingInicial}
            sx={toolbarButtonSx}
          >
            Actualizar
          </Button>
        </Stack>
      </PageToolbarCard>
  );
}
