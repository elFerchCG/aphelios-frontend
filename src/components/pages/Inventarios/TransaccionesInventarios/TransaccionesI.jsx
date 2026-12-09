import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import {
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Chip,
  FormControl,
  GlobalStyles,
  InputLabel,
  LinearProgress,
  ListItemText,
  MenuItem,
  OutlinedInput,
  Paper,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck';
import DataGridTInventario from './DataGridTInventario';
import apiUrl from '../../../../config';

const TIPOS_TRANSACCION = [
  { value: 'entrada', label: 'Entrada' },
  { value: 'salida', label: 'Salida' },
  { value: 'transferencia_entrada', label: 'Transferencia (entrada)' },
  { value: 'transferencia_salida', label: 'Transferencia (salida)' },
];

const FILTROS_INICIALES = {
  producto: '',
  localidad: null, // objeto { id, descripcion } completo para el Autocomplete
  fecha_inicio: '',
  fecha_fin: '',
  usuario: '',
  tipos: [],
  orden_id: '',
};

// Contra /inventario/transacciones/buscar. Sin filtros se muestran los 100
// movimientos más recientes; con filtros se traen todos los resultados en
// bloques del máximo que acepta el backend, varios en paralelo.
const PAGE_SIZE = 100;
const PAGE_SIZE_BLOQUE = 500;
const PETICIONES_PARALELAS = 3;

const fmtNum = (n) => Number(n || 0).toLocaleString('es-MX');

const hayFiltros = (f) =>
  Boolean(
    f.producto.trim() ||
      f.localidad ||
      f.fecha_inicio ||
      f.fecha_fin ||
      f.usuario.trim() ||
      f.tipos.length ||
      f.orden_id
  );

// Una página de /inventario/transacciones/buscar con los filtros dados.
const consultarPagina = (filtrosConsulta, pagina, pageSize) => {
  const params = { page: pagina, pageSize };
  if (filtrosConsulta.producto.trim()) params.producto = filtrosConsulta.producto.trim();
  if (filtrosConsulta.localidad) params.localidad_id = filtrosConsulta.localidad.id;
  if (filtrosConsulta.fecha_inicio) params.fecha_inicio = filtrosConsulta.fecha_inicio;
  if (filtrosConsulta.fecha_fin) params.fecha_fin = filtrosConsulta.fecha_fin;
  if (filtrosConsulta.usuario.trim()) params.usuario = filtrosConsulta.usuario.trim();
  if (filtrosConsulta.tipos.length) params.tipo = filtrosConsulta.tipos.join(',');
  if (filtrosConsulta.orden_id) params.orden_id = filtrosConsulta.orden_id;
  return axios
    .get(`${apiUrl}/inventario/transacciones/buscar`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      params,
    })
    .then((r) => ({
      lista: Array.isArray(r.data?.data) ? r.data.data : [],
      total: Number(r.data?.total) || 0,
    }));
};

// Fecha de hoy en formato YYYY-MM-DD (zona horaria del navegador de quien
// consulta). Esta pantalla es solo historial — no puede haber transacciones
// con fecha futura — así que se usa como tope máximo en "Fecha desde" y
// "Fecha hasta".
const getHoyISO = () => {
  const hoy = new Date();
  const year = hoy.getFullYear();
  const month = String(hoy.getMonth() + 1).padStart(2, '0');
  const day = String(hoy.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const TransaccionesI = () => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [localidades, setLocalidades] = useState([]);
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  // Filtros de la última consulta: "Actualizar" y "Cargar todas" reutilizan
  // estos (no lo que esté escrito sin buscar aún).
  const [filtrosAplicados, setFiltrosAplicados] = useState(FILTROS_INICIALES);
  const [modoFiltrado, setModoFiltrado] = useState(false);
  const [total, setTotal] = useState(0);
  // true si la última consulta trajo (o está trayendo) todos los resultados.
  const [cargaCompleta, setCargaCompleta] = useState(false);
  // { cargadas, total } mientras se traen bloques; null si no hay carga en curso.
  const [progresoCarga, setProgresoCarga] = useState(null);
  // Descarta respuestas de una consulta vieja si el usuario busca de nuevo.
  const consultaRef = useRef(0);
  const [columnVisibilityModel, setColumnVisibilityModel] = useState({
    transaccion_id: false,
    sku: false,
    inventory_id: false,
    producto_id: false,
    localidad_id: false,
  });

  // Carga una búsqueda. Con filtros (o `todas`) trae todos los resultados en
  // bloques y los va agregando a la tabla; sin filtros solo los 100 más recientes.
  const cargarTransacciones = useCallback(async (filtrosConsulta, todas = false) => {
    const idConsulta = ++consultaRef.current;
    const esVigente = () => idConsulta === consultaRef.current;
    const cargarTodo = todas || hayFiltros(filtrosConsulta);
    setLoading(true);
    setProgresoCarga(null);

    let cargadas = 0;
    let totalReal = 0;
    try {
      const primera = await consultarPagina(filtrosConsulta, 1, cargarTodo ? PAGE_SIZE_BLOQUE : PAGE_SIZE);
      if (!esVigente()) return;
      const vistos = new Set(primera.lista.map((r) => r.transaccion_id));
      cargadas = primera.lista.length;
      totalReal = primera.total;
      setRows(primera.lista);
      setTotal(totalReal);
      setFiltrosAplicados(filtrosConsulta);
      setModoFiltrado(hayFiltros(filtrosConsulta));
      setCargaCompleta(cargarTodo);
      setLoading(false);
      if (!cargarTodo || cargadas >= totalReal) return;

      setProgresoCarga({ cargadas, total: totalReal });
      const totalPaginas = Math.ceil(totalReal / PAGE_SIZE_BLOQUE);
      for (let inicio = 2; inicio <= totalPaginas; inicio += PETICIONES_PARALELAS) {
        const paginas = [];
        for (let p = inicio; p < inicio + PETICIONES_PARALELAS && p <= totalPaginas; p += 1) paginas.push(p);
        const resultados = await Promise.all(
          paginas.map((p) => consultarPagina(filtrosConsulta, p, PAGE_SIZE_BLOQUE))
        );
        if (!esVigente()) return;
        // Sin duplicados por si entran movimientos nuevos entre bloques.
        const nuevas = [];
        resultados.forEach(({ lista }) =>
          lista.forEach((fila) => {
            if (!vistos.has(fila.transaccion_id)) {
              vistos.add(fila.transaccion_id);
              nuevas.push(fila);
            }
          })
        );
        cargadas += nuevas.length;
        setRows((prev) => [...prev, ...nuevas]);
        setProgresoCarga({ cargadas, total: totalReal });
      }
    } catch (error) {
      console.error(error);
      if (!esVigente()) return;
      if (cargadas === 0) {
        setRows([]);
        setTotal(0);
        Swal.fire({
          title: 'Error',
          text: 'No se pudieron consultar las transacciones.',
          icon: 'error',
          timer: 5000,
          showCloseButton: true,
        });
      } else {
        Swal.fire({
          title: 'Carga incompleta',
          text: `Se cargaron ${fmtNum(cargadas)} de ${fmtNum(totalReal)} movimientos. Usa "Actualizar" para intentar de nuevo.`,
          icon: 'warning',
          showCloseButton: true,
        });
      }
    } finally {
      if (esVigente()) {
        setLoading(false);
        setProgresoCarga(null);
      }
    }
  }, []);

  const fetchLocalidades = useCallback(async () => {
    try {
      const response = await axios.get(`${apiUrl}/inventario/localidades`);
      setLocalidades(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error(error);
    }
  }, []);

  useEffect(() => {
    cargarTransacciones(FILTROS_INICIALES);
    fetchLocalidades();
  }, [cargarTransacciones, fetchLocalidades]);

  const handleBuscar = () => cargarTransacciones(filtros);

  const handleLimpiarFiltros = () => {
    setFiltros(FILTROS_INICIALES);
    cargarTransacciones(FILTROS_INICIALES);
  };

  // Repite la consulta con el mismo alcance (si ya se había cargado todo, otra vez todo).
  const handleActualizar = () => cargarTransacciones(filtrosAplicados, cargaCompleta);

  // Sin filtros: trae todo el historial (para exportarlo).
  const handleCargarTodas = () => cargarTransacciones(filtrosAplicados, true);

  // Solo enteros positivos: se descartan letras, signos y ceros a la
  // izquierda, así "0", "-5" o "3.5" nunca llegan a filtros.orden_id.
  const handleOrdenIdChange = (e) => {
    const soloDigitos = e.target.value.replace(/\D/g, '').replace(/^0+/, '');
    setFiltros((prev) => ({ ...prev, orden_id: soloDigitos }));
  };

  const handleTipoChange = (e) => {
    const { value } = e.target;
    setFiltros((prev) => ({
      ...prev,
      tipos: typeof value === 'string' ? value.split(',') : value,
    }));
  };

  // Bloquea cualquier fecha futura en los dos calendarios, tanto si la
  // eligen del picker (max en inputProps) como si la escriben/pegan a mano
  // (el navegador no siempre respeta `max` con teclado, así que además se
  // recorta aquí).
  const hoyISO = getHoyISO();

  const handleFechaInicioChange = (e) => {
    const valor = e.target.value;
    setFiltros((prev) => ({ ...prev, fecha_inicio: valor > hoyISO ? hoyISO : valor }));
  };

  const handleFechaFinChange = (e) => {
    const valor = e.target.value;
    setFiltros((prev) => ({ ...prev, fecha_fin: valor > hoyISO ? hoyISO : valor }));
  };

  const hayMasResultados = rows.length < total;
  const cargandoBloques = Boolean(progresoCarga);
  const pctCarga = progresoCarga?.total ? Math.round((progresoCarga.cargadas / progresoCarga.total) * 100) : 0;

  return (
    <Box sx={{ p: { xs: 1, sm: 2 }, display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* Mismo fix que en TableOrdenes.jsx: el panel de Columnas/Filtros del
          DataGrid se renderiza en un Popper propio sin z-index alto. */}
      <GlobalStyles
        styles={(theme) => ({
          '.MuiDataGrid-panel': { zIndex: theme.zIndex.modal + 100 },
        })}
      />

      {/* ---------- Barra de acciones ---------- */}
      <Paper
        elevation={2}
        sx={{
          p: 1.5,
          borderRadius: 3,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 1.5,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center">
          <Typography
            variant="subtitle1"
            sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 700, mr: 1 }}
          >
            <Inventory2OutlinedIcon color="primary" /> Transacciones de Inventario
          </Typography>
        </Stack>

        <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center">
          <Typography variant="caption" sx={{ color: 'text.secondary', mr: 1 }}>
            {modoFiltrado
              ? `${fmtNum(total)} resultado(s) para tu búsqueda`
              : `Mostrando ${fmtNum(rows.length)} de ${fmtNum(total)} movimientos`}
          </Typography>
          {!modoFiltrado && hayMasResultados && !cargandoBloques && (
            <Tooltip title="Carga todo el historial en la tabla, por ejemplo para exportarlo completo." arrow>
              <span>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<PlaylistAddCheckIcon />}
                  onClick={handleCargarTodas}
                  disabled={loading}
                  sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
                >
                  {`Cargar todas (${fmtNum(total)})`}
                </Button>
              </span>
            </Tooltip>
          )}
          <Tooltip title="Vuelve a consultar los datos." arrow>
            <span>
              <Button
                variant="outlined"
                size="small"
                startIcon={<RefreshIcon />}
                onClick={handleActualizar}
                disabled={loading || cargandoBloques}
                sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
              >
                Actualizar
              </Button>
            </span>
          </Tooltip>
        </Stack>
      </Paper>

      {/* ---------- Filtros ---------- */}
      <Paper elevation={2} sx={{ p: { xs: 1.5, sm: 2.5 }, borderRadius: 3 }}>
        <Stack spacing={2}>
          {!modoFiltrado && (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Sin filtros se muestran los {PAGE_SIZE} movimientos más recientes. Al buscar con
              filtros se cargan todos los resultados.
            </Typography>
          )}
          <Stack direction="row" flexWrap="wrap" gap={2} alignItems="flex-start">
            <TextField
              label="Producto (SKU, ML, MLM o título)"
              size="small"
              value={filtros.producto}
              onChange={(e) => setFiltros((prev) => ({ ...prev, producto: e.target.value }))}
              sx={{ minWidth: 240, flex: 1 }}
            />
            <Autocomplete
              size="small"
              options={localidades}
              value={filtros.localidad}
              onChange={(e, newValue) => setFiltros((prev) => ({ ...prev, localidad: newValue }))}
              getOptionLabel={(option) => option?.descripcion || ''}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              renderInput={(params) => <TextField {...params} label="Ubicación" />}
              sx={{ minWidth: 220 }}
            />
            <TextField
              label="# Orden de bodega"
              size="small"
              type="text"
              inputMode="numeric"
              value={filtros.orden_id}
              onChange={handleOrdenIdChange}
              inputProps={{ pattern: '[0-9]*' }}
              helperText="Solo números enteros positivos"
              sx={{ minWidth: 180 }}
            />
            <TextField
              label="Usuario"
              size="small"
              value={filtros.usuario}
              onChange={(e) => setFiltros((prev) => ({ ...prev, usuario: e.target.value }))}
              sx={{ minWidth: 160 }}
            />
          </Stack>

          <Stack direction="row" flexWrap="wrap" gap={2} alignItems="flex-start">
            <TextField
              label="Fecha desde"
              size="small"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={filtros.fecha_inicio}
              onChange={handleFechaInicioChange}
              inputProps={{ max: hoyISO }}
              sx={{ minWidth: 170 }}
            />
            <TextField
              label="Fecha hasta"
              size="small"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={filtros.fecha_fin}
              onChange={handleFechaFinChange}
              inputProps={{ max: hoyISO }}
              sx={{ minWidth: 170 }}
            />
            <FormControl size="small" sx={{ minWidth: 260 }}>
              <InputLabel id="tipo-transaccion-label">Tipo de transacción</InputLabel>
              <Select
                labelId="tipo-transaccion-label"
                multiple
                value={filtros.tipos}
                onChange={handleTipoChange}
                input={<OutlinedInput label="Tipo de transacción" />}
                renderValue={(selected) => (
                  <Stack direction="row" gap={0.5} flexWrap="wrap">
                    {selected.map((value) => (
                      <Chip
                        key={value}
                        size="small"
                        label={TIPOS_TRANSACCION.find((t) => t.value === value)?.label || value}
                      />
                    ))}
                  </Stack>
                )}
              >
                {TIPOS_TRANSACCION.map((tipo) => (
                  <MenuItem key={tipo.value} value={tipo.value}>
                    <Checkbox checked={filtros.tipos.indexOf(tipo.value) > -1} />
                    <ListItemText primary={tipo.label} />
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <Stack direction="row" gap={1} sx={{ ml: { sm: 'auto' } }}>
              <Tooltip title="Quita todos los filtros y vuelve al listado por defecto." arrow>
                <span>
                  <Button
                    variant="outlined"
                    color="inherit"
                    size="small"
                    startIcon={<RestartAltIcon />}
                    onClick={handleLimpiarFiltros}
                    sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
                  >
                    Limpiar
                  </Button>
                </span>
              </Tooltip>
              <Button
                variant="contained"
                size="small"
                startIcon={<SearchIcon />}
                onClick={handleBuscar}
                sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
              >
                Buscar
              </Button>
            </Stack>
          </Stack>
        </Stack>
      </Paper>

      {/* ---------- Avance de la carga en bloques ---------- */}
      {cargandoBloques && (
        <Paper elevation={2} sx={{ p: 1.5, borderRadius: 3 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              Cargando movimientos… {fmtNum(progresoCarga.cargadas)} de {fmtNum(progresoCarga.total)}
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {pctCarga}%
            </Typography>
          </Stack>
          <LinearProgress variant="determinate" value={pctCarga} sx={{ height: 8, borderRadius: 4 }} />
          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.75 }}>
            Ya puedes revisar la tabla; espera a que termine para exportar.
          </Typography>
        </Paper>
      )}

      {/* ---------- Resultados ---------- */}
      <DataGridTInventario
        rows={rows}
        loading={loading}
        columnVisibilityModel={columnVisibilityModel}
        onColumnVisibilityModelChange={setColumnVisibilityModel}
      />

    </Box>
  );
};

export default TransaccionesI;
