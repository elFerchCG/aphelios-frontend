import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import {
  Autocomplete,
  Box,
  Button,
  GlobalStyles,
  LinearProgress,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import WarehouseOutlinedIcon from '@mui/icons-material/WarehouseOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import LockClockOutlinedIcon from '@mui/icons-material/LockClockOutlined';
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck';
import DataGridE from './DataGridE';
import ReservasExistencias, { ReservasDrawer } from './ReservasExistencias';
import CircularProgressWithLabel from './circularProgress';
import useAuthStore from '../../../../store/authStore';
import apiUrl from '../../../../config';

const FILTROS_INICIALES = {
  producto: '',
  localidad: null, // objeto { id, descripcion } completo para el Autocomplete
  cantidad_min: '',
  cantidad_max: '',
};

// Tamaño de página contra /inventario/existencias/buscar. Sin filtros se
// muestran las 100 existencias con más stock (el backend ordena por cantidad).
const PAGE_SIZE = 100;
// Con filtros se traen todos los resultados en bloques del máximo que acepta
// el backend, varios en paralelo.
const PAGE_SIZE_BLOQUE = 500;
const PETICIONES_PARALELAS = 3;

const fmtNum = (n) => Number(n || 0).toLocaleString('es-MX');

const hayFiltros = (f) =>
  Boolean(f.producto.trim() || f.localidad || f.cantidad_min !== '' || f.cantidad_max !== '');

// Solo enteros >= 0 (sin signos, decimales ni letras). Se quitan los ceros a
// la izquierda pero se permite el "0" solo (ej. buscar existencias en cero).
const sanearEntero = (valor) => {
  const soloDigitos = String(valor).replace(/\D/g, '');
  if (soloDigitos === '') return '';
  return soloDigitos.replace(/^0+(?=\d)/, '');
};

const OCULTO_MONTADO = {
  position: 'absolute',
  left: -10000,
  top: 0,
  height: 0,
  overflow: 'hidden',
  width: '100%',
  visibility: 'hidden',
  pointerEvents: 'none',
};

// Una página de /inventario/existencias/buscar con los filtros dados.
const consultarPagina = (filtrosConsulta, pagina, pageSize) => {
  const params = { page: pagina, pageSize };
  if (filtrosConsulta.producto.trim()) params.producto = filtrosConsulta.producto.trim();
  if (filtrosConsulta.localidad) params.localidad_id = filtrosConsulta.localidad.id;
  if (filtrosConsulta.cantidad_min !== '') params.cantidad_min = filtrosConsulta.cantidad_min;
  if (filtrosConsulta.cantidad_max !== '') params.cantidad_max = filtrosConsulta.cantidad_max;
  return axios
    .get(`${apiUrl}/inventario/existencias/buscar`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      params,
    })
    .then((r) => ({
      lista: Array.isArray(r.data?.data) ? r.data.data : [],
      total: Number(r.data?.total) || 0,
    }));
};

const overlayStyle = {
  position: 'fixed',
  inset: 0,
  backgroundColor: 'rgba(0, 0, 0, 0.66)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 9999,
};

const Existencias = () => {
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
  const [subiendoArchivo, setSubiendoArchivo] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef(null);
  // Pestañas: 0 = Existencias, 1 = Reservas (se monta al visitarla la 1a vez).
  const [tab, setTab] = useState(0);
  const [reservasVisitada, setReservasVisitada] = useState(false);
  const [filtroReservas, setFiltroReservas] = useState(null);
  const [recargaReservas, setRecargaReservas] = useState(0);
  const [filaReservas, setFilaReservas] = useState(null);
  const [columnVisibilityModel, setColumnVisibilityModel] = useState({
    id: false,
    producto_id: false,
    localidad_id: false,
    mlm: false,
    catalog_id: false,
    sku: false,
    inventory_id: false,
  });

  const { user } = useAuthStore();
  const esAdministrador = ['administrador'].includes(user?.rol_descripcion);

  // Carga una búsqueda. Con filtros (o `todas`) trae todos los resultados en
  // bloques y los va agregando a la tabla; sin filtros solo los 100 con más stock.
  const cargarExistencias = useCallback(async (filtrosConsulta, todas = false) => {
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
      const vistos = new Set(primera.lista.map((r) => r.id));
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
        // Sin duplicados por si el inventario cambia entre bloques.
        const nuevas = [];
        resultados.forEach(({ lista }) =>
          lista.forEach((fila) => {
            if (!vistos.has(fila.id)) {
              vistos.add(fila.id);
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
          text: 'No se pudieron consultar las existencias.',
          icon: 'error',
          timer: 5000,
          showCloseButton: true,
        });
      } else {
        Swal.fire({
          title: 'Carga incompleta',
          text: `Se cargaron ${fmtNum(cargadas)} de ${fmtNum(totalReal)} existencias. Usa "Actualizar" para intentar de nuevo.`,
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
    cargarExistencias(FILTROS_INICIALES);
    fetchLocalidades();
  }, [cargarExistencias, fetchLocalidades]);

  const handleBuscar = () => cargarExistencias(filtros);

  const handleLimpiarFiltros = () => {
    setFiltros(FILTROS_INICIALES);
    cargarExistencias(FILTROS_INICIALES);
  };

  // Repite la consulta con el mismo alcance (si ya se habían cargado todas, otra vez todas).
  const handleActualizar = () => {
    cargarExistencias(filtrosAplicados, cargaCompleta);
    if (reservasVisitada) setRecargaReservas((n) => n + 1);
  };

  const cambiarTab = (nuevo) => {
    setTab(nuevo);
    if (nuevo === 1) setReservasVisitada(true);
  };

  // Desde el panel lateral: ver todas las reservas del producto en la pestaña.
  const verReservasProducto = (fila) => {
    setFilaReservas(null);
    setFiltroReservas({ producto_id: fila.producto_id, title: fila.title });
    cambiarTab(1);
  };

  // Sin filtros: trae el inventario completo (para exportarlo).
  const handleCargarTodas = () => cargarExistencias(filtrosAplicados, true);

  const handleEnter = (e) => {
    if (e.key === 'Enter') handleBuscar();
  };

  const handleCantidadChange = (campo) => (e) => {
    const valor = sanearEntero(e.target.value);
    setFiltros((prev) => ({ ...prev, [campo]: valor }));
  };

  // ---------- Carga masiva de existencias (solo administrador) ----------
  const handleUploadClick = () => fileInputRef.current?.click();

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    setSubiendoArchivo(true);
    setProgress(0);

    // Progreso simulado: no llega a 100 hasta que responde el backend.
    const interval = setInterval(() => {
      setProgress((old) => (old >= 95 ? 95 : old + 5));
    }, 300);

    try {
      const response = await axios.post(
        `${apiUrl}/inventario/existencias/ajustarExistencias`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );

      clearInterval(interval);
      setProgress(100);
      setTimeout(() => setSubiendoArchivo(false), 300);

      if (response.data?.ok) {
        Swal.fire({
          title: '¡Éxito!',
          text: 'Las existencias se han ajustado correctamente.',
          icon: 'success',
          confirmButtonText: 'Aceptar',
        });
        cargarExistencias(filtrosAplicados, cargaCompleta);
      }
    } catch (error) {
      clearInterval(interval);
      setSubiendoArchivo(false);
      Swal.fire({
        title: '¡Error!',
        text: error.response?.data?.message || 'Hubo un problema al cargar el archivo Excel.',
        icon: 'error',
        confirmButtonText: 'Aceptar',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const hayMasResultados = rows.length < total;
  const cargandoBloques = Boolean(progresoCarga);
  const pctCarga = progresoCarga?.total ? Math.round((progresoCarga.cargadas / progresoCarga.total) * 100) : 0;

  return (
    <Box sx={{ p: { xs: 1, sm: 2 }, display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* Mismo fix que en TableOrdenes.jsx / TransaccionesI.jsx: el panel de
          Columnas/Filtros del DataGrid se renderiza en un Popper propio sin
          z-index alto. */}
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
            <WarehouseOutlinedIcon color="primary" /> Existencias
          </Typography>
          <Tabs
            value={tab}
            onChange={(e, v) => cambiarTab(v)}
            sx={{
              minHeight: 36,
              '& .MuiTab-root': { minHeight: 36, textTransform: 'none', fontWeight: 600, py: 0.5 },
            }}
          >
            <Tab icon={<Inventory2OutlinedIcon fontSize="small" />} iconPosition="start" label="Existencias" />
            <Tab icon={<LockClockOutlinedIcon fontSize="small" />} iconPosition="start" label="Reservas" />
          </Tabs>
        </Stack>

        <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center">
          {tab === 0 && <Typography variant="caption" sx={{ color: 'text.secondary', mr: 1 }}>
            {modoFiltrado
              ? `${fmtNum(total)} resultado(s) para tu búsqueda`
              : `Mostrando ${fmtNum(rows.length)} de ${fmtNum(total)} existencias`}
          </Typography>}
          {tab === 0 && !modoFiltrado && hayMasResultados && !cargandoBloques && (
            <Tooltip
              title="Carga todo el inventario en la tabla, por ejemplo para exportarlo completo."
              arrow
            >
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
          {esAdministrador && tab === 0 && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx, .csv"
                style={{ display: 'none' }}
                onChange={handleFileChange}
              />
              <Tooltip title="Ajusta existencias de forma masiva desde un archivo .xlsx o .csv." arrow>
                <span>
                  <Button
                    variant="contained"
                    size="small"
                    startIcon={<CloudUploadIcon />}
                    onClick={handleUploadClick}
                    disabled={subiendoArchivo}
                    sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
                  >
                    Cargar Existencias
                  </Button>
                </span>
              </Tooltip>
            </>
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

      {/* ---------- Pestaña Existencias (los datos viven en este componente) ---------- */}
      {tab === 0 && (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* ---------- Filtros ---------- */}
      <Paper elevation={2} sx={{ p: { xs: 1.5, sm: 2.5 }, borderRadius: 3 }}>
        <Stack spacing={2}>
          {!modoFiltrado && (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Sin filtros se muestran las {PAGE_SIZE} existencias con mayor stock. Al buscar
              con filtros se cargan todos los resultados.
            </Typography>
          )}
          <Stack direction="row" flexWrap="wrap" gap={2} alignItems="flex-start">
            <TextField
              label="Producto (MLM, catálogo, título, SKU o ML)"
              size="small"
              value={filtros.producto}
              onChange={(e) => setFiltros((prev) => ({ ...prev, producto: e.target.value }))}
              onKeyDown={handleEnter}
              sx={{ minWidth: 280, flex: 1 }}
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
              label="Cantidad desde"
              size="small"
              type="text"
              value={filtros.cantidad_min}
              onChange={handleCantidadChange('cantidad_min')}
              onKeyDown={handleEnter}
              inputProps={{ inputMode: 'numeric', pattern: '[0-9]*' }}
              sx={{ width: 150 }}
            />
            <TextField
              label="Cantidad hasta"
              size="small"
              type="text"
              value={filtros.cantidad_max}
              onChange={handleCantidadChange('cantidad_max')}
              onKeyDown={handleEnter}
              inputProps={{ inputMode: 'numeric', pattern: '[0-9]*' }}
              helperText="Mismo valor en ambos = cantidad exacta"
              sx={{ width: 150 }}
            />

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
              Cargando existencias… {fmtNum(progresoCarga.cargadas)} de {fmtNum(progresoCarga.total)}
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
      <DataGridE
        rows={rows}
        loading={loading}
        columnVisibilityModel={columnVisibilityModel}
        onColumnVisibilityModelChange={setColumnVisibilityModel}
        onVerReservas={setFilaReservas}
      />
      </Box>
      )}

      {/* ---------- Pestaña Reservas (queda montada para no perder filtros; se
          oculta sin display:none para que el DataGrid conserve su tamaño) ---------- */}
      {reservasVisitada && (
        <Box sx={tab === 1 ? undefined : OCULTO_MONTADO} aria-hidden={tab !== 1}>
          <ReservasExistencias
            key={filtroReservas ? `p-${filtroReservas.producto_id}` : 'todas'}
            localidades={localidades}
            filtroProducto={filtroReservas}
            onQuitarFiltroProducto={() => setFiltroReservas(null)}
            recarga={recargaReservas}
          />
        </Box>
      )}

      <ReservasDrawer
        fila={filaReservas}
        onClose={() => setFilaReservas(null)}
        onVerTodas={verReservasProducto}
      />

      {subiendoArchivo && (
        <div style={overlayStyle}>
          <CircularProgressWithLabel value={progress} />
        </div>
      )}
    </Box>
  );
};

export default Existencias;
