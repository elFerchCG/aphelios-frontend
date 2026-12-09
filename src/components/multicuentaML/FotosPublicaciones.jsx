// [FOTOS-PUB] "Fotos de publicaciones" (pestaña del Publicador masivo; reemplaza a Portadas).
// Lista todas las publicaciones de la subcuenta elegida con sus fotos actuales en Mercado Libre.
// Masivo: se carga una imagen por publicación (archivo nombrado con su MLMU o MLM), se elige cómo
// aplicarla (reemplazar portada, insertar de portada, reemplazar la foto N o agregar al final),
// se revisa el "antes → después" y se aplica en cola. Individual: editar las fotos de una
// publicación (reemplazar, insertar, mover, quitar, agregar). Todo se puede revertir.
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  FormControlLabel,
  IconButton,
  LinearProgress,
  Link,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { DataGrid } from "@mui/x-data-grid";
import dayjs from "dayjs";
import PhotoLibraryOutlinedIcon from "@mui/icons-material/PhotoLibraryOutlined";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import TuneOutlinedIcon from "@mui/icons-material/TuneOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import PlayArrowOutlinedIcon from "@mui/icons-material/PlayArrowOutlined";
import ScienceOutlinedIcon from "@mui/icons-material/ScienceOutlined";
import UndoOutlinedIcon from "@mui/icons-material/UndoOutlined";
import DeleteSweepOutlinedIcon from "@mui/icons-material/DeleteSweepOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import SearchIcon from "@mui/icons-material/Search";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import RefreshIcon from "@mui/icons-material/Refresh";
import CloseIcon from "@mui/icons-material/Close";
import AddPhotoAlternateOutlinedIcon from "@mui/icons-material/AddPhotoAlternateOutlined";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ArrowRightAltIcon from "@mui/icons-material/ArrowRightAlt";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";

import { mcGet, mcPost, mensajeError } from "./multicuentaApi";
import { LOCALE_TEXT_GRID, gridSx, botonSx, SectionCard, EstadoChip } from "./uiMulticuenta";

const POR_ENVIO = 10; // imágenes por petición
const MAX_BYTES_ENVIO = 8 * 1024 * 1024;
const MAX_BYTES_IMAGEN = 10 * 1024 * 1024;
const PRUEBA = 15;
const REFRESCO_MS = 5000;
const RE_ID = /MLMU?\d+/i;

const MODOS = {
  portada: { label: "Reemplazar la portada", ayuda: "La nueva sustituye la foto 1; las demás quedan igual." },
  insertar: { label: "Ponerla de portada y recorrer las demás", ayuda: "La portada actual pasa a ser la 2. Si ya tiene el máximo de fotos, se quita la última." },
  posicion: { label: "Reemplazar la foto número…", ayuda: "Por ejemplo, la foto de la caja. Si la publicación tiene menos fotos, se agrega al final." },
  final: { label: "Agregar al final", ayuda: "No se quita ninguna foto." },
};

const ESTADO_ML = {
  active: { label: "Activa", color: "success" },
  paused: { label: "Pausada", color: "warning" },
  closed: { label: "Cerrada", color: "default" },
  under_review: { label: "En revisión", color: "error" },
  inactive: { label: "Inactiva", color: "default" },
};

const ESTADOS_CAMBIO = {
  pendiente: { label: "En cola", color: "info" },
  procesando: { label: "Aplicando", color: "warning" },
  aplicada: { label: "Aplicado", color: "success" },
  error: { label: "Error", color: "error" },
  revertir: { label: "Revirtiendo", color: "warning" },
  revertida: { label: "Revertido", color: "secondary" },
};

const FILTRO_INICIAL = { q: "", estado: "", logistica: "", carga: "", modificadas: "" };
const fecha = (v) => (v ? dayjs(v).format("DD/MM/YYYY HH:mm") : "");

// [FOTOS-PUB] Todo vive dentro del Dialog fullScreen del Publicador (z-index modal 1300): SweetAlert (1060)
// y el Drawer (1200) quedaban por debajo. Confirmaciones con Dialog de MUI y capas por encima del modal.
const Z_EDITOR = (t) => t.zIndex.modal + 1;
const Z_VISOR = (t) => t.zIndex.modal + 2;

/** Confirmación con Dialog de MUI: const ok = await confirmar({ titulo, mensaje, boton }). */
function useConfirmar() {
  const [op, setOp] = useState(null);
  const confirmar = useCallback((o) => new Promise((resolve) => setOp({ ...o, resolve })), []);
  const cerrar = (valor) => {
    op?.resolve(valor);
    setOp(null);
  };
  const dialogo = (
    <Dialog open={Boolean(op)} onClose={() => cerrar(false)} maxWidth="xs" fullWidth sx={{ zIndex: Z_VISOR }}>
      <DialogTitle sx={{ fontWeight: 700 }}>{op?.titulo}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" component="div">
          {op?.mensaje}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={() => cerrar(false)} sx={botonSx}>
          Cancelar
        </Button>
        <Button variant="contained" color={op?.color || "primary"} onClick={() => cerrar(true)} sx={botonSx}>
          {op?.boton || "Aceptar"}
        </Button>
      </DialogActions>
    </Dialog>
  );
  return [confirmar, dialogo];
}

/** Mismo cálculo que el backend: cómo quedarían las fotos. */
function calcular(actuales, modo, posicion, nueva, max) {
  const a = [...(actuales || [])];
  if (modo === "portada") return { fotos: a.length ? [nueva, ...a.slice(1)] : [nueva] };
  if (modo === "insertar") {
    const r = [nueva, ...a];
    return { fotos: r.slice(0, max), quitadas: r.slice(max) };
  }
  if (modo === "posicion") {
    if (a.length >= posicion) {
      a[posicion - 1] = nueva;
      return { fotos: a };
    }
    if (a.length >= max) return { error: `Ya tiene ${max} fotos` };
    return { fotos: [...a, nueva] };
  }
  if (a.length >= max) return { error: `Ya tiene ${max} fotos` };
  return { fotos: [...a, nueva] };
}

/** Agrupa archivos en envíos de máximo 10 imágenes y ~8 MB. */
function enEnvios(archivos) {
  const envios = [];
  let actual = [];
  let bytes = 0;
  for (const a of archivos) {
    if (actual.length && (actual.length >= POR_ENVIO || bytes + a.size > MAX_BYTES_ENVIO)) {
      envios.push(actual);
      actual = [];
      bytes = 0;
    }
    actual.push(a);
    bytes += a.size;
  }
  if (actual.length) envios.push(actual);
  return envios;
}

const Miniatura = ({ foto, n, tam = 54, onVer }) => (
  <Box
    onClick={(e) => {
      e.stopPropagation();
      onVer?.(foto.url);
    }}
    title={foto.nueva ? "Imagen nueva" : foto.quitada ? "Se quita" : `Foto ${n}`}
    sx={{
      position: "relative",
      width: tam,
      height: tam,
      borderRadius: 1,
      overflow: "hidden",
      flexShrink: 0,
      cursor: "zoom-in",
      bgcolor: "#fff",
      border: foto.nueva ? "3px solid #2e7d32" : "1px solid #ddd",
      opacity: foto.quitada ? 0.35 : 1,
    }}
  >
    <Box component="img" src={foto.url} alt="" loading="lazy" sx={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
    <Box sx={{ position: "absolute", left: 2, top: 2, bgcolor: "rgba(0,0,0,.6)", color: "#fff", fontSize: 10, fontWeight: 700, borderRadius: 0.5, px: 0.5 }}>{n}</Box>
    {foto.quitada && (
      <Box sx={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#d32f2f", fontSize: 26, fontWeight: 800 }}>✕</Box>
    )}
  </Box>
);

const Tira = ({ fotos, onVer, tam }) => (
  <Stack direction="row" gap={0.6} flexWrap="wrap" sx={{ py: 0.5 }}>
    {fotos.map((f, i) => (
      <Miniatura key={`${f.id}-${i}`} foto={f} n={f.quitada ? "–" : i + 1} onVer={onVer} tam={tam} />
    ))}
  </Stack>
);

// ---------------------------------------------------------------------------
// Edición individual
// ---------------------------------------------------------------------------
const EditorFotos = ({ fila, destino, destinoNombre, max, onCerrar, onGuardado, onVer, avisar }) => {
  const [fotos, setFotos] = useState([]);
  const [trabajando, setTrabajando] = useState(false);
  const inputRef = useRef(null);
  const accion = useRef(null); // { tipo: 'reemplazar' | 'insertar' | 'agregar', i }

  useEffect(() => {
    setFotos((fila?.fotos || []).map((f) => ({ ...f })));
  }, [fila]);

  const vivas = fotos.filter((f) => !f.quitada);
  const cambio = JSON.stringify(vivas.map((f) => f.id)) !== JSON.stringify((fila?.fotos || []).map((f) => f.id));

  const pedirArchivo = (tipo, i) => {
    accion.current = { tipo, i };
    inputRef.current?.click();
  };

  const alElegir = async (archivo) => {
    if (!archivo) return;
    if (!/^image\/(jpe?g|png)$/i.test(archivo.type)) return avisar("warning", "Solo se aceptan imágenes JPG o PNG.");
    if (archivo.size > MAX_BYTES_IMAGEN) return avisar("warning", "La imagen pesa más de 10 MB.");
    setTrabajando(true);
    try {
      const fd = new FormData();
      fd.append("cuentaMlId", String(destino));
      fd.append("imagen", archivo, archivo.name);
      const r = await mcPost("/portadas/fotos/subir-una", fd);
      const nueva = { id: r.id, url: r.url || URL.createObjectURL(archivo), nueva: true };
      const { tipo, i } = accion.current || {};
      setFotos((prev) => {
        const x = [...prev];
        if (tipo === "reemplazar") x[i] = nueva;
        else if (tipo === "insertar") x.splice(i, 0, nueva);
        else x.push(nueva);
        return x;
      });
    } catch (e) {
      avisar("error", await mensajeError(e, "No se pudo subir la imagen."));
    } finally {
      setTrabajando(false);
    }
  };

  const mover = (i, d) =>
    setFotos((prev) => {
      const x = [...prev];
      [x[i], x[i + d]] = [x[i + d], x[i]];
      return x;
    });

  const guardar = async () => {
    if (!vivas.length) return avisar("warning", "La publicación debe quedar con al menos una foto.");
    if (vivas.length > max) return avisar("warning", `Máximo ${max} fotos.`);
    setTrabajando(true);
    try {
      await mcPost("/portadas/fotos/manual", {
        cuentaMlId: destino,
        itemId: fila.item_id,
        userProductId: fila.user_product_id,
        titulo: fila.titulo,
        fotos: vivas.map((f) => ({ id: f.id, url: f.url })),
      });
      onGuardado();
    } catch (e) {
      avisar("error", await mensajeError(e, "No se pudieron guardar las fotos."));
    } finally {
      setTrabajando(false);
    }
  };

  return (
    <Drawer anchor="right" open={Boolean(fila)} onClose={onCerrar} sx={{ zIndex: Z_EDITOR }} PaperProps={{ sx: { width: { xs: "100%", md: "min(960px, 92vw)" }, bgcolor: "#f5f7fa" } }}>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png"
        hidden
        onChange={(e) => {
          alElegir(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {fila && (
        <Box sx={{ p: { xs: 1, sm: 2 }, display: "flex", flexDirection: "column", gap: 2 }}>
          <Paper elevation={2} sx={{ p: 1.5, borderRadius: 3, display: "flex", gap: 1.5, alignItems: "center" }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, display: "flex", gap: 1, alignItems: "center" }}>
                <EditOutlinedIcon color="primary" /> {fila.titulo}
              </Typography>
              <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 0.5, ml: 4 }}>
                <Chip size="small" label={fila.item_id} sx={{ fontWeight: 700, bgcolor: "#e3f2fd", color: "primary.main" }} />
                {fila.user_product_id && <Chip size="small" variant="outlined" label={fila.user_product_id} />}
                <EstadoChip valor={fila.status_ml} mapa={ESTADO_ML} />
                <Chip size="small" variant="outlined" label={`${destinoNombre} · todas sus opciones de venta`} />
              </Stack>
            </Box>
            <IconButton onClick={onCerrar}>
              <CloseIcon />
            </IconButton>
          </Paper>
          {trabajando && <LinearProgress />}
          <Alert severity="info">Usa los botones de cada foto. Los cambios se ven aquí y se mandan juntos con «Guardar cambios». Se guardan las fotos de antes para poder revertir.</Alert>

          <SectionCard
            icon={PhotoLibraryOutlinedIcon}
            title={`Fotos (${vivas.length} de ${max} permitidas)`}
            actions={
              <Button size="small" variant="outlined" startIcon={<AddPhotoAlternateOutlinedIcon />} onClick={() => pedirArchivo("agregar")} disabled={trabajando || vivas.length >= max} sx={botonSx}>
                Agregar foto
              </Button>
            }
          >
            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "repeat(auto-fill, minmax(165px, 1fr))" }}>
              {fotos.map((f, i) => (
                <Paper key={`${f.id}-${i}`} variant="outlined" sx={{ p: 1, borderRadius: 2, display: "flex", flexDirection: "column", gap: 0.75 }}>
                  <Box sx={{ position: "relative", height: 140, borderRadius: 1, overflow: "hidden", bgcolor: "#fff", cursor: "zoom-in", border: f.nueva ? "3px solid #2e7d32" : "1px solid #eee" }} onClick={() => onVer(f.url)}>
                    <Box component="img" src={f.url} alt="" sx={{ width: "100%", height: "100%", objectFit: "contain", opacity: f.quitada ? 0.3 : 1 }} />
                    <Chip size="small" label={i === 0 ? "1 · Portada" : i + 1} sx={{ position: "absolute", left: 4, top: 4, bgcolor: "rgba(0,0,0,.65)", color: "#fff", fontWeight: 700, height: 20 }} />
                    {f.nueva && <Chip size="small" color="success" label="Nueva" sx={{ position: "absolute", right: 4, top: 4, height: 20, fontWeight: 700 }} />}
                    {f.quitada && (
                      <Box sx={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "error.main", fontWeight: 800 }}>SE QUITA</Box>
                    )}
                  </Box>
                  <Stack direction="row" gap={0.5} flexWrap="wrap">
                    <Button size="small" variant="outlined" sx={{ ...botonSx, fontSize: 11, px: 0.75, minWidth: 0 }} disabled={trabajando} onClick={() => pedirArchivo("reemplazar", i)}>
                      Reemplazar
                    </Button>
                    <Button size="small" variant="outlined" sx={{ ...botonSx, fontSize: 11, px: 0.75, minWidth: 0 }} disabled={trabajando || vivas.length >= max} onClick={() => pedirArchivo("insertar", i)}>
                      Insertar antes
                    </Button>
                    <Button size="small" color={f.quitada ? "inherit" : "warning"} variant="outlined" sx={{ ...botonSx, fontSize: 11, px: 0.75, minWidth: 0 }} onClick={() => setFotos((p) => p.map((x, k) => (k === i ? { ...x, quitada: !x.quitada } : x)))}>
                      {f.quitada ? "Conservar" : "Quitar"}
                    </Button>
                    <IconButton size="small" disabled={i === 0} onClick={() => mover(i, -1)}>
                      <ChevronLeftIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" disabled={i === fotos.length - 1} onClick={() => mover(i, 1)}>
                      <ChevronRightIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                </Paper>
              ))}
            </Box>
            {!fotos.length && (
              <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: "center" }}>
                No se pudieron leer las fotos de esta publicación en Mercado Libre.
              </Typography>
            )}
          </SectionCard>

          <Paper elevation={2} sx={{ p: 1.5, borderRadius: 3, display: "flex", gap: 1, justifyContent: "flex-end" }}>
            <Button color="inherit" onClick={onCerrar} sx={botonSx}>
              Descartar
            </Button>
            <Button variant="contained" startIcon={<SaveOutlinedIcon />} onClick={guardar} disabled={trabajando || !cambio || !fila.fotos} sx={botonSx}>
              Guardar cambios
            </Button>
          </Paper>
        </Box>
      )}
    </Drawer>
  );
};

// ---------------------------------------------------------------------------
// Cola e historial
// ---------------------------------------------------------------------------
const OPERACION_TEXTO = (r) =>
  r.operacion === "posicion"
    ? `Reemplazar foto ${r.posicion}`
    : { portada: "Reemplazar portada", insertar: "Insertar de portada", final: "Agregar al final", manual: "Edición manual" }[r.operacion] || r.operacion;

const ColaHistorial = ({ destino, visible, avisar, onVer, recarga }) => {
  const [confirmar, dialogoConfirmar] = useConfirmar();
  const [filas, setFilas] = useState([]);
  const [total, setTotal] = useState(0);
  const [conteo, setConteo] = useState({});
  const [estado, setEstado] = useState("");
  const [q, setQ] = useState("");
  const [qAplicada, setQAplicada] = useState("");
  const [paginacion, setPaginacion] = useState({ page: 0, pageSize: 50 });
  const [seleccion, setSeleccion] = useState([]);
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(
    async (silencioso = false) => {
      if (!silencioso) setCargando(true);
      try {
        const r = await mcGet("/portadas/fotos/cambios", { cuentaMlId: destino, estado: estado || undefined, q: qAplicada || undefined, page: paginacion.page + 1, pageSize: paginacion.pageSize });
        setFilas(r.filas || []);
        setTotal(Number(r.total) || 0);
        setConteo(r.conteo || {});
      } catch (e) {
        if (!silencioso) avisar("error", await mensajeError(e, "No se pudo consultar el historial."));
      } finally {
        setCargando(false);
      }
    },
    [destino, estado, qAplicada, paginacion, avisar],
  );

  useEffect(() => {
    if (visible) cargar();
  }, [visible, cargar, recarga]);

  const enCurso = Number(conteo.pendiente || 0) + Number(conteo.procesando || 0) + Number(conteo.revertir || 0);
  useEffect(() => {
    if (!visible || !enCurso) return undefined;
    const t = setInterval(() => cargar(true), REFRESCO_MS);
    return () => clearInterval(t);
  }, [visible, enCurso, cargar]);

  const revertibles = filas.filter((f) => seleccion.includes(f.id) && f.puede_revertir);
  const revertir = async () => {
    const ok = await confirmar({
      titulo: "Revertir",
      mensaje: (
        <>
          Se regresan las fotos que había antes en <b>{revertibles.length}</b> publicación(es).
        </>
      ),
      boton: "Revertir",
      color: "warning",
    });
    if (!ok) return;
    try {
      const r = await mcPost("/portadas/fotos/cambios/revertir", { cuentaMlId: destino, ids: revertibles.map((f) => f.id) });
      avisar("info", `${r.encolados} cambio(s) en cola para revertir.`);
      setSeleccion([]);
      cargar(true);
    } catch (e) {
      avisar("error", await mensajeError(e, "No se pudo revertir."));
    }
  };

  const columnas = [
    { field: "fecha_creado", headerName: "Fecha", width: 135, valueFormatter: (v) => fecha(v) },
    {
      field: "titulo",
      headerName: "Publicación",
      minWidth: 220,
      flex: 1,
      renderCell: (p) => (
        <Box sx={{ py: 0.5 }}>
          <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: "normal" }}>{p.value || p.row.item_id}</Typography>
          <Typography variant="caption" color="text.secondary">
            {p.row.item_id} · {p.row.user_product_id}
          </Typography>
        </Box>
      ),
    },
    { field: "operacion", headerName: "Cambio", width: 150, valueGetter: (v, row) => OPERACION_TEXTO(row) },
    {
      field: "fotos_anteriores",
      headerName: "Antes → después",
      minWidth: 380,
      flex: 1.4,
      sortable: false,
      renderCell: (p) => {
        const antes = p.value || [];
        const despues = p.row.fotos_resultado || p.row.fotos_nuevas || (p.row.picture_url ? [{ id: p.row.picture_id, url: p.row.picture_url, nueva: true }] : []);
        const nuevasIds = new Set(despues.filter((f) => !antes.some((a) => a.id === f.id)).map((f) => f.id));
        return (
          <Stack direction="row" alignItems="center" gap={0.5} flexWrap="wrap">
            {antes.length ? <Tira fotos={antes} onVer={onVer} tam={38} /> : <Typography variant="caption" color="text.secondary">—</Typography>}
            <ArrowRightAltIcon color="action" />
            <Tira fotos={despues.map((f) => ({ ...f, nueva: nuevasIds.has(f.id) }))} onVer={onVer} tam={38} />
          </Stack>
        );
      },
    },
    { field: "estado", headerName: "Estado", width: 115, renderCell: (p) => <EstadoChip valor={p.value} mapa={ESTADOS_CAMBIO} /> },
    { field: "usuario", headerName: "Usuario", width: 110 },
    {
      field: "detalle",
      headerName: "Detalle",
      minWidth: 180,
      flex: 0.7,
      renderCell: (p) => (
        <Typography variant="caption" sx={{ whiteSpace: "normal", py: 0.5 }}>
          {p.value}
        </Typography>
      ),
    },
  ];

  return (
    <SectionCard
      icon={HistoryOutlinedIcon}
      title="Cola e historial de cambios"
      subtitle={enCurso ? "Se actualiza sola cada 5 segundos mientras haya cambios en cola." : "Cada cambio guarda las fotos que había antes para poder revertirlo."}
      count={total.toLocaleString("es-MX")}
      actions={
        <>
          {Object.entries(ESTADOS_CAMBIO)
            .filter(([k]) => Number(conteo[k]) > 0)
            .map(([k, e]) => (
              <Chip key={k} size="small" variant="outlined" color={e.color} label={`${e.label}: ${conteo[k]}`} />
            ))}
          <TextField select size="small" label="Estado" value={estado} onChange={(e) => { setEstado(e.target.value); setPaginacion((p) => ({ ...p, page: 0 })); }} sx={{ width: 150 }}>
            <MenuItem value="">Todos</MenuItem>
            <MenuItem value="en_cola">En cola</MenuItem>
            {Object.entries(ESTADOS_CAMBIO).map(([k, e]) => (
              <MenuItem key={k} value={k}>
                {e.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField size="small" label="Buscar" placeholder="MLM, MLMU o título" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && setQAplicada(q.trim())} sx={{ width: 190 }} />
          <Button size="small" color="warning" variant="outlined" startIcon={<UndoOutlinedIcon />} disabled={!revertibles.length} onClick={revertir} sx={botonSx}>
            Revertir ({revertibles.length})
          </Button>
          <Button size="small" color="inherit" startIcon={<RefreshIcon />} onClick={() => cargar()} sx={botonSx}>
            Actualizar
          </Button>
        </>
      }
    >
      <Box sx={{ height: 600, width: "100%" }}>
        <DataGrid
          sx={gridSx}
          rows={filas}
          columns={columnas}
          loading={cargando}
          getRowHeight={() => "auto"}
          density="compact"
          checkboxSelection
          isRowSelectable={(p) => p.row.puede_revertir}
          rowSelectionModel={seleccion}
          onRowSelectionModelChange={setSeleccion}
          keepNonExistentRowsSelected
          disableRowSelectionOnClick
          showCellVerticalBorder
          showColumnVerticalBorder
          paginationMode="server"
          rowCount={total}
          paginationModel={paginacion}
          onPaginationModelChange={setPaginacion}
          pageSizeOptions={[50]}
          slotProps={{ loadingOverlay: { variant: "skeleton", noRowsVariant: "skeleton" } }}
          localeText={{ ...LOCALE_TEXT_GRID, noRowsLabel: "Todavía no hay cambios de fotos." }}
        />
      </Box>
      {dialogoConfirmar}
    </SectionCard>
  );
};

// ---------------------------------------------------------------------------
// Pantalla
// ---------------------------------------------------------------------------
const FotosPublicaciones = ({ destino, destinoNombre, visible, avisar }) => {
  const [pestana, setPestana] = useState(0);
  const [filtro, setFiltro] = useState(FILTRO_INICIAL);
  const [aplicado, setAplicado] = useState(FILTRO_INICIAL);
  const [paginacion, setPaginacion] = useState({ page: 0, pageSize: 50 });
  const [datos, setDatos] = useState({ filas: [], total: 0, con_carga: 0, max_fotos: 10, aviso: null });
  const [cargando, setCargando] = useState(false);
  const [seleccion, setSeleccion] = useState([]);
  const [modo, setModo] = useState("portada");
  const [posicion, setPosicion] = useState(2);
  const [subida, setSubida] = useState(null); // { total, hechos, resultado, problemas }
  const [trabajando, setTrabajando] = useState(false);
  const [editar, setEditar] = useState(null);
  const [verUrl, setVerUrl] = useState(null);
  const [recargaHist, setRecargaHist] = useState(0);
  const inputRef = useRef(null);
  const [confirmar, dialogoConfirmar] = useConfirmar();

  const cargar = useCallback(
    async (silencioso = false) => {
      if (!destino) return;
      if (!silencioso) setCargando(true);
      try {
        const r = await mcGet("/portadas/fotos/publicaciones", {
          cuentaMlId: destino,
          ...Object.fromEntries(Object.entries(aplicado).filter(([, v]) => v)),
          page: paginacion.page + 1,
          pageSize: paginacion.pageSize,
        });
        setDatos({ filas: r.filas || [], total: Number(r.total) || 0, con_carga: Number(r.con_carga) || 0, max_fotos: r.max_fotos || 10, aviso: r.aviso || null });
      } catch (e) {
        if (!silencioso) avisar("error", await mensajeError(e, "No se pudieron consultar las publicaciones."));
      } finally {
        setCargando(false);
      }
    },
    [destino, aplicado, paginacion, avisar],
  );

  useEffect(() => {
    if (visible && pestana === 0) cargar();
  }, [visible, pestana, cargar]);

  const buscar = () => {
    setPaginacion((p) => ({ ...p, page: 0 }));
    setSeleccion([]);
    setAplicado({ ...filtro, q: filtro.q.trim() });
  };
  const limpiar = () => {
    setFiltro(FILTRO_INICIAL);
    setPaginacion((p) => ({ ...p, page: 0 }));
    setSeleccion([]);
    setAplicado(FILTRO_INICIAL);
  };

  // ---- Carga masiva
  const subir = async (lista) => {
    const archivos = [...lista];
    if (!archivos.length) return;
    const problemas = [];
    const validos = archivos.filter((a) => {
      if (!RE_ID.test(a.name)) problemas.push({ archivo: a.name, detalle: "El nombre no trae el MLMU ni el MLM (ej. MLMU987701338.jpg)." });
      else if (!/^image\/(jpe?g|png)$/i.test(a.type)) problemas.push({ archivo: a.name, detalle: "Solo JPG o PNG." });
      else if (a.size > MAX_BYTES_IMAGEN) problemas.push({ archivo: a.name, detalle: "Pesa más de 10 MB." });
      else return true;
      return false;
    });
    const resultado = { cargada: 0, sin_publicacion: 0, error: problemas.length };
    setSubida({ total: archivos.length, hechos: problemas.length, resultado: { ...resultado }, problemas: [...problemas] });
    for (const envio of enEnvios(validos)) {
      const fd = new FormData();
      fd.append("cuentaMlId", String(destino));
      envio.forEach((a) => fd.append("imagenes", a, a.name));
      try {
        const r = await mcPost("/portadas/fotos/cargar", fd);
        for (const f of r.archivos || []) {
          resultado[f.estado] = (resultado[f.estado] || 0) + 1;
          if (f.estado !== "cargada") problemas.push({ archivo: f.archivo, detalle: f.detalle });
        }
      } catch (e) {
        const msg = await mensajeError(e, "No se pudo subir este grupo de imágenes.");
        envio.forEach((a) => problemas.push({ archivo: a.name, detalle: msg }));
        resultado.error += envio.length;
      }
      setSubida((s) => ({ ...s, hechos: Math.min(s.total, s.hechos + envio.length), resultado: { ...resultado }, problemas: [...problemas] }));
    }
    avisar(resultado.cargada ? "success" : "warning", `Imágenes cargadas: ${resultado.cargada}. Sin publicación: ${resultado.sin_publicacion}. Con error: ${resultado.error}.`);
    cargar(true);
  };

  // ---- Aplicar
  const textoModo = modo === "posicion" ? `Reemplazar la foto ${posicion}` : MODOS[modo].label;
  const aplicar = async ({ claves = null, limite = null, cuantas }) => {
    const ok = await confirmar({
      titulo: limite ? `Prueba con ${limite}` : "Aplicar imágenes",
      mensaje: (
        <>
          Se pondrán en cola <b>{cuantas.toLocaleString("es-MX")}</b> publicación(es) de <b>{destinoNombre}</b> con: <b>{textoModo}</b>.
          <br />
          <br />
          Se guardan las fotos de antes para poder revertir.
        </>
      ),
      boton: "Aplicar",
    });
    if (!ok) return;
    setTrabajando(true);
    try {
      const r = await mcPost("/portadas/fotos/aplicar", { cuentaMlId: destino, claves, filtros: claves ? null : aplicado, modo, posicion, limite });
      avisar(
        r.encolados ? "success" : "info",
        `${r.encolados} en cola.${r.ya_en_cola ? ` ${r.ya_en_cola} ya tenían un cambio en cola.` : ""}${r.sin_carga ? ` ${r.sin_carga} sin imagen cargada.` : ""}`,
      );
      setSeleccion([]);
      setRecargaHist((x) => x + 1);
      setPestana(1);
    } catch (e) {
      avisar("error", await mensajeError(e, "No se pudo aplicar."));
    } finally {
      setTrabajando(false);
    }
  };

  const quitarCargas = async () => {
    const elegidas = datos.filas.filter((f) => seleccion.includes(f.clave) && f.carga);
    const todas = !elegidas.length;
    const cuantas = todas ? datos.con_carga : elegidas.length;
    const ok = await confirmar({
      titulo: "Quitar imágenes cargadas",
      mensaje: (
        <>
          Se quitan las imágenes cargadas de <b>{cuantas.toLocaleString("es-MX")}</b> publicación(es) {todas ? "del filtro actual" : "seleccionadas"}.
          <br />
          No cambia nada en Mercado Libre.
        </>
      ),
      boton: "Quitar",
      color: "warning",
    });
    if (!ok) return;
    try {
      const r = await mcPost("/portadas/fotos/cargas/quitar", { cuentaMlId: destino, claves: todas ? null : elegidas.map((f) => f.clave), filtros: todas ? aplicado : null });
      avisar("info", `${r.quitadas} imagen(es) quitadas.`);
      setSeleccion([]);
      cargar(true);
    } catch (e) {
      avisar("error", await mensajeError(e, "No se pudieron quitar."));
    }
  };

  const seleccionadasConCarga = datos.filas.filter((f) => seleccion.includes(f.clave) && f.carga).length;
  const max = datos.max_fotos;

  const columnas = [
    {
      field: "titulo",
      headerName: "Publicación",
      minWidth: 240,
      flex: 0.9,
      renderCell: (p) => (
        <Box sx={{ py: 0.75, minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: "normal" }}>
            {p.row.permalink ? (
              <Link href={p.row.permalink} target="_blank" rel="noopener noreferrer" underline="hover" color="inherit" onClick={(e) => e.stopPropagation()}>
                {p.value}
              </Link>
            ) : (
              p.value
            )}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
            {p.row.item_id} · {p.row.user_product_id || "sin MLMU"}
            {p.row.items.length > 1 ? ` · ${p.row.items.length} opciones` : ""}
          </Typography>
          <Stack direction="row" gap={0.5} sx={{ mt: 0.5 }} flexWrap="wrap">
            <EstadoChip valor={p.row.status_ml} mapa={ESTADO_ML} />
            {p.row.logistic_type === "fulfillment" && <Chip size="small" label="Full" sx={{ fontWeight: 600 }} />}
          </Stack>
        </Box>
      ),
    },
    {
      field: "fotos",
      headerName: "Fotos actuales en ML",
      minWidth: 300,
      flex: 1.1,
      sortable: false,
      renderCell: (p) =>
        p.value ? (
          p.value.length ? (
            <Tira fotos={p.value} onVer={setVerUrl} />
          ) : (
            <Typography variant="caption" color="text.secondary">Sin fotos</Typography>
          )
        ) : (
          <Typography variant="caption" color="error">No se pudieron leer</Typography>
        ),
    },
    {
      field: "carga",
      headerName: "Cómo quedarían",
      minWidth: 320,
      flex: 1.2,
      sortable: false,
      renderCell: (p) => {
        if (!p.value) return <Chip size="small" label="Sin imagen cargada" sx={{ fontWeight: 600, bgcolor: "#fff8e1", color: "#b26a00", border: "1px solid #ffcc80" }} />;
        if (!p.row.fotos) return <Tira fotos={[{ id: p.value.picture_id, url: p.value.url, nueva: true }]} onVer={setVerUrl} />;
        const r = calcular(p.row.fotos, modo, posicion, { id: p.value.picture_id, url: p.value.url, nueva: true }, max);
        if (r.error) return <Chip size="small" color="warning" label={r.error} sx={{ fontWeight: 600 }} />;
        return (
          <Box>
            <Tira fotos={[...r.fotos, ...(r.quitadas || []).map((f) => ({ ...f, quitada: true }))]} onVer={setVerUrl} />
            <Typography variant="caption" color="text.secondary">
              {p.value.archivo}
            </Typography>
          </Box>
        );
      },
    },
    {
      field: "cambios_aplicados",
      headerName: "Cambios",
      width: 150,
      sortable: false,
      renderCell: (p) => (
        <Stack gap={0.5} sx={{ py: 0.75 }}>
          {p.row.en_cola > 0 && <Chip size="small" color="info" label="En cola" sx={{ fontWeight: 600 }} />}
          {p.value > 0 ? <Chip size="small" variant="outlined" label={`Modificada ${p.value} ${p.value === 1 ? "vez" : "veces"}`} /> : <Typography variant="caption" color="text.secondary">Sin cambios</Typography>}
        </Stack>
      ),
    },
    {
      field: "acciones",
      headerName: "",
      width: 118,
      sortable: false,
      renderCell: (p) => (
        <Button size="small" variant="outlined" startIcon={<EditOutlinedIcon />} disabled={!p.row.fotos} onClick={(e) => { e.stopPropagation(); setEditar(p.row); }} sx={{ ...botonSx, my: 0.75 }}>
          Editar
        </Button>
      ),
    },
  ];

  const campo = (k) => ({ value: filtro[k], onChange: (e) => setFiltro((f) => ({ ...f, [k]: e.target.value })) });

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
      <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", md: "1.1fr 1fr" } }}>
        {/* Carga masiva */}
        <SectionCard
          icon={CloudUploadOutlinedIcon}
          title="Cargar imágenes (una por publicación)"
          subtitle="Nombre del archivo = MLMU de Aphelios, MLMU de la subcuenta o MLM de la subcuenta (ej. MLMU987701338.jpg). JPG o PNG, máximo 10 MB."
          actions={
            <Button variant="contained" size="small" startIcon={<CloudUploadOutlinedIcon />} onClick={() => inputRef.current?.click()} disabled={Boolean(subida && subida.hechos < subida.total)} sx={botonSx}>
              Elegir imágenes
            </Button>
          }
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png"
            multiple
            hidden
            onChange={(e) => {
              subir(e.target.files);
              e.target.value = "";
            }}
          />
          <Box
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              subir(e.dataTransfer.files);
            }}
            onClick={() => inputRef.current?.click()}
            sx={{ border: "2px dashed #90caf9", borderRadius: 3, p: 2, textAlign: "center", bgcolor: "#f8fbff", color: "primary.main", fontWeight: 600, cursor: "pointer", mb: 1.5 }}
          >
            <Typography variant="body2" sx={{ fontWeight: 600 }}>Arrastra aquí las imágenes o da clic para elegirlas</Typography>
          </Box>
          {subida && (
            <Stack gap={1}>
              <LinearProgress variant="determinate" value={subida.total ? Math.round((subida.hechos / subida.total) * 100) : 0} sx={{ height: 8, borderRadius: 4 }} />
              <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {subida.hechos} de {subida.total}
                </Typography>
                <Chip size="small" color="success" label={`Cargadas: ${subida.resultado.cargada}`} />
                {subida.resultado.sin_publicacion > 0 && <Chip size="small" color="secondary" variant="outlined" label={`Sin publicación: ${subida.resultado.sin_publicacion}`} />}
                {subida.resultado.error > 0 && <Chip size="small" color="error" label={`Con error: ${subida.resultado.error}`} />}
              </Stack>
              {subida.problemas.length > 0 && (
                <Alert severity="warning" sx={{ maxHeight: 140, overflow: "auto" }}>
                  {subida.problemas.slice(0, 200).map((p, i) => (
                    <Typography key={i} variant="caption" sx={{ display: "block" }}>
                      <b>{p.archivo}</b>: {p.detalle}
                    </Typography>
                  ))}
                </Alert>
              )}
            </Stack>
          )}
          <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 1 }}>
            <Chip size="small" color="success" variant="outlined" label={`Filtradas con imagen: ${datos.con_carga.toLocaleString("es-MX")}`} />
            <Chip size="small" color="warning" variant="outlined" label={`Filtradas sin imagen: ${Math.max(0, datos.total - datos.con_carga).toLocaleString("es-MX")}`} />
          </Stack>
        </SectionCard>

        {/* Cómo aplicar */}
        <SectionCard icon={TuneOutlinedIcon} title="¿Cómo se aplica la imagen nueva?" subtitle="La columna «Cómo quedarían» cambia al momento.">
          <RadioGroup value={modo} onChange={(e) => setModo(e.target.value)}>
            {Object.entries(MODOS).map(([k, m]) => (
              <Paper key={k} variant="outlined" sx={{ px: 1.5, py: 0.5, mb: 0.75, borderRadius: 2, borderColor: modo === k ? "primary.main" : undefined, bgcolor: modo === k ? "#f5faff" : undefined }}>
                <FormControlLabel
                  value={k}
                  control={<Radio size="small" />}
                  sx={{ width: "100%", m: 0 }}
                  label={
                    <Box sx={{ py: 0.5 }}>
                      <Stack direction="row" alignItems="center" gap={1}>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {k === "posicion" ? "Reemplazar la foto número" : m.label}
                        </Typography>
                        {k === "posicion" && (
                          <TextField
                            select
                            size="small"
                            value={posicion}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => {
                              setPosicion(Number(e.target.value));
                              setModo("posicion");
                            }}
                            sx={{ width: 70, "& .MuiInputBase-input": { py: 0.4 } }}
                          >
                            {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
                              <MenuItem key={n} value={n}>
                                {n}
                              </MenuItem>
                            ))}
                          </TextField>
                        )}
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        {m.ayuda}
                      </Typography>
                    </Box>
                  }
                />
              </Paper>
            ))}
          </RadioGroup>
        </SectionCard>
      </Box>

      <Paper elevation={2} sx={{ borderRadius: 3, px: 1 }}>
        <Tabs value={pestana} onChange={(e, v) => setPestana(v)}>
          <Tab label="Publicaciones" />
          <Tab label="Cola e historial" />
        </Tabs>
      </Paper>

      {pestana === 0 && (
        <SectionCard
          icon={PhotoLibraryOutlinedIcon}
          title={`Publicaciones de ${destinoNombre}`}
          subtitle="Una fila por MLMU: al cambiar las fotos de una opción, Mercado Libre las cambia también en la Clásica y la Premium. Clic en una foto para verla en grande."
          count={datos.total.toLocaleString("es-MX")}
          actions={
            <>
              <Tooltip arrow title={`Aplica solo ${PRUEBA} de las filtradas con imagen, para revisar en Mercado Libre antes de hacerlo en masa`}>
                <span>
                  <Button size="small" variant="outlined" color="warning" startIcon={<ScienceOutlinedIcon />} disabled={trabajando || !datos.con_carga} onClick={() => aplicar({ limite: PRUEBA, cuantas: Math.min(PRUEBA, datos.con_carga) })} sx={botonSx}>
                    Prueba ({PRUEBA})
                  </Button>
                </span>
              </Tooltip>
              <Button size="small" variant="outlined" startIcon={<PlayArrowOutlinedIcon />} disabled={trabajando || !seleccionadasConCarga} onClick={() => aplicar({ claves: seleccion, cuantas: seleccionadasConCarga })} sx={botonSx}>
                Aplicar a seleccionadas ({seleccionadasConCarga})
              </Button>
              <Button size="small" variant="contained" startIcon={<PlayArrowOutlinedIcon />} disabled={trabajando || !datos.con_carga} onClick={() => aplicar({ cuantas: datos.con_carga })} sx={botonSx}>
                Aplicar a todas las filtradas ({datos.con_carga.toLocaleString("es-MX")})
              </Button>
              <Tooltip arrow title="Quita las imágenes cargadas (de las seleccionadas o, si no hay selección, de todas las filtradas). No cambia nada en Mercado Libre.">
                <span>
                  <Button size="small" color="inherit" startIcon={<DeleteSweepOutlinedIcon />} disabled={trabajando || !datos.con_carga} onClick={quitarCargas} sx={botonSx}>
                    Quitar cargas
                  </Button>
                </span>
              </Tooltip>
            </>
          }
        >
          <Stack direction="row" flexWrap="wrap" gap={1.25} alignItems="center" sx={{ mb: 1.5 }}>
            <TextField size="small" label="Buscar" placeholder="Palabras del título, MLM o MLMU" {...campo("q")} onKeyDown={(e) => e.key === "Enter" && buscar()} sx={{ width: 280 }} />
            <TextField select size="small" label="Estado ML" {...campo("estado")} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }} sx={{ width: 150 }}>
              <MenuItem value="">Activas y pausadas</MenuItem>
              <MenuItem value="active">Activas</MenuItem>
              <MenuItem value="paused">Pausadas</MenuItem>
              <MenuItem value="todas">Todas (con cerradas)</MenuItem>
            </TextField>
            <TextField select size="small" label="Logística" {...campo("logistica")} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }} sx={{ width: 150 }}>
              <MenuItem value="">Todas</MenuItem>
              <MenuItem value="me">Mercado Envíos</MenuItem>
              <MenuItem value="fulfillment">Full</MenuItem>
            </TextField>
            <TextField select size="small" label="Imagen cargada" {...campo("carga")} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }} sx={{ width: 160 }}>
              <MenuItem value="">Con y sin imagen</MenuItem>
              <MenuItem value="con">Con imagen cargada</MenuItem>
              <MenuItem value="sin">Sin imagen</MenuItem>
            </TextField>
            <TextField select size="small" label="Modificadas" {...campo("modificadas")} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }} sx={{ width: 170 }}>
              <MenuItem value="">Todas</MenuItem>
              <MenuItem value="no">Nunca modificadas</MenuItem>
              <MenuItem value="si">Ya modificadas</MenuItem>
            </TextField>
            <Button size="small" variant="contained" startIcon={<SearchIcon />} onClick={buscar} sx={botonSx}>
              Buscar
            </Button>
            <Button size="small" color="inherit" startIcon={<RestartAltIcon />} onClick={limpiar} sx={botonSx}>
              Limpiar
            </Button>
            <Button size="small" color="inherit" startIcon={<RefreshIcon />} onClick={() => cargar()} sx={botonSx}>
              Actualizar
            </Button>
          </Stack>
          {datos.aviso && <Alert severity="warning" sx={{ mb: 1.5 }}>{datos.aviso}</Alert>}
          <Box sx={{ height: 680, width: "100%" }}>
            <DataGrid
              sx={gridSx}
              rows={datos.filas}
              columns={columnas}
              loading={cargando}
              getRowId={(r) => r.clave}
              getRowHeight={() => "auto"}
              density="compact"
              checkboxSelection
              rowSelectionModel={seleccion}
              onRowSelectionModelChange={setSeleccion}
              keepNonExistentRowsSelected
              disableRowSelectionOnClick
              showCellVerticalBorder
              showColumnVerticalBorder
              paginationMode="server"
              rowCount={datos.total}
              paginationModel={paginacion}
              onPaginationModelChange={setPaginacion}
              pageSizeOptions={[50]}
              slotProps={{ loadingOverlay: { variant: "skeleton", noRowsVariant: "skeleton" } }}
              localeText={{ ...LOCALE_TEXT_GRID, noRowsLabel: "Ninguna publicación coincide. Prueba con otras palabras del título." }}
            />
          </Box>
          <Typography variant="caption" color="text.secondary">
            El recuadro verde es la imagen nueva; las tachadas se quitan. Las fotos se leen en vivo de Mercado Libre (50 por página).
          </Typography>
        </SectionCard>
      )}

      {pestana === 1 && <ColaHistorial destino={destino} visible={visible && pestana === 1} avisar={avisar} onVer={setVerUrl} recarga={recargaHist} />}

      <EditorFotos
        fila={editar}
        destino={destino}
        destinoNombre={destinoNombre}
        max={max}
        onVer={setVerUrl}
        avisar={avisar}
        onCerrar={() => setEditar(null)}
        onGuardado={() => {
          avisar("success", "Fotos actualizadas en Mercado Libre.");
          setEditar(null);
          setRecargaHist((x) => x + 1);
          cargar(true);
        }}
      />

      {dialogoConfirmar}

      <Dialog open={Boolean(verUrl)} onClose={() => setVerUrl(null)} maxWidth="md" sx={{ zIndex: Z_VISOR }}>
        <DialogContent sx={{ p: 1, position: "relative" }}>
          <IconButton onClick={() => setVerUrl(null)} sx={{ position: "absolute", right: 8, top: 8, bgcolor: "rgba(255,255,255,.8)" }}>
            <CloseIcon />
          </IconButton>
          {verUrl && <Box component="img" src={verUrl} alt="" sx={{ maxWidth: "80vw", maxHeight: "80vh", display: "block" }} />}
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default FotosPublicaciones;
