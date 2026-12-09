import React, { useMemo, useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Checkbox,
  Chip,
  FormControl,
  MenuItem,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
  InputAdornment,
  Alert,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import SearchIcon from "@mui/icons-material/Search";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { agruparPermisos } from "../utils/permisosAgrupacion";

const OPERACIONES = [
  { clave: "ver", titulo: "Ver" },
  { clave: "crear", titulo: "Crear" },
  { clave: "actualizar", titulo: "Actualizar" },
  { clave: "eliminar", titulo: "Eliminar" },
  { clave: "especial", titulo: "Otras acciones" },
];

const normalizar = (texto) =>
  String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/**
 * Matriz compartida para permisos por rol e individuales.
 *
 * Props:
 * - modo: "rol" | "usuario"
 * - catalogo: array de permisos de GET /permisos/catalogo
 * - modulos: array de GET /permisos/modulos
 * - seleccionados: array de IDs para modo rol
 * - onSeleccionadosChange: (ids: number[]) => void
 * - permisoIdsRol: array de IDs heredados, para modo usuario
 * - excepciones: array de { permisoId, efecto } (o { permiso_id, efecto })
 * - onExcepcionesChange: (excepciones: {permisoId, efecto}[]) => void
 *
 * Componente controlado: no guarda datos en el backend.
 */
export default function PermisosMatriz({
  modo = "rol",
  catalogo = [],
  modulos = [],
  seleccionados = [],
  onSeleccionadosChange,
  permisoIdsRol = [],
  excepciones = [],
  onExcepcionesChange,
  disabled = false,
  permisosBloqueados = [],
}) {
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [expandidos, setExpandidos] = useState({});

  const esUsuario = modo === "usuario";
  const bloqueadoPorRol = (permiso) => !esUsuario && permisosBloqueados.includes(permiso.clave);
  const grupos = useMemo(
    () => agruparPermisos(catalogo, modulos),
    [catalogo, modulos],
  );
  const idsSeleccionados = useMemo(
    () => new Set(seleccionados.map(Number)),
    [seleccionados],
  );
  const idsRol = useMemo(
    () => new Set(permisoIdsRol.map(Number)),
    [permisoIdsRol],
  );
  const mapaExcepciones = useMemo(
    () => new Map(
      excepciones.map((item) => [
        Number(item.permisoId ?? item.permiso_id),
        item.efecto,
      ]),
    ),
    [excepciones],
  );

  const tieneAcceso = (permiso) => {
    const id = Number(permiso.id);
    if (!esUsuario) return idsSeleccionados.has(id);
    if (permiso.exclusivoRol) return idsRol.has(id);
    const efecto = mapaExcepciones.get(id);
    return efecto === "permitir" || (efecto !== "denegar" && idsRol.has(id));
  };

  const visible = (permiso, modulo, area) => {
    const texto = normalizar([
      permiso.nombre,
      permiso.clave,
      modulo.nombre,
      area.nombre,
    ].join(" "));
    if (!texto.includes(normalizar(busqueda.trim()))) return false;
    if (filtro === "permitidos") return tieneAcceso(permiso);
    if (filtro === "no_permitidos") return !tieneAcceso(permiso);
    if (filtro === "excepciones") return mapaExcepciones.has(Number(permiso.id));
    return true;
  };

  const areasVisibles = useMemo(
    () => grupos.map((area) => ({
      ...area,
      modulos: area.modulos.map((modulo) => ({
        ...modulo,
        permisos: modulo.permisos.filter((p) => visible(p, modulo, area)),
      })).filter((m) => m.permisos.length > 0),
    })).filter((area) => area.modulos.length > 0),
    // visible depends on the controlled selection and filters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [grupos, busqueda, filtro, esUsuario, idsSeleccionados, idsRol, mapaExcepciones],
  );

  const cambiarSeleccion = (id, checked) => {
    const siguiente = new Set(idsSeleccionados);
    if (checked) siguiente.add(id);
    else siguiente.delete(id);
    onSeleccionadosChange?.([...siguiente].sort((a, b) => a - b));
  };

  // Selección masiva solo de permisos visibles, activos y editables.
  const permisosEditables = (permisos) =>
    permisos.filter(
      (permiso) =>
        Number(permiso.activo) === 1 && !bloqueadoPorRol(permiso),
    );

  const estadoSeleccionGrupo = (permisos) => {
    const editables = permisosEditables(permisos);
    const cantidad = editables.filter((permiso) =>
      idsSeleccionados.has(Number(permiso.id)),
    ).length;
    return {
      cantidad: editables.length,
      checked: editables.length > 0 && cantidad === editables.length,
      indeterminate: cantidad > 0 && cantidad < editables.length,
    };
  };

  const cambiarSeleccionGrupo = (permisos, checked) => {
    if (disabled || esUsuario) return;
    const siguiente = new Set(idsSeleccionados);
    permisosEditables(permisos).forEach((permiso) => {
      const id = Number(permiso.id);
      if (checked) siguiente.add(id);
      else siguiente.delete(id);
    });
    onSeleccionadosChange?.([...siguiente].sort((a, b) => a - b));
  };

  const cambiarExcepcion = (id, efecto) => {
    const mapa = new Map(mapaExcepciones);
    if (efecto === "heredar") mapa.delete(id);
    else mapa.set(id, efecto);
    onExcepcionesChange?.(
      [...mapa.entries()]
        .map(([permisoId, valor]) => ({ permisoId, efecto: valor }))
        .sort((a, b) => a.permisoId - b.permisoId),
    );
  };

  const renderPermiso = (permiso) => {
    const id = Number(permiso.id);
    const heredado = idsRol.has(id);
    const efecto = mapaExcepciones.get(id) || "heredar";
    const bloqueado = disabled || Number(permiso.activo) !== 1 || (esUsuario && permiso.exclusivoRol) || bloqueadoPorRol(permiso);
    const etiqueta = permiso.nombre || permiso.clave;

    return (
      <Box
        key={id}
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 1.5,
          py: 1,
          px: 1.5,
          borderBottom: "1px solid #edf0f4",
          "&:last-child": { borderBottom: "none" },
        }}
      >
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
            <Typography variant="body2" fontWeight={600}>{etiqueta}</Typography>
            {((esUsuario && permiso.exclusivoRol) || bloqueadoPorRol(permiso)) && (
              <Tooltip title={esUsuario ? "Este permiso solo se administra mediante roles" : "Permiso obligatorio para este rol"}>
                <LockOutlinedIcon fontSize="inherit" color="disabled" />
              </Tooltip>
            )}
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
            {permiso.clave}
            {esUsuario && (heredado ? " · Incluido en el rol" : " · No incluido en el rol")}
          </Typography>
        </Box>
        {esUsuario ? (
          <Stack direction="row" alignItems="center" spacing={1}>
            <Chip
              size="small"
              variant="outlined"
              color={tieneAcceso(permiso) ? "success" : "default"}
              label={tieneAcceso(permiso) ? "Permitido" : "Sin acceso"}
              sx={{ display: { xs: "none", sm: "inline-flex" } }}
            />
            <FormControl size="small" sx={{ minWidth: { xs: 105, sm: 122 } }}>
              <Select
                value={permiso.exclusivoRol ? "heredar" : efecto}
                disabled={bloqueado}
                onChange={(event) => cambiarExcepcion(id, event.target.value)}
                aria-label={`Excepción para ${etiqueta}`}
              >
                <MenuItem value="heredar">Heredar</MenuItem>
                {!heredado && <MenuItem value="permitir">Permitir</MenuItem>}
                {heredado && <MenuItem value="denegar">Denegar</MenuItem>}
              </Select>
            </FormControl>
          </Stack>
        ) : (
          <Checkbox
            checked={idsSeleccionados.has(id)}
            disabled={bloqueado}
            onChange={(event) => cambiarSeleccion(id, event.target.checked)}
            inputProps={{ "aria-label": `Asignar ${etiqueta}` }}
            size="small"
          />
        )}
      </Box>
    );
  };

  return (
    <Box>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 2 }}>
        <TextField
          fullWidth
          size="small"
          label="Buscar módulo o permiso"
          value={busqueda}
          onChange={(event) => setBusqueda(event.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>
            ),
          }}
        />
        <FormControl size="small" sx={{ minWidth: 170 }}>
          <Select value={filtro} onChange={(event) => setFiltro(event.target.value)}>
            <MenuItem value="todos">Todos</MenuItem>
            <MenuItem value="permitidos">Con acceso</MenuItem>
            <MenuItem value="no_permitidos">Sin acceso</MenuItem>
            {esUsuario && <MenuItem value="excepciones">Solo excepciones</MenuItem>}
          </Select>
        </FormControl>
      </Stack>

      {!esUsuario && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
          Las casillas de área y módulo afectan solo a los permisos visibles y editables.
          Los permisos protegidos y los inactivos se conservan.
        </Typography>
      )}

      {esUsuario && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Heredar respeta el rol. Solo puedes permitir permisos que no estén en el rol o denegar permisos heredados. Configuración es exclusiva del rol.
        </Alert>
      )}

      {areasVisibles.length === 0 && (
        <Typography color="text.secondary" variant="body2" sx={{ py: 3, textAlign: "center" }}>
          No se encontraron permisos con los filtros seleccionados.
        </Typography>
      )}

      {areasVisibles.map((area) => {
        const permisosArea = area.modulos.flatMap((m) => m.permisos);
        const asignados = permisosArea.filter(tieneAcceso).length;
        const expandido = expandidos[area.clave] ?? Boolean(busqueda.trim());
        return (
          <Accordion
            key={area.clave}
            expanded={expandido}
            onChange={(_, value) => setExpandidos((prev) => ({ ...prev, [area.clave]: value }))}
            disableGutters
            elevation={0}
            sx={{ mb: 1.5, border: "1px solid #e0e4eb", borderRadius: "10px !important", "&:before": { display: "none" } }}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ bgcolor: "#f5f8fc", borderRadius: 2 }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ width: "100%", flexWrap: "wrap" }}>
                {!esUsuario && (() => {
                  const estado = estadoSeleccionGrupo(permisosArea);
                  return (
                    <Tooltip title="Seleccionar o quitar permisos visibles de esta área">
                      <span>
                        <Checkbox
                          size="small"
                          checked={estado.checked}
                          indeterminate={estado.indeterminate}
                          disabled={disabled || estado.cantidad === 0}
                          onClick={(event) => event.stopPropagation()}
                          onFocus={(event) => event.stopPropagation()}
                          onChange={(event) => cambiarSeleccionGrupo(permisosArea, event.target.checked)}
                          inputProps={{ "aria-label": `Seleccionar permisos visibles del área ${area.nombre}` }}
                        />
                      </span>
                    </Tooltip>
                  );
                })()}
                <Typography fontWeight={700} color="#1a237e">{area.nombre}</Typography>
                <Chip size="small" variant="outlined" label={`${asignados}/${permisosArea.length} con acceso`} />
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ p: { xs: 1, sm: 2 } }}>
              {area.modulos.map((modulo) => {
                const porOperacion = OPERACIONES.map((op) => ({
                  ...op,
                  permisos: modulo.permisos.filter((p) => p.operacion === op.clave),
                })).filter((op) => op.permisos.length > 0);
                return (
                  <Box key={modulo.clave} sx={{ mb: 2, "&:last-child": { mb: 0 } }}>
                    <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mb: 1, px: 0.5 }}>
                      {!esUsuario && (() => {
                        const estado = estadoSeleccionGrupo(modulo.permisos);
                        return (
                          <Tooltip title="Seleccionar o quitar permisos visibles de este módulo">
                            <span>
                              <Checkbox
                                size="small"
                                checked={estado.checked}
                                indeterminate={estado.indeterminate}
                                disabled={disabled || estado.cantidad === 0}
                                onChange={(event) => cambiarSeleccionGrupo(modulo.permisos, event.target.checked)}
                                inputProps={{ "aria-label": `Seleccionar permisos visibles del módulo ${modulo.nombre}` }}
                              />
                            </span>
                          </Tooltip>
                        );
                      })()}
                      <Typography variant="subtitle2" fontWeight={700}>
                        {modulo.nombre}
                      </Typography>
                    </Stack>
                    {/* Las categorías ocupan todo el ancho; las tarjetas se adaptan
                        al espacio REAL disponible, incluso dentro del modal. */}
                    <Stack spacing={1.5}>
                      {porOperacion.map((op) => (
                        <Box
                          key={op.clave}
                          sx={{
                            border: "1px solid #e4e8ee",
                            borderRadius: 2,
                            overflow: "hidden",
                            minWidth: 0,
                          }}
                        >
                          <Box
                            sx={{
                              px: 1.5,
                              py: 0.75,
                              bgcolor: "#f8fafc",
                              borderBottom: "1px solid #e4e8ee",
                            }}
                          >
                            <Typography variant="caption" fontWeight={700} color="text.secondary">
                              {op.titulo} · {op.permisos.length}
                            </Typography>
                          </Box>
                          <Box
                            sx={{
                              display: "grid",
                              // auto-fit se adapta al ancho del contenedor, no al viewport.
                              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
                              gap: 1,
                              p: 1,
                            }}
                          >
                            {op.permisos.map((permiso) => (
                              <Box
                                key={permiso.id}
                                sx={{
                                  minWidth: 0,
                                  border: "1px solid #e4e8ee",
                                  borderRadius: 1.5,
                                  overflow: "hidden",
                                  bgcolor: "background.paper",
                                }}
                              >
                                {renderPermiso(permiso)}
                              </Box>
                            ))}
                          </Box>
                        </Box>
                      ))}
                    </Stack>
                  </Box>
                );
              })}
            </AccordionDetails>
          </Accordion>
        );
      })}
    </Box>
  );
}
