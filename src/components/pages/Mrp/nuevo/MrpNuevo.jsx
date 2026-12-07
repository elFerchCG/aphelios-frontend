import React, { useMemo, useState, useEffect } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  AlertTitle,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  CircularProgress,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
  Paper,
  Tooltip,
  LinearProgress,
} from "@mui/material";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import CloseIcon from "@mui/icons-material/Close";
import FilterAltOffOutlinedIcon from "@mui/icons-material/FilterAltOffOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import SyncOutlinedIcon from "@mui/icons-material/SyncOutlined";
import PlaylistAddCheckOutlinedIcon from "@mui/icons-material/PlaylistAddCheckOutlined";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";

import { swalSuccess, swalError, swalWarning } from "../../../../helpers/sweetAlert";

// Ajusta únicamente estas rutas si tu carpeta common está en otro nivel.
import PageHeader from "../../../common/PageHeader";
import PageToolbarCard from "../../../common/PageToolbarCard";
import AppDataGrid from "../../../common/AppDataGrid";
import {
  toolbarFieldSx,
  toolbarButtonSx,
  toolbarSecondaryButtonSx,
} from "../../../common/formStyles";
import {
  modalTitleSx,
  modalContentSx,
  modalActionsSx,
  modalPrimaryButtonSx,
  modalSecondaryButtonSx,
} from "../../../common/modalStyles";

import useMrpNuevo from "./hooks/useMrpNuevo";

const numero = (n) =>
  n == null ? "N/D" : new Intl.NumberFormat("es-MX").format(Number(n));
const normalizar = (p) => ({
  ...p,
  sku: p.sku || "Sin SKU",
  proveedor: p.proveedores || "Sin proveedor",
  stock: Number(p.stock_total ?? 0),
  enCamino: Number(p.en_camino ?? 0),
  ventasSemana: p.ventas_semana == null ? null : Number(p.ventas_semana),
  puntoReorden: Number(p.punto_reorden ?? 0),
  sugerido: Number(p.sugerido ?? 0),
});
const estados = {
  critica: { label: "Crítica", color: "error" },
  media: { label: "Media", color: "warning" },
  normal: { label: "Normal", color: "success" },
};

const incidenciasDe = (p) =>
  [
    Number(p.sin_componentes) === 1 && "Sin componentes",
    Number(p.sin_proveedor) === 1 && "Sin proveedor válido",
    Number(p.sin_sku) === 1 && "Sin SKU",
  ].filter(Boolean);

const esElegible = (p) =>
  p.configuracion === "correcta" && incidenciasDe(p).length === 0;

const celdaTexto = ({ value }) => (
  <Tooltip title={value || ""} arrow>
    <Typography variant="inherit" noWrap sx={{ width: "100%" }}>
      {value}
    </Typography>
  </Tooltip>
);

function Indicador({
  titulo,
  valor,
  icono,
  descripcion,
  color = "#1e88e5",
  activo = false,
  onClick,
}) {
  return (
    <Paper
      component="button"
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      variant="outlined"
      sx={{
        flex: "1 1 170px",
        p: 1.5,
        borderRadius: 2,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        minWidth: 0,
        width: "100%",
        textAlign: "left",
        font: "inherit",
        cursor: "pointer",
        backgroundColor: activo ? "#e3f2fd" : "background.paper",
        border: activo ? "2px solid #1e88e5" : "1px solid #e0e0e0",
        transition: "background-color 150ms, border-color 150ms",
        "&:hover": { backgroundColor: "#f1f8ff", borderColor: "#64b5f6" },
        "&:focus-visible": { outline: "3px solid #90caf9", outlineOffset: 2 },
      }}
    >
      <Box>
        <Stack direction="row" alignItems="center" spacing={0.5}>
          <Typography variant="caption" color="text.secondary">
            {titulo}
          </Typography>
          <Tooltip title={descripcion} arrow>
            <InfoOutlinedIcon sx={{ fontSize: 15, color: "text.secondary" }} />
          </Tooltip>
        </Stack>
        <Typography variant="h5" fontWeight={700}>
          {numero(valor)}
        </Typography>
      </Box>
      <Box sx={{ color, display: "flex" }}>{icono}</Box>
    </Paper>
  );
}

export default function MrpNuevo() {
  const {
    resumen,
    productos,
    proveedores,
    filtros,
    paginacion,
    actualizarFiltros,
    limpiarFiltros: resetFiltros,
    cambiarPagina,
    cambiarLimite,
    productoId,
    detalleProducto: detalle,
    abrirDetalle,
    cerrarDetalle,
    loadingResumen,
    loadingProductos,
    loadingProveedores,
    loadingDetalle,
    errorResumen,
    errorProductos,
    errorProveedores,
    errorDetalle,
    recargar,
    loadingRecalculo,
    errorRecalculo,
    resultadoRecalculo,
    ejecutarRecalculo,
    limpiarResultadoRecalculo,

    // Actualización de stocks ML
    ultimaActualizacionML,
    loadingUltimaActualizacionML,
    errorUltimaActualizacionML,
    jobStocksML,
    loadingStocksML,
    consultandoJobsML,
    errorSeguimientoStocksML,
    errorStocksML,
    resultadoStocksML,
    ejecutarActualizacionStocksML,
    recuperarJobsStocksML,
    limpiarResultadoStocksML,
  } = useMrpNuevo();
  const [filtroResumen, setFiltroResumen] = useState("todos");
  const [seleccion, setSeleccion] = useState({});
  const [pedidoAbierto, setPedidoAbierto] = useState(false);
  const [ayudaAbierta, setAyudaAbierta] = useState(false);
  const [proveedorRecalculo, setProveedorRecalculo] = useState("");
  const [confirmarRecalculo, setConfirmarRecalculo] = useState(false);
  const proveedorRecalculoSeleccionado = proveedores.find(
    (p) => String(p.id) === String(proveedorRecalculo),
  );

  // ======================================================
  // ACTUALIZACIÓN DE STOCKS MERCADO LIBRE
  // ======================================================

  const [proveedorStocksML, setProveedorStocksML] = useState("todos");

  const [confirmarStocksML, setConfirmarStocksML] = useState(false);

  const [mostrarProgresoStocksML, setMostrarProgresoStocksML] = useState(false);

  // Mantener deshabilitada la ejecución real hasta
  // validar el bloqueo de concurrencia del backend.
  const habilitarEjecucionStocksML = true;

  const operacionesBloqueadas =
    loadingStocksML || consultandoJobsML || Boolean(errorSeguimientoStocksML);

  const proveedorStocksMLSeleccionado = proveedores.find(
    (p) => String(p.id) === String(proveedorStocksML),
  );

  const progresoStocksML = Math.min(
    100,
    Math.max(0, Number(jobStocksML?.progress) || 0),
  );
  const filtrados = useMemo(() => productos.map(normalizar), [productos]);
  const elegiblesVisibles = filtrados.filter(esElegible);
  const elegidos = Object.values(seleccion).filter(esElegible);
  const seleccionados = elegidos.map((p) => p.id);
  const aPedir = elegidos.filter((p) => p.sugerido > 0);
  const unidades = aPedir.reduce((s, p) => s + p.sugerido, 0);
  const todosVisibles =
    elegiblesVisibles.length > 0 &&
    elegiblesVisibles.every((p) => seleccion[p.id]);
  const algunosVisibles = elegiblesVisibles.some((p) => seleccion[p.id]);
  useEffect(() => {
    setSeleccion((prev) => {
      const next = { ...prev };
      filtrados.forEach((p) => {
        if (!esElegible(p)) delete next[p.id];
        else if (next[p.id]) next[p.id] = p;
      });
      return next;
    });
  }, [filtrados]);
  const toggle = (row) =>
    setSeleccion((prev) => {
      const next = { ...prev };
      if (next[row.id]) delete next[row.id];
      else if (esElegible(row)) next[row.id] = row;
      return next;
    });
  const toggleVisibles = (checked) =>
    setSeleccion((prev) => {
      const next = { ...prev };
      filtrados.forEach((p) => {
        if (checked && esElegible(p)) next[p.id] = p;
        else delete next[p.id];
      });
      return next;
    });
  const limpiarFiltros = () => {
    resetFiltros();
    setFiltroResumen("todos");
  };
  const alternarResumen = (tipo) => {
    const next = filtroResumen === tipo ? "todos" : tipo;
    setFiltroResumen(next);
    actualizarFiltros({
      prioridad: next === "criticos" ? "critica" : "",
      soloNecesidades: next !== "todos",
    });
  };
  const cambiarPrioridad = (prioridad) => {
    setFiltroResumen("todos");
    actualizarFiltros({ prioridad, soloNecesidades: false });
  };
  const alternarConfiguracion = (configuracion) => {
    actualizarFiltros({
      configuracion:
        filtros.configuracion === configuracion ? "" : configuracion,
    });
  };
  const recargarDatos = () => {
    setSeleccion({});
    recargar();
  };

  const abrirConfirmacionRecalculo = () => {
    if (!proveedorRecalculoSeleccionado || loadingRecalculo || operacionesBloqueadas || confirmarStocksML) return;
    limpiarResultadoRecalculo();
    setConfirmarRecalculo(true);
  };

  const cerrarConfirmacionRecalculo = () => {
    if (!loadingRecalculo) setConfirmarRecalculo(false);
  };
  const confirmarEjecucionRecalculo = async () => {
    if (!proveedorRecalculoSeleccionado || loadingRecalculo || operacionesBloqueadas || confirmarStocksML) return;

    setSeleccion({});
    await ejecutarRecalculo(proveedorRecalculo);
    setConfirmarRecalculo(false);
  };

  // ======================================================
  // NOTIFICACIONES DE RECÁLCULO
  // ======================================================

  useEffect(() => {
    if (!resultadoRecalculo && !errorRecalculo) {
      return;
    }

    if (confirmarRecalculo || loadingRecalculo) {
      return;
    }

    if (errorRecalculo) {
      swalError(
        "Error durante el recálculo",
        `${errorRecalculo}. Verifica los resultados antes de volver a ejecutar.`,
      );
    } else {
      swalSuccess(
        "Recálculo completado",
        `Se actualizaron las existencias en camino y se procesaron ${
          resultadoRecalculo.updated ?? 0
        } productos.`,
        3000,
      );
    }

    limpiarResultadoRecalculo();
  }, [
    resultadoRecalculo,
    errorRecalculo,
    confirmarRecalculo,
    loadingRecalculo,
    limpiarResultadoRecalculo,
  ]);

  const encabezadoAyuda = (titulo, descripcion) => (
    <Stack
      direction="row"
      alignItems="center"
      spacing={0.5}
      sx={{ width: "100%" }}
    >
      <Typography variant="inherit" noWrap>
        {titulo}
      </Typography>
      <Tooltip title={descripcion} arrow>
        <InfoOutlinedIcon
          sx={{ fontSize: 15, color: "text.secondary", flexShrink: 0 }}
        />
      </Tooltip>
    </Stack>
  );

  // ======================================================
  // FORMATEAR FECHA DE SINCRONIZACIÓN ML
  // ======================================================

  const formatearFechaML = (fecha) => {
    if (!fecha) return "Sin registro";

    const date = new Date(fecha);

    if (Number.isNaN(date.getTime())) {
      return "Fecha no disponible";
    }

    return new Intl.DateTimeFormat("es-MX", {
      dateStyle: "short",
      timeStyle: "medium",
      timeZone: "America/Mexico_City",
    }).format(date);
  };

  // ======================================================
  // CONFIRMAR ACTUALIZACIÓN DE STOCKS ML
  // ======================================================

  const abrirConfirmacionStocksML = () => {
    if (
      !habilitarEjecucionStocksML ||
      operacionesBloqueadas ||
      loadingRecalculo ||
      confirmarRecalculo
    ) {
      return;
    }

    limpiarResultadoStocksML();
    setConfirmarStocksML(true);
  };

  const cerrarConfirmacionStocksML = () => {
    setConfirmarStocksML(false);
  };

  const confirmarEjecucionStocksML = async () => {
    if (
      !habilitarEjecucionStocksML ||
      operacionesBloqueadas ||
      loadingRecalculo
    ) {
      return;
    }

    let usuarioId;

    try {
      const usuario = JSON.parse(localStorage.getItem("user") || "null");

      usuarioId = Number(usuario?.id_usuario);
    } catch {
      usuarioId = null;
    }

    if (!Number.isSafeInteger(usuarioId) || usuarioId <= 0) {
      swalError(
        "Usuario no identificado",
        "No fue posible identificar al usuario de la sesión.",
      );

      return;
    }

    setConfirmarStocksML(false);
    setMostrarProgresoStocksML(true);
    setSeleccion({});

    await ejecutarActualizacionStocksML({
      proveedorId: proveedorStocksML === "todos" ? null : proveedorStocksML,
      usuarioId,
    });
  };

  // ======================================================
  // NOTIFICACIONES DEL PROCESO
  // ======================================================

  useEffect(() => {
    if (!resultadoStocksML && !errorStocksML) return;

    if (loadingStocksML || consultandoJobsML) return;

    setMostrarProgresoStocksML(false);

    if (errorStocksML) {
      swalError(
        "Error durante la actualización",
        `${errorStocksML}. Verifica las existencias y los procesos activos antes de volver a ejecutar.`,
      );

      limpiarResultadoStocksML();
      return;
    }

    let resultado = resultadoStocksML?.result_json;

    if (typeof resultado === "string") {
      try {
        resultado = JSON.parse(resultado);
      } catch {
        resultado = null;
      }
    }

    const productosProcesados = resultado?.updated;
    const resumenFull = resultado?.stockFull;

    const fallidas = Number(resumenFull?.fallidas) || 0;

    if (fallidas > 0) {
      swalWarning(
        "Actualización parcial",
        `Se procesaron ${productosProcesados ?? "N/D"} productos del MRP, pero ${fallidas} publicaciones FULL presentaron errores.`,
      );
    } else if (!resumenFull) {
      swalWarning(
        "Proceso finalizado",
        "El proceso terminó, pero no se recibió el resumen de actualización de Mercado Libre.",
      );
    } else {
      swalSuccess(
        "Stocks actualizados",
        `Se actualizaron ${resumenFull.actualizadas ?? 0} publicaciones FULL y se procesaron ${productosProcesados ?? "N/D"} productos del MRP.`,
        4000,
      );
    }

    limpiarResultadoStocksML();
  }, [
    resultadoStocksML,
    errorStocksML,
    loadingStocksML,
    consultandoJobsML,
    limpiarResultadoStocksML,
  ]);

  const columnas = [
    {
      field: "seleccionar",
      headerName: "",
      width: 65,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      renderHeader: () => (
        <Checkbox
          size="small"
          disabled={loadingProductos || !elegiblesVisibles.length}
          checked={todosVisibles}
          indeterminate={algunosVisibles && !todosVisibles}
          onChange={(e) => toggleVisibles(e.target.checked)}
          inputProps={{
            "aria-label": "Seleccionar productos elegibles visibles",
          }}
        />
      ),
      renderCell: ({ row }) => (
        <Tooltip
          title={
            esElegible(row)
              ? "Seleccionar producto"
              : "Corrige la configuración antes de seleccionar"
          }
          arrow
        >
          <span>
            <Checkbox
              size="small"
              disabled={loadingProductos || !esElegible(row)}
              checked={esElegible(row) && Boolean(seleccion[row.id])}
              onChange={() => toggle(row)}
              inputProps={{ "aria-label": `Seleccionar ${row.sku}` }}
            />
          </span>
        </Tooltip>
      ),
    },
    {
      field: "sku",
      headerName: "SKU",
      minWidth: 135,
      flex: 0.75,
      renderCell: celdaTexto,
    },
    {
      field: "nombre",
      headerName: "Producto",
      minWidth: 200,
      flex: 1.5,
      renderCell: celdaTexto,
    },
    {
      field: "proveedor",
      headerName: "Proveedor",
      minWidth: 140,
      flex: 0.9,
      renderCell: celdaTexto,
    },
    {
      field: "logistica",
      headerName: "Logística",
      minWidth: 120,
      renderCell: ({ value }) =>
        value === "fulfillment"
          ? "FULL"
          : value === "cross_docking"
            ? "Cross Docking"
            : value,
    },
    {
      field: "stock",
      headerName: "Stock total",
      renderHeader: () =>
        encabezadoAyuda(
          "Stock total",
          "Incluye stock de publicaciones, FULL, en camino y pendiente de pedido.",
        ),
      type: "number",
      width: 90,
    },
    {
      field: "enCamino",
      headerName: "En camino",
      renderHeader: () =>
        encabezadoAyuda(
          "En camino",
          "Unidades pendientes de recibir; no son existencias disponibles.",
        ),
      type: "number",
      width: 110,
    },
    {
      field: "ventasSemana",
      headerName: "Ventas/sem.",
      renderHeader: () =>
        encabezadoAyuda(
          "Ventas/sem.",
          "Promedio ponderado utilizado por el MRP.",
        ),
      type: "number",
      width: 115,
      renderCell: ({ value }) => numero(value),
    },
    {
      field: "puntoReorden",
      headerName: "P. reorden",
      renderHeader: () =>
        encabezadoAyuda(
          "P. reorden",
          "Nivel de inventario de referencia para decidir cuándo reponer.",
        ),
      type: "number",
      width: 115,
    },
    {
      field: "sugerido",
      headerName: "Sugerido",
      renderHeader: () =>
        encabezadoAyuda(
          "Sugerido",
          "Unidades propuestas para reposición. Cantidad almacenada en el cálculo actual.",
        ),
      type: "number",
      width: 105,
      renderCell: ({ value }) => (
        <Typography
          variant="body2"
          fontWeight={700}
          color={value > 0 ? "primary.main" : "text.secondary"}
        >
          {value}
        </Typography>
      ),
    },
    {
      field: "prioridad",
      headerName: "Prioridad",
      renderHeader: () =>
        encabezadoAyuda(
          "Prioridad",
          "Clasificación visual del backend; no determina la generación de pedidos.",
        ),
      width: 115,
      renderCell: ({ value }) => (
        <Chip
          size="small"
          variant="outlined"
          label={estados[value].label}
          color={estados[value].color}
        />
      ),
    },
    {
      field: "configuracion",
      headerName: "Configuración",
      minWidth: 205,
      flex: 0.9,
      renderCell: ({ row }) => {
        const incidencias = incidenciasDe(row);
        const conocida = row.configuracion != null;
        return (
          <Tooltip
            title={
              incidencias.join(" · ") ||
              (conocida
                ? "Sin incidencias detectadas en las tres validaciones"
                : "Configuración no consultada")
            }
            arrow
          >
            <Chip
              size="small"
              variant="outlined"
              color={
                incidencias.length
                  ? Number(row.sin_componentes) === 1
                    ? "error"
                    : "warning"
                  : conocida
                    ? "success"
                    : "default"
              }
              label={
                incidencias.length
                  ? `${incidencias[0]}${incidencias.length > 1 ? ` +${incidencias.length - 1}` : ""}`
                  : conocida
                    ? "Sin incidencias"
                    : "N/D"
              }
            />
          </Tooltip>
        );
      },
    },
    {
      field: "detalle",
      headerName: "Detalle",
      width: 90,
      sortable: false,
      filterable: false,
      renderCell: ({ row }) => (
        <Tooltip title="Ver detalle">
          <IconButton
            size="small"
            color="primary"
            onClick={() => abrirDetalle(row.id)}
          >
            <VisibilityOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  return (
    <Box sx={{ pb: 3 }}>
      <PageHeader
        icon={DashboardOutlinedIcon}
        title="MRP · Planeación"
        subtitle="Operación espejo · Modelo de datos actual"
      />
      <Box sx={{ mx: "30px", mb: 2 }}>
        <Alert severity="info">
          Consulta de necesidades y recálculo por proveedor. La actualización de
          existencias en camino es global. No genera pedidos.
        </Alert>
        {loadingResumen && (
          <Typography variant="caption">Cargando resumen…</Typography>
        )}
        {[errorResumen, errorProductos, errorProveedores]
          .filter(Boolean)
          .map((error, i) => (
            <Alert key={i} severity="error" sx={{ mt: 1 }}>
              {error}
            </Alert>
          ))}
        {resumen?.advertencias?.map((a) => (
          <Alert key={a.codigo} severity="warning" sx={{ mt: 1 }}>
            {a.mensaje}
          </Alert>
        ))}
      </Box>
      <Box
        sx={{ mx: "30px", mb: 2, display: "flex", gap: 1.5, flexWrap: "wrap" }}
      >
        <Indicador
          titulo="Productos evaluados"
          descripcion="Total de productos incluidos en el cálculo actual. Haz clic para mostrar todos."
          valor={resumen?.total_productos}
          icono={<Inventory2OutlinedIcon />}
          activo={filtroResumen === "todos"}
          onClick={() => alternarResumen("todos")}
        />
        <Indicador
          titulo="Por reponer"
          descripcion="Productos con reposición sugerida mayor que cero. Haz clic para filtrarlos."
          valor={resumen?.productos_por_reponer}
          icono={<ShoppingCartOutlinedIcon />}
          activo={filtroResumen === "reponer"}
          onClick={() => alternarResumen("reponer")}
        />
        <Indicador
          titulo="Prioridad crítica"
          descripcion="Productos clasificados como críticos por el backend. Haz clic para filtrarlos."
          valor={resumen?.productos_criticos}
          icono={<WarningAmberOutlinedIcon />}
          color="#d32f2f"
          activo={filtroResumen === "criticos"}
          onClick={() => alternarResumen("criticos")}
        />
        <Indicador
          titulo="Unidades sugeridas"
          descripcion="Suma de unidades sugeridas. Haz clic para ver productos con reposición, de mayor a menor cantidad."
          valor={resumen?.unidades_sugeridas}
          icono={<DashboardOutlinedIcon />}
          activo={filtroResumen === "unidades"}
          onClick={() => alternarResumen("unidades")}
        />
      </Box>
      <Box sx={{ mx: "30px", mb: 2 }}>
        <Typography fontWeight={700}>Validación de configuración</Typography>
        <Typography variant="caption" color="text.secondary">
          Totales globales del cálculo actual. Las tarjetas combinan su filtro
          con los filtros activos de la tabla.
        </Typography>
        <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", mt: 1 }}>
          {[
            [
              "Con incidencias",
              "productos_con_incidencias",
              "con_incidencias",
              "#ed6c02",
              "Publicaciones con al menos una incidencia; sin duplicados.",
            ],
            [
              "Sin componentes",
              "productos_sin_componentes",
              "sin_componentes",
              "#d32f2f",
              "Publicaciones sin componentes asociados válidos.",
            ],
            [
              "Sin proveedor válido",
              "productos_sin_proveedor",
              "sin_proveedor",
              "#ed6c02",
              "Al menos un componente sin proveedor principal ni secundario válido.",
            ],
            [
              "Sin SKU",
              "productos_sin_sku",
              "sin_sku",
              "#ed6c02",
              "Publicaciones con SKU vacío o nulo.",
            ],
          ].map(([titulo, campo, filtro, color, descripcion]) => (
            <Indicador
              key={filtro}
              titulo={titulo}
              valor={resumen?.[campo]}
              descripcion={descripcion}
              color={
                resumen?.[campo] != null && Number(resumen[campo]) === 0
                  ? "#2e7d32"
                  : color
              }
              icono={
                resumen?.[campo] != null && Number(resumen[campo]) === 0 ? (
                  <CheckCircleOutlineIcon />
                ) : (
                  <WarningAmberOutlinedIcon />
                )
              }
              activo={filtros.configuracion === filtro}
              onClick={() => alternarConfiguracion(filtro)}
            />
          ))}
        </Box>
      </Box>
      {/* Preparación del MRP nuevo: guía visual, sin endpoints ni acciones simuladas. */}
      <Box sx={{ mx: "30px", mb: 2 }}>
        <Accordion
          variant="outlined"
          disableGutters
          sx={{
            borderRadius: "12px !important",
            overflow: "hidden",
            "&:before": { display: "none" },
          }}
        >
          <AccordionSummary
            expandIcon={<ExpandMoreIcon color="primary" />}
            sx={{
              px: 2.5,
              minHeight: 60,
              "& .MuiAccordionSummary-content": { my: 1.5 },
            }}
          >
            <Stack
              direction="row"
              alignItems="center"
              spacing={1.5}
              sx={{ flexWrap: "wrap" }}
            >
              <PlaylistAddCheckOutlinedIcon color="primary" />
              <Box>
                <Typography fontWeight={700}>
                  Preparación y ejecución del MRP
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Pasos para operar el modelo actual y acciones de recuperación
                  manual
                </Typography>
              </Box>
              <Chip
                label="Integración parcial"
                size="small"
                variant="outlined"
                color="info"
              />
            </Stack>
          </AccordionSummary>
          <AccordionDetails sx={{ px: 2.5, pt: 0, pb: 2.5 }}>
            <Alert severity="info" sx={{ mb: 2 }}>
              La actualización de existencias en camino y el recálculo por
              proveedor están disponibles. Las demás operaciones siguen
              pendientes.
            </Alert>

            <Stack spacing={1.5}>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
              <Stack spacing={2}>
                {/* Encabezado */}
                <Stack
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  flexWrap="wrap"
                >
                  <Typography fontWeight={700}>
                    Paso 1 · Actualizar datos de Mercado Libre
                  </Typography>

                  <Chip
                    label={
                      loadingStocksML
                        ? "Actualización en curso"
                        : consultandoJobsML
                          ? "Consultando procesos"
                          : errorSeguimientoStocksML
                            ? "Seguimiento no disponible"
                            : loadingUltimaActualizacionML
                              ? "Consultando existencias"
                              : errorUltimaActualizacionML
                                ? "Error de consulta"
                                : !ultimaActualizacionML?.total
                                  ? "Sin registros"
                                  : ultimaActualizacionML?.sameDay
                                    ? "Fecha uniforme"
                                    : "Fechas diferentes"
                    }
                    size="small"
                    color={
                      errorUltimaActualizacionML || errorSeguimientoStocksML
                        ? "error"
                        : loadingStocksML
                          ? "info"
                          : loadingUltimaActualizacionML ||
                              consultandoJobsML ||
                              !ultimaActualizacionML?.total
                            ? "default"
                            : ultimaActualizacionML?.sameDay
                              ? "success"
                              : "warning"
                    }
                    variant="outlined"
                  />
                </Stack>

                <Typography variant="body2" color="text.secondary">
                  Comprueba existencias y publicaciones antes del cálculo. Si
                  falla la actualización automática, el planeador podrá
                  reintentar manualmente cada proceso por separado.
                </Typography>

                {/* Información de última sincronización */}
                <Box
                  sx={{
                    p: 1.5,
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 2,
                    bgcolor: "action.hover",
                  }}
                >
                  <Typography variant="caption" color="text.secondary">
                    Última sincronización de existencias FULL
                  </Typography>

                  {loadingUltimaActualizacionML ? (
                    <Stack
                      direction="row"
                      spacing={1}
                      alignItems="center"
                      sx={{ mt: 0.5 }}
                    >
                      <CircularProgress size={16} />

                      <Typography variant="body2">
                        Consultando última actualización...
                      </Typography>
                    </Stack>
                  ) : errorUltimaActualizacionML ? (
                    <Typography variant="body2" color="error">
                      No fue posible consultar la sincronización.
                    </Typography>
                  ) : (
                    <>
                      <Typography variant="body1" fontWeight={700}>
                        {formatearFechaML(ultimaActualizacionML?.max)}
                      </Typography>

                      <Typography variant="caption" color="text.secondary">
                        {Number(
                          ultimaActualizacionML?.total ?? 0,
                        ).toLocaleString("es-MX")}{" "}
                        registros de existencias
                      </Typography>
                    </>
                  )}
                </Box>

                {/* Error de consulta */}
                {errorUltimaActualizacionML && (
                  <Alert severity="error" variant="outlined">
                    {errorUltimaActualizacionML}
                  </Alert>
                )}

                {/* Advertencia de sincronización */}
                {!loadingUltimaActualizacionML &&
                  !errorUltimaActualizacionML &&
                  ultimaActualizacionML?.total > 0 &&
                  !ultimaActualizacionML?.sameDay && (
                    <Alert severity="warning" variant="outlined">
                      Existen registros con diferentes fechas de actualización.
                      No todas las existencias fueron sincronizadas el mismo
                      día.
                    </Alert>
                  )}

                {/* Selector y botones de actualización */}
                <Stack direction={{ xs: "column", md: "row" }} spacing={1.5}>
                  <TextField
                    select
                    size="small"
                    label="Proveedor para recálculo posterior"
                    value={proveedorStocksML}
                    onChange={(e) => setProveedorStocksML(e.target.value)}
                    disabled={
                      operacionesBloqueadas ||
                      loadingRecalculo ||
                      confirmarRecalculo ||
                      confirmarStocksML ||
                      loadingProveedores ||
                      Boolean(errorProveedores)
                    }
                    sx={{
                      ...toolbarFieldSx,
                      flex: 1,
                      minWidth: 220,
                    }}
                  >
                    <MenuItem value="todos">Todos los proveedores</MenuItem>

                    {proveedores.map((p) => (
                      <MenuItem key={p.id} value={String(p.id)}>
                        {p.nombre}
                      </MenuItem>
                    ))}
                  </TextField>

                  <Tooltip
                    title={
                      !habilitarEjecucionStocksML
                        ? "Pendiente de validar la ejecución del backend"
                        : "Actualizar existencias de Mercado Libre"
                    }
                  >
                    <span>
                      <Button
                        variant="contained"
                        sx={toolbarButtonSx}
                        disabled={
                          !habilitarEjecucionStocksML ||
                          operacionesBloqueadas ||
                          loadingRecalculo ||
                          confirmarRecalculo ||
                          confirmarStocksML ||
                          loadingProveedores ||
                          Boolean(errorProveedores) ||
                          (proveedorStocksML !== "todos" &&
                            !proveedorStocksMLSeleccionado)
                        }
                        onClick={abrirConfirmacionStocksML}
                        startIcon={
                          loadingStocksML ? (
                            <CircularProgress size={18} color="inherit" />
                          ) : (
                            <SyncOutlinedIcon />
                          )
                        }
                      >
                        {loadingStocksML
                          ? "Actualizando stocks..."
                          : "Actualizar stocks ML"}
                      </Button>
                    </span>
                  </Tooltip>

                  <Tooltip title="Pendiente de integrar la sincronización de publicaciones del modelo actual">
                    <span>
                      <Button
                        disabled
                        variant="outlined"
                        startIcon={<SyncOutlinedIcon />}
                        sx={toolbarSecondaryButtonSx}
                      >
                        Actualizar publicaciones
                      </Button>
                    </span>
                  </Tooltip>
                </Stack>

                {/* Alcance de la operación */}
                <Alert severity="info" variant="outlined">
                  La actualización de existencias FULL se realiza globalmente.
                  El proveedor seleccionado únicamente limita el recálculo
                  posterior de stocks del MRP, independientemente de los filtros
                  y la selección de la tabla.
                </Alert>

                {/* Consulta de procesos activos */}
                {consultandoJobsML && (
                  <Stack direction="row" spacing={1} alignItems="center">
                    <CircularProgress size={16} />

                    <Typography variant="caption" color="text.secondary">
                      Verificando procesos activos...
                    </Typography>
                  </Stack>
                )}

                {/* Progreso de actualización */}
                {loadingStocksML && (
                  <Box
                    sx={{
                      p: 1.5,
                      border: 1,
                      borderColor: "divider",
                      borderRadius: 2,
                    }}
                  >
                    <Stack spacing={1.5}>
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                        gap={1}
                      >
                        <Typography variant="body2" fontWeight={600}>
                          {jobStocksML?.message || "Iniciando actualización..."}
                        </Typography>

                        <Typography
                          variant="body2"
                          fontWeight={700}
                          color="primary"
                        >
                          {progresoStocksML}%
                        </Typography>
                      </Stack>

                      <LinearProgress
                        variant={jobStocksML ? "determinate" : "indeterminate"}
                        value={progresoStocksML}
                        sx={{
                          height: 8,
                          borderRadius: 4,
                        }}
                      />

                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                        flexWrap="wrap"
                        gap={1}
                      >
                        <Typography variant="caption" color="text.secondary">
                          Proceso: {jobStocksML?.job_id || "En espera"}
                        </Typography>

                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => setMostrarProgresoStocksML(true)}
                          sx={toolbarSecondaryButtonSx}
                        >
                          Ver progreso
                        </Button>
                      </Stack>
                    </Stack>
                  </Box>
                )}

                {/* Errores de seguimiento */}
                {errorSeguimientoStocksML && (
                  <Alert
                    severity="warning"
                    variant="outlined"
                    action={
                      !loadingStocksML && (
                        <Button
                          color="inherit"
                          size="small"
                          disabled={consultandoJobsML}
                          onClick={recuperarJobsStocksML}
                        >
                          Reintentar
                        </Button>
                      )
                    }
                  >
                    {errorSeguimientoStocksML}
                  </Alert>
                )}
              </Stack>
            </Paper>
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                <Stack
                  direction={{ xs: "column", md: "row" }}
                  justifyContent="space-between"
                  alignItems={{ xs: "flex-start", md: "center" }}
                  gap={1.5}
                >
                  <Box sx={{ flex: 1 }}>
                    <Stack
                      direction="row"
                      spacing={1}
                      alignItems="center"
                      flexWrap="wrap"
                    >
                      <Typography fontWeight={700}>
                        Paso 2 · Revisar el retiro general
                      </Typography>
                      <Chip
                        label="Estado sin consultar"
                        size="small"
                        variant="outlined"
                      />
                    </Stack>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ mt: 0.5 }}
                    >
                      Antes de generar pedidos, revisa los retiros pendientes
                      para que las existencias comprometidas se descuenten según
                      las reglas del proceso actual.
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Último retiro: pendiente de consulta al backend.
                    </Typography>
                  </Box>
                  <Tooltip title="Se habilitará al integrar el flujo de retiro general">
                    <span>
                      <Button
                        disabled
                        variant="outlined"
                        startIcon={<AssignmentOutlinedIcon />}
                        sx={toolbarSecondaryButtonSx}
                      >
                        Consultar retiros
                      </Button>
                    </span>
                  </Tooltip>
                </Stack>
              </Paper>
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                <Stack spacing={2}>
                  <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                    flexWrap="wrap"
                  >
                    <Typography fontWeight={700}>
                      Paso 3 · Revisar necesidades de reposición
                    </Typography>
                    <Chip
                      label="Recálculo disponible"
                      size="small"
                      color="success"
                      variant="outlined"
                    />
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    Actualiza existencias pendientes y recalcula necesidades con
                    el motor actual.
                  </Typography>
                  <Stack direction={{ xs: "column", md: "row" }} spacing={1.5}>
                    <TextField
                      select
                      size="small"
                      label="Proveedor para recálculo"
                      value={proveedorRecalculo}
                      onChange={(e) => setProveedorRecalculo(e.target.value)}
                      disabled={
                        operacionesBloqueadas ||
                        confirmarStocksML ||
                        loadingProveedores ||
                        loadingRecalculo ||
                        confirmarRecalculo ||
                        Boolean(errorProveedores)
                      }
                      sx={{ ...toolbarFieldSx, flex: 1, minWidth: 220 }}
                    >
                      <MenuItem value="">Seleccionar proveedor</MenuItem>
                      {proveedores.map((p) => (
                        <MenuItem key={p.id} value={String(p.id)}>
                          {p.nombre}
                        </MenuItem>
                      ))}
                    </TextField>
                    <Button
                      variant="contained"
                      sx={toolbarButtonSx}
                      disabled={
                        operacionesBloqueadas ||
                        confirmarStocksML ||
                        !proveedorRecalculoSeleccionado ||
                        loadingProveedores ||
                        loadingRecalculo ||
                        confirmarRecalculo ||
                        Boolean(errorProveedores)
                      }
                      onClick={abrirConfirmacionRecalculo}
                      startIcon={
                        loadingRecalculo ? (
                          <CircularProgress size={18} color="inherit" />
                        ) : (
                          <SyncOutlinedIcon />
                        )
                      }
                    >
                      {loadingRecalculo
                        ? "Recalculando..."
                        : "Actualizar y recalcular"}
                    </Button>
                  </Stack>
                  <Alert severity="info" variant="outlined">
                    Las existencias en camino y planeadas se actualizan
                    globalmente. El recálculo se limita a los productos
                    asociados al proveedor principal seleccionado,
                    independientemente de los filtros y la selección de la
                    tabla.
                  </Alert>
                </Stack>
              </Paper>
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                <Stack
                  direction={{ xs: "column", md: "row" }}
                  justifyContent="space-between"
                  alignItems={{ xs: "flex-start", md: "center" }}
                  gap={1.5}
                >
                  <Box sx={{ flex: 1 }}>
                    <Stack
                      direction="row"
                      spacing={1}
                      alignItems="center"
                      flexWrap="wrap"
                    >
                      <Typography fontWeight={700}>
                        Paso 4 · Previsualizar y generar pedidos
                      </Typography>
                      <Chip
                        label="Previsualización disponible"
                        size="small"
                        color="success"
                        variant="outlined"
                      />
                    </Stack>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ mt: 0.5 }}
                    >
                      Selecciona productos en la tabla y revisa el resumen de
                      cantidades seleccionadas. La generación real, el
                      seguimiento y las reglas de backorder aún no están
                      conectados.
                    </Typography>
                  </Box>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                    <Button
                      variant="outlined"
                      sx={toolbarSecondaryButtonSx}
                      disabled={!seleccionados.length || loadingProductos}
                      onClick={() => setPedidoAbierto(true)}
                    >
                      Previsualizar pedido
                    </Button>
                    <Tooltip title="La generación real está deshabilitada por ahora">
                      <span>
                        <Button
                          disabled
                          variant="contained"
                          sx={toolbarButtonSx}
                        >
                          Generar pedidos
                        </Button>
                      </span>
                    </Tooltip>
                  </Stack>
                </Stack>
              </Paper>
            </Stack>
          </AccordionDetails>
        </Accordion>
      </Box>
      <PageToolbarCard>
        <Stack
          direction={{ xs: "column", lg: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "stretch", lg: "center" }}
          gap={1.5}
          sx={{ mb: 1.5 }}
        >
          <Box>
            <Typography variant="h6" fontWeight={700}>
              Necesidades de reposición
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {filtrados.length} productos mostrados · {seleccionados.length}{" "}
              seleccionados
              {filtroResumen !== "todos"
                ? ` · Filtro rápido: ${{ reponer: "Por reponer", criticos: "Prioridad crítica", unidades: "Unidades sugeridas" }[filtroResumen]}`
                : ""}
            </Typography>
          </Box>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            alignItems={{ xs: "stretch", sm: "center" }}
          >
            <Button
              variant="outlined"
              startIcon={<HelpOutlineIcon />}
              sx={toolbarSecondaryButtonSx}
              onClick={() => setAyudaAbierta(true)}
            >
              ¿Cómo interpretar?
            </Button>
            <Button
              variant="contained"
              startIcon={<ShoppingCartOutlinedIcon />}
              sx={toolbarButtonSx}
              disabled={!seleccionados.length || loadingProductos}
              onClick={() => setPedidoAbierto(true)}
            >
              Previsualizar pedido ({seleccionados.length})
            </Button>
          </Stack>
        </Stack>
        <Stack direction="row" alignItems="center" gap={1.5} flexWrap="wrap">
          <TextField
            size="small"
            label="Buscar SKU o producto"
            value={filtros.busqueda}
            onChange={(e) => actualizarFiltros({ busqueda: e.target.value })}
            sx={{ ...toolbarFieldSx, flex: "1 1 260px", minWidth: 190 }}
            InputProps={{
              startAdornment: (
                <SearchIcon sx={{ mr: 1, color: "text.secondary" }} />
              ),
            }}
          />
          <TextField
            select
            size="small"
            label="Proveedor"
            disabled={loadingProveedores}
            value={filtros.proveedorId}
            onChange={(e) => actualizarFiltros({ proveedorId: e.target.value })}
            sx={{ ...toolbarFieldSx, flex: "1 1 160px", minWidth: 150 }}
          >
            <MenuItem value="">Todos</MenuItem>
            {proveedores.map((p) => (
              <MenuItem key={p.id} value={String(p.id)}>
                {p.nombre}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Prioridad"
            value={filtros.prioridad}
            onChange={(e) => cambiarPrioridad(e.target.value)}
            sx={{ ...toolbarFieldSx, flex: "1 1 145px", minWidth: 140 }}
          >
            <MenuItem value="">Todas</MenuItem>
            <MenuItem value="critica">Crítica</MenuItem>
            <MenuItem value="media">Media</MenuItem>
            <MenuItem value="normal">Normal</MenuItem>
          </TextField>
          <TextField
            select
            size="small"
            label="Configuración"
            value={filtros.configuracion ?? ""}
            onChange={(e) =>
              actualizarFiltros({ configuracion: e.target.value })
            }
            sx={{ ...toolbarFieldSx, flex: "1 1 190px", minWidth: 180 }}
          >
            <MenuItem value="">Todas</MenuItem>
            <MenuItem value="correcta">Sin incidencias</MenuItem>
            <MenuItem value="con_incidencias">Con incidencias</MenuItem>
            <MenuItem value="sin_componentes">Sin componentes</MenuItem>
            <MenuItem value="sin_proveedor">Sin proveedor válido</MenuItem>
            <MenuItem value="sin_sku">Sin SKU</MenuItem>
          </TextField>
          <TextField
            select
            disabled
            size="small"
            label="Cuenta ML"
            value="todas"
            sx={{ ...toolbarFieldSx, minWidth: 140 }}
          >
            <MenuItem value="todas">No disponible</MenuItem>
          </TextField>
          <Button
            variant="outlined"
            startIcon={<SyncOutlinedIcon />}
            onClick={recargarDatos}
            sx={toolbarSecondaryButtonSx}
          >
            Recargar
          </Button>
          <Button
            variant="outlined"
            startIcon={<FilterAltOffOutlinedIcon />}
            sx={toolbarSecondaryButtonSx}
            onClick={limpiarFiltros}
          >
            Limpiar
          </Button>
        </Stack>
      </PageToolbarCard>
      <Paper
        variant="outlined"
        sx={{ mx: "30px", borderRadius: 3, overflow: "hidden" }}
      >
        <AppDataGrid
          rows={filtrados}
          columns={columnas}
          getRowId={(row) => row.id}
          exportFileName="mrp-nuevo"
          loading={loadingProductos}
          paginationMode="server"
          rowCount={paginacion.total}
          paginationModel={{
            page: filtros.pagina - 1,
            pageSize: filtros.limite,
          }}
          onPaginationModelChange={(model) => {
            if (model.pageSize !== filtros.limite)
              cambiarLimite(model.pageSize);
            else if (model.page !== filtros.pagina - 1)
              cambiarPagina(model.page + 1);
          }}
          pageSizeOptions={[5, 10, 25, 50, 100]}
          disableColumnSorting
          disableColumnFilter
          disableColumnMenu
          height={Math.max(360, Math.min(620, 115 + filtrados.length * 52))}
          showToolbar={false}
        />
        <Box
          sx={{
            px: 2,
            py: 1,
            borderTop: "1px solid",
            borderColor: "divider",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Typography variant="caption" color="text.secondary">
            {seleccionados.length} seleccionados ·{" "}
            {filtrados.length - elegiblesVisibles.length} no elegibles en esta
            página
          </Typography>
          <Button
            size="small"
            disabled={!seleccionados.length}
            onClick={() => setSeleccion({})}
          >
            Limpiar selección
          </Button>
        </Box>
      </Paper>

      <Dialog open={confirmarStocksML} onClose={cerrarConfirmacionStocksML} fullWidth maxWidth="sm">
        <DialogTitle sx={modalTitleSx}>Actualizar stocks de Mercado Libre</DialogTitle>
        <DialogContent sx={modalContentSx}>
          <Stack spacing={2}>
            <Typography variant="body2">Se utilizará el proceso del MRP actual.</Typography>
            <Alert severity="info">
              <AlertTitle>Proveedor para recálculo</AlertTitle>
              {proveedorStocksML === "todos" ? "Todos los proveedores" : proveedorStocksMLSeleccionado?.nombre || "Proveedor seleccionado"}
            </Alert>
            <Alert severity="warning">
              La sincronización FULL es global. El proveedor limita únicamente el recálculo posterior de stocks. El proceso puede tardar varios minutos. No genera órdenes ni recalcula cantidades pendientes de pedido.
            </Alert>
          </Stack>
        </DialogContent>
        <DialogActions sx={modalActionsSx}>
          <Button onClick={cerrarConfirmacionStocksML} sx={modalSecondaryButtonSx}>Cancelar</Button>
          <Button variant="contained" onClick={confirmarEjecucionStocksML} disabled={!habilitarEjecucionStocksML || operacionesBloqueadas || loadingRecalculo || (proveedorStocksML !== "todos" && !proveedorStocksMLSeleccionado)} sx={modalPrimaryButtonSx}>Confirmar actualización</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={mostrarProgresoStocksML} onClose={() => setMostrarProgresoStocksML(false)} fullWidth maxWidth="sm">
        <DialogTitle sx={modalTitleSx}>Actualización de stocks ML</DialogTitle>
        <DialogContent sx={modalContentSx}>
          <Stack spacing={3}>
            <Stack alignItems="center" spacing={2}>
              {loadingStocksML && <CircularProgress size={48} />}
              <Typography variant="h4" color="primary" fontWeight={600}>{progresoStocksML}%</Typography>
              <Typography variant="body2" textAlign="center">{jobStocksML?.message || "Preparando actualización..."}</Typography>
            </Stack>
            <LinearProgress variant={jobStocksML ? "determinate" : "indeterminate"} value={progresoStocksML} sx={{ height: 10, borderRadius: 5 }} />
            {errorSeguimientoStocksML && <Alert severity="warning">{errorSeguimientoStocksML}</Alert>}
            <Alert severity="info">Cerrar esta ventana no cancela el proceso del servidor.</Alert>
          </Stack>
        </DialogContent>
        <DialogActions sx={modalActionsSx}>
          <Button onClick={() => setMostrarProgresoStocksML(false)} sx={modalSecondaryButtonSx}>{loadingStocksML ? "Continuar en segundo plano" : "Cerrar"}</Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={confirmarRecalculo}
        onClose={cerrarConfirmacionRecalculo}
        disableEscapeKeyDown={loadingRecalculo}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle sx={modalTitleSx}>
          Confirmar recálculo de necesidades
        </DialogTitle>
        <DialogContent sx={modalContentSx}>
          <Stack spacing={2}>
            <Typography fontWeight={700}>
              {proveedorRecalculoSeleccionado?.nombre || "N/D"}
            </Typography>
            <Alert severity="warning">
              <AlertTitle>Alcance de la operación</AlertTitle>
              Se actualizarán globalmente las existencias en camino y planeadas.
              Se recalcularán los productos asociados al proveedor principal
              seleccionado, incluidos los obsoletos si el motor actual los
              procesa. Se limpiará la selección de la tabla.
            </Alert>
            <Typography variant="body2">
              No se generan pedidos ni órdenes de compra o producción.
            </Typography>
            {loadingRecalculo && (
              <Stack direction="row" spacing={1.5} alignItems="center">
                <CircularProgress size={24} />
                <Typography variant="body2">
                  Procesando. No cierres esta pantalla.
                </Typography>
              </Stack>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={modalActionsSx}>
          <Button
            onClick={cerrarConfirmacionRecalculo}
            disabled={loadingRecalculo}
            sx={modalSecondaryButtonSx}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            onClick={confirmarEjecucionRecalculo}
            disabled={loadingRecalculo || operacionesBloqueadas || confirmarStocksML || !proveedorRecalculoSeleccionado}
            sx={modalPrimaryButtonSx}
          >
            {loadingRecalculo ? "Procesando..." : "Confirmar recálculo"}
          </Button>
        </DialogActions>
      </Dialog>


      {/* Guía contextual: reglas de la demo, no reglas productivas del MRP. */}
      <Dialog
        open={ayudaAbierta}
        onClose={() => setAyudaAbierta(false)}
        fullWidth
        maxWidth="md"
        aria-labelledby="mrp-guia-titulo"
      >
        <DialogTitle sx={modalTitleSx} id="mrp-guia-titulo">
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
          >
            <Stack direction="row" spacing={1} alignItems="center">
              <HelpOutlineIcon color="primary" />
              <span>Guía de planeación del MRP</span>
            </Stack>
            <IconButton
              aria-label="Cerrar guía"
              onClick={() => setAyudaAbierta(false)}
            >
              <CloseIcon />
            </IconButton>
          </Stack>
        </DialogTitle>
        <DialogContent sx={modalContentSx}>
          <Alert severity="info" sx={{ mb: 2 }}>
            Esta guía describe los cálculos existentes y la clasificación
            visual. No sustituye las reglas de generación del MRP anterior.
          </Alert>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
            Prioridades
          </Typography>
          <Stack spacing={1.5} sx={{ mb: 2.5 }}>
            {[
              {
                clave: "critica",
                texto:
                  "Sugerencia mayor que cero y stock total menor o igual al stock de seguridad.",
              },
              {
                clave: "media",
                texto:
                  "Requiere seguimiento: producto con reposición sugerida, sin clasificación crítica.",
              },
              {
                clave: "normal",
                texto: "Sin reposición inmediata: sin sugerencia positiva.",
              },
            ].map(({ clave, texto }) => (
              <Stack
                key={clave}
                direction={{ xs: "column", sm: "row" }}
                alignItems={{ xs: "flex-start", sm: "center" }}
                spacing={1.5}
              >
                <Chip
                  label={estados[clave].label}
                  color={estados[clave].color}
                  size="small"
                  variant="outlined"
                  sx={{ minWidth: 85 }}
                />
                <Typography variant="body2">{texto}</Typography>
              </Stack>
            ))}
          </Stack>
          <Divider sx={{ mb: 2 }} />
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
            Indicadores superiores
          </Typography>
          <Stack spacing={1} sx={{ mb: 2.5 }}>
            {[
              [
                "Productos evaluados",
                "Cantidad total de productos incluidos en el cálculo. Muestra todos al pulsar.",
              ],
              [
                "Por reponer",
                "Cantidad de productos con sugerencia mayor que cero. Filtra esos productos.",
              ],
              [
                "Prioridad crítica",
                "Cantidad de productos clasificados como críticos por el backend. Filtra los críticos.",
              ],
              [
                "Unidades sugeridas",
                "Suma de las cantidades propuestas. Filtra los productos a reponer y los ordena de mayor a menor sugerencia.",
              ],
            ].map(([titulo, descripcion]) => (
              <Box key={titulo}>
                <Typography variant="body2">
                  <strong>{titulo}:</strong> {descripcion}
                </Typography>
              </Box>
            ))}
          </Stack>
          <Divider sx={{ mb: 2 }} />
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
            Columnas de la tabla
          </Typography>
          <Stack spacing={1}>
            {[
              [
                "Stock",
                "Stock total calculado, incluye cantidades en camino y pendientes.",
              ],
              [
                "En camino",
                "Unidades pendientes de recibir; no son existencias disponibles.",
              ],
              ["Ventas/sem.", "Promedio ponderado utilizado por el MRP."],
              [
                "P. reorden",
                "Punto de reorden: nivel de inventario de referencia para decidir cuándo reponer.",
              ],
              [
                "Sugerido",
                "Cantidad propuesta de reposición, ficticia por ahorastración.",
              ],
              [
                "Prioridad",
                "Clasificación visual de atención: Crítica, Media o Normal.",
              ],
            ].map(([titulo, descripcion]) => (
              <Typography key={titulo} variant="body2">
                <strong>{titulo}:</strong> {descripcion}
              </Typography>
            ))}
          </Stack>
          <Alert severity="warning" sx={{ mt: 2.5 }}>
            La previsualización no genera pedidos, órdenes de compra ni órdenes
            de producción. Los productos con sugerencia cero se muestran para
            revisión, pero no sumarían unidades al pedido.
          </Alert>
        </DialogContent>
        <DialogActions sx={modalActionsSx}>
          <Button
            variant="outlined"
            sx={modalSecondaryButtonSx}
            onClick={() => setAyudaAbierta(false)}
          >
            Cerrar
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={pedidoAbierto}
        onClose={() => setPedidoAbierto(false)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle sx={modalTitleSx}>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
          >
            <span>Previsualización del pedido</span>
            <IconButton onClick={() => setPedidoAbierto(false)}>
              <CloseIcon />
            </IconButton>
          </Stack>
        </DialogTitle>
        <DialogContent sx={modalContentSx}>
          <Alert severity="warning" sx={{ mb: 2 }}>
            Resumen de la selección consultada; puede contener datos de páginas
            anteriores. No es una simulación del motor MRP ni genera documentos.
          </Alert>
          <Stack direction="row" gap={1.5} flexWrap="wrap" sx={{ mb: 2 }}>
            <Paper
              variant="outlined"
              sx={{ flex: "1 1 170px", p: 1.5, borderRadius: 2 }}
            >
              <Typography variant="caption" color="text.secondary">
                Seleccionados
              </Typography>
              <Typography variant="h5" fontWeight={700}>
                {elegidos.length}
              </Typography>
            </Paper>
            <Paper
              variant="outlined"
              sx={{ flex: "1 1 170px", p: 1.5, borderRadius: 2 }}
            >
              <Typography variant="caption" color="text.secondary">
                Por reponer
              </Typography>
              <Typography variant="h5" fontWeight={700}>
                {aPedir.length}
              </Typography>
            </Paper>
            <Paper
              variant="outlined"
              sx={{ flex: "1 1 170px", p: 1.5, borderRadius: 2 }}
            >
              <Typography variant="caption" color="text.secondary">
                Unidades
              </Typography>
              <Typography variant="h5" fontWeight={700}>
                {numero(unidades)}
              </Typography>
            </Paper>
          </Stack>
          <AppDataGrid
            height={Math.max(240, Math.min(450, 115 + elegidos.length * 52))}
            showToolbar={false}
            rows={elegidos}
            columns={[
              { field: "sku", headerName: "SKU", minWidth: 140, flex: 1 },
              {
                field: "nombre",
                headerName: "Producto",
                minWidth: 200,
                flex: 2,
              },
              {
                field: "proveedor",
                headerName: "Proveedor",
                minWidth: 140,
                flex: 1,
              },
              {
                field: "sugerido",
                headerName: "Cantidad",
                type: "number",
                width: 110,
              },
              {
                field: "resultado",
                headerName: "Resultado",
                minWidth: 145,
                renderCell: ({ row }) => (
                  <Chip
                    size="small"
                    color={row.sugerido > 0 ? "success" : "default"}
                    label={
                      row.sugerido > 0 ? "Con sugerencia" : "Sin reposición"
                    }
                  />
                ),
              },
            ]}
          />
          <Typography variant="caption" color="text.secondary">
            Los productos con cantidad 0 se muestran para revisión, pero no
            suman unidades a esta vista previa.
          </Typography>
        </DialogContent>
        <DialogActions sx={modalActionsSx}>
          <Button
            variant="outlined"
            sx={modalSecondaryButtonSx}
            onClick={() => setPedidoAbierto(false)}
          >
            Cerrar
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={productoId !== null}
        onClose={cerrarDetalle}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle sx={modalTitleSx}>Detalle de planeación</DialogTitle>
        <DialogContent sx={modalContentSx}>
          {loadingDetalle && <CircularProgress size={28} />}
          {errorDetalle && <Alert severity="error">{errorDetalle}</Alert>}
          {detalle && (
            <Stack spacing={1.5}>
              <Typography variant="h6">{detalle.nombre}</Typography>
              <Typography variant="body2" color="text.secondary">
                SKU: {detalle.sku || "Sin SKU"} · {detalle.mlm}
              </Typography>
              <Divider />
              {[
                ["Estado", detalle.estado],
                ["Logística", detalle.logistica],
                ["Stock publicación", detalle.stock_fisico],
                ["Stock FULL", detalle.stock_full],
                ["Stock total", detalle.stock_total],
                ["En camino", detalle.en_camino],
                ["Pendiente", detalle.pendiente],
                ["Promedio ponderado", detalle.ventas_semana],
                ["Pronóstico semanal", detalle.pronostico_semanal],
                ["Seguridad", detalle.seguridad],
                ["Punto de reorden", detalle.punto_reorden],
                ["Máximo", detalle.maximo],
                ["Pedido calculado", detalle.pedido_calculado],
                ["Reposición sugerida", detalle.sugerido],
                ["Excedente", detalle.excedente],
                ["Retiro", detalle.retiro],
                ["Colchón", detalle.colchon],
              ].map(([etiqueta, valor]) => (
                <Stack
                  key={etiqueta}
                  direction="row"
                  justifyContent="space-between"
                  gap={2}
                >
                  <Typography color="text.secondary">{etiqueta}</Typography>
                  <Typography fontWeight={600}>{valor ?? "N/D"}</Typography>
                </Stack>
              ))}
              {Number(detalle.sugerido_por_regla) === 1 && (
                <Alert severity="warning">
                  Sugerido por regla especial del MRP.
                </Alert>
              )}
              <Divider />
              {Number(detalle.sin_sku) === 1 && (
                <Alert severity="warning">
                  <AlertTitle>Producto sin SKU</AlertTitle>
                  Revisa y completa el SKU de la publicación en el módulo
                  Publicaciones.
                </Alert>
              )}
              {Number(detalle.sin_proveedor) === 1 && (
                <Alert severity="warning">
                  <AlertTitle>Componente sin proveedor válido</AlertTitle>
                  Revisa los componentes del billete y configura un proveedor
                  válido.
                </Alert>
              )}
              <Typography fontWeight={700}>Componentes del producto</Typography>
              {Array.isArray(detalle.componentes) &&
                detalle.componentes.length === 0 && (
                  <Alert severity="warning" sx={{ mt: 2 }}>
                    <AlertTitle>Producto sin componentes asociados</AlertTitle>
                    Este producto no cuenta con componentes asociados a su
                    billete.
                    <Typography variant="body2" sx={{ mt: 1 }}>
                      Para corregir esta situación, ingresa al módulo
                      Publicaciones, en la sección Billetes, y registra o
                      completa el billete del producto con sus componentes y
                      cantidades correspondientes.
                    </Typography>
                    <Typography variant="body2" sx={{ mt: 1 }}>
                      Una vez realizada la configuración, regresa al MRP y
                      recarga la información.
                    </Typography>
                  </Alert>
                )}
              {detalle.componentes?.map((c, i) => (
                <Paper
                  key={c.billete_id ?? i}
                  variant="outlined"
                  sx={{ p: 1.5 }}
                >
                  <Typography fontWeight={600}>
                    {c.sku || "Sin SKU"} · {c.descripcion}
                  </Typography>
                  <Typography variant="body2">
                    Cantidad: {c.cantidad ?? "N/D"} · Múltiplo:{" "}
                    {c.multiplo ?? "N/D"} · Factor:{" "}
                    {c.factor_conversion ?? "N/D"}
                  </Typography>
                  <Typography variant="body2">
                    Principal: {c.proveedor_principal || "Sin proveedor"}
                  </Typography>
                  <Typography variant="body2">
                    Secundario: {c.proveedor_secundario || "Sin proveedor"}
                  </Typography>
                </Paper>
              ))}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={modalActionsSx}>
          <Button
            variant="outlined"
            sx={modalSecondaryButtonSx}
            onClick={cerrarDetalle}
          >
            Cerrar
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
