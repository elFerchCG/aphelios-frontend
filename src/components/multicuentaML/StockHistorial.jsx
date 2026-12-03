// [STOCK-VISUAL] Historial de stock con filtros y paginación en el servidor (sin tope de 1000).
// Se usa en la pestaña "Historial" y dentro del detalle de un producto (productoId fijo).
import React, { useCallback, useEffect, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Link,
  ListItemText,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { DataGrid } from "@mui/x-data-grid";
import Swal from "sweetalert2";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import SearchIcon from "@mui/icons-material/Search";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import RefreshIcon from "@mui/icons-material/Refresh";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import ArrowRightAltIcon from "@mui/icons-material/ArrowRightAlt";

import { mcDescargar, mcGet, mensajeError } from "./multicuentaApi";
import { GRID_HEIGHT, LOCALE_TEXT_GRID, gridSx, botonSx, SectionCard, EstadoChip, CuentaChip } from "./uiMulticuenta";
import { RESULTADOS_STOCK, MOTIVOS, fecha, num, linkMl, Desglose } from "./stockComun";

const FILTRO_INICIAL = {
  q: "",
  cuentaMlId: "",
  resultado: [],
  motivo: "",
  tipo: "",
  modo: "",
  desde: "",
  hasta: "",
  ocultarSinCambio: true,
  soloCambios: false,
};

const paramsDe = (f, productoId) => ({
  q: f.q.trim() || undefined,
  productoId: productoId || undefined,
  cuentaMlId: f.cuentaMlId || undefined,
  resultado: f.resultado.length ? f.resultado.join(",") : undefined,
  motivo: f.motivo || undefined,
  tipo: f.tipo || undefined,
  modo: f.modo || undefined,
  desde: f.desde || undefined,
  hasta: f.hasta || undefined,
  ocultarSinCambio: f.ocultarSinCambio ? "1" : "0",
  soloCambios: f.soloCambios ? "1" : undefined,
});

const StockHistorial = ({ cuentas = [], productoId = null, busquedaInicial = "", onAbrirProducto, alturaGrid = GRID_HEIGHT, recarga = 0 }) => {
  const [filtro, setFiltro] = useState({ ...FILTRO_INICIAL, q: busquedaInicial, ocultarSinCambio: !productoId });
  const [aplicado, setAplicado] = useState(filtro);
  const [paginacion, setPaginacion] = useState({ page: 0, pageSize: 100 });
  const [filas, setFilas] = useState([]);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(false);
  const [exportando, setExportando] = useState(false);

  // Búsqueda que llega desde otra pestaña (p. ej. "Ver historial" de un producto)
  useEffect(() => {
    if (!busquedaInicial) return;
    const f = { ...FILTRO_INICIAL, q: busquedaInicial };
    setFiltro(f);
    setAplicado(f);
    setPaginacion((p) => ({ ...p, page: 0 }));
  }, [busquedaInicial]);

  const principalId = cuentas.find((c) => c.tipo === "principal")?.id;

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const r = await mcGet("/stock/log", { ...paramsDe(aplicado, productoId), page: paginacion.page + 1, pageSize: paginacion.pageSize });
      setFilas(r.filas || []);
      setTotal(Number(r.total) || 0);
    } catch (e) {
      Swal.fire("Error", await mensajeError(e, "No se pudo cargar el historial."), "error");
    } finally {
      setCargando(false);
    }
  }, [aplicado, paginacion, productoId]);

  useEffect(() => {
    cargar();
  }, [cargar, recarga]);

  const buscar = () => {
    setPaginacion((p) => ({ ...p, page: 0 }));
    setAplicado({ ...filtro });
  };
  const limpiar = () => {
    const f = { ...FILTRO_INICIAL, ocultarSinCambio: !productoId };
    setFiltro(f);
    setPaginacion((p) => ({ ...p, page: 0 }));
    setAplicado(f);
  };

  const exportar = async () => {
    setExportando(true);
    try {
      await mcDescargar("/stock/log/exportar", paramsDe(aplicado, productoId), `historial_stock${productoId ? `_${productoId}` : ""}.xlsx`);
    } catch (e) {
      Swal.fire("Error", await mensajeError(e, "No se pudo exportar."), "error");
    } finally {
      setExportando(false);
    }
  };

  const cambiar = (campo) => (e) => setFiltro((f) => ({ ...f, [campo]: e.target.value }));
  const alEnter = (e) => e.key === "Enter" && buscar();

  const columnas = [
    { field: "created_at", headerName: "Fecha", width: 150, valueFormatter: (v) => fecha(v) },
    {
      field: "cuenta",
      headerName: "Cuenta",
      width: 150,
      renderCell: (p) => <CuentaChip nombre={p.value} principal={String(p.row.cuenta_ml_id) === String(principalId)} />,
    },
    {
      field: "item_id",
      headerName: "MLM",
      width: 135,
      renderCell: (p) =>
        p.value ? (
          <Link href={linkMl(p.value)} target="_blank" rel="noopener noreferrer" sx={{ fontWeight: 600 }}>
            {p.value}
          </Link>
        ) : (
          "—"
        ),
    },
    { field: "user_product_id", headerName: "MLMU", width: 145 },
    {
      field: "titulo",
      headerName: "Producto",
      minWidth: 230,
      flex: 1,
      renderCell: (p) => (
        <Box sx={{ py: 0.5, minWidth: 0 }}>
          {onAbrirProducto && !productoId ? (
            <Link component="button" underline="hover" onClick={() => onAbrirProducto(p.row.producto_id)} sx={{ fontWeight: 600, textAlign: "left", fontSize: 13 }}>
              {p.value || `Producto ${p.row.producto_id}`}
            </Link>
          ) : (
            <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: "normal" }}>{p.value || `Producto ${p.row.producto_id}`}</Typography>
          )}
          <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
            {p.row.sku || "sin SKU"} · base {p.row.producto_id}
          </Typography>
        </Box>
      ),
    },
    {
      field: "disponible",
      headerName: "Cálculo del disponible",
      width: 205,
      sortable: false,
      renderCell: (p) => (
        <Box sx={{ py: 0.5 }}>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>Disponible {num(p.value)}</Typography>
          <Desglose fila={p.row} compacto />
        </Box>
      ),
    },
    {
      field: "stock_ml_antes",
      headerName: "En ML",
      width: 125,
      sortable: false,
      renderCell: (p) => {
        const despues = p.row.stock_escrito;
        const cambio = despues != null && despues !== p.value;
        return (
          <Stack direction="row" alignItems="center" gap={0.5} sx={{ height: "100%" }}>
            <Typography variant="body2">{num(p.value)}</Typography>
            {cambio && (
              <>
                <ArrowRightAltIcon fontSize="small" color={despues > p.value ? "success" : "error"} />
                <Typography variant="body2" sx={{ fontWeight: 700, color: despues > p.value ? "success.main" : "error.main" }}>
                  {num(despues)}
                </Typography>
              </>
            )}
          </Stack>
        );
      },
    },
    { field: "resultado", headerName: "Resultado", width: 120, renderCell: (p) => <EstadoChip valor={p.value} mapa={RESULTADOS_STOCK} /> },
    { field: "modo", headerName: "Modo", width: 95, valueFormatter: (v) => (v === "real" ? "Real" : v === "simulacion" ? "Simulación" : v || "") },
    { field: "motivo", headerName: "Motivo", width: 160 },
    {
      field: "error",
      headerName: "Detalle",
      minWidth: 200,
      flex: 0.8,
      renderCell: (p) => (
        <Typography variant="caption" sx={{ whiteSpace: "normal", py: 0.5 }} title={p.value || ""}>
          {p.value}
        </Typography>
      ),
    },
  ];

  return (
    <SectionCard
      icon={HistoryOutlinedIcon}
      title={productoId ? "Historial de este producto" : "Historial de stock"}
      subtitle={
        productoId
          ? "Todas las lecturas y escrituras de este MLMU en cada cuenta."
          : "Cada lectura y escritura hacia Mercado Libre. Busca por MLM, MLMU, SKU, inventory_id o título: un MLM trae su producto completo en todas las cuentas."
      }
      count={total.toLocaleString("es-MX")}
      actions={
        <>
          <Tooltip arrow title="Descarga a Excel todo lo que coincide con los filtros (todas las páginas)">
            <span>
              <Button size="small" variant="outlined" startIcon={<FileDownloadOutlinedIcon />} onClick={exportar} disabled={exportando || !total} sx={botonSx}>
                {exportando ? "Exportando…" : "Exportar Excel"}
              </Button>
            </span>
          </Tooltip>
          <Button size="small" color="inherit" startIcon={<RefreshIcon />} onClick={cargar} disabled={cargando} sx={botonSx}>
            Actualizar
          </Button>
        </>
      }
    >
      <Stack direction="row" flexWrap="wrap" gap={1.25} alignItems="center" sx={{ mb: 1.5 }}>
        {!productoId && (
          <TextField
            size="small"
            label="Buscar"
            placeholder="MLM, MLMU, SKU, inventory_id o título"
            value={filtro.q}
            onChange={cambiar("q")}
            onKeyDown={alEnter}
            sx={{ width: 280 }}
          />
        )}
        <TextField select size="small" label="Cuenta" value={filtro.cuentaMlId} onChange={cambiar("cuentaMlId")} sx={{ width: 170 }}>
          <MenuItem value="">Todas</MenuItem>
          {cuentas.map((c) => (
            <MenuItem key={c.id} value={String(c.id)}>
              {c.nombre}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label="Resultado"
          value={filtro.resultado}
          onChange={(e) => setFiltro((f) => ({ ...f, resultado: typeof e.target.value === "string" ? e.target.value.split(",") : e.target.value }))}
          SelectProps={{
            multiple: true,
            renderValue: (sel) => (sel.length ? sel.map((x) => RESULTADOS_STOCK[x]?.label || x).join(", ") : "Todos"),
            displayEmpty: true,
          }}
          InputLabelProps={{ shrink: true }}
          sx={{ width: 190 }}
        >
          {Object.entries(RESULTADOS_STOCK).map(([k, v]) => (
            <MenuItem key={k} value={k} dense>
              <Checkbox size="small" checked={filtro.resultado.includes(k)} />
              <ListItemText primary={v.label} />
            </MenuItem>
          ))}
        </TextField>
        <TextField select size="small" label="Motivo" value={filtro.motivo} onChange={cambiar("motivo")} sx={{ width: 175 }}>
          <MenuItem value="">Todos</MenuItem>
          {Object.entries(MOTIVOS).map(([k, v]) => (
            <MenuItem key={k} value={k}>
              {v}
            </MenuItem>
          ))}
        </TextField>
        {!productoId && (
          <TextField select size="small" label="Producto" value={filtro.tipo} onChange={cambiar("tipo")} sx={{ width: 175 }}>
            <MenuItem value="">Todos</MenuItem>
            <MenuItem value="vinculado">Principal + Refa</MenuItem>
            <MenuItem value="sin_vinculo">Solo principal</MenuItem>
          </TextField>
        )}
        <TextField select size="small" label="Modo" value={filtro.modo} onChange={cambiar("modo")} sx={{ width: 130 }}>
          <MenuItem value="">Todos</MenuItem>
          <MenuItem value="real">Real</MenuItem>
          <MenuItem value="simulacion">Simulación</MenuItem>
        </TextField>
        <TextField size="small" type="date" label="Desde" value={filtro.desde} onChange={cambiar("desde")} InputLabelProps={{ shrink: true }} sx={{ width: 155 }} />
        <TextField size="small" type="date" label="Hasta" value={filtro.hasta} onChange={cambiar("hasta")} InputLabelProps={{ shrink: true }} sx={{ width: 155 }} />
        <Tooltip arrow title="Los 'sin cambio' son lecturas donde ML ya tenía el stock correcto (se guardan 7 días)">
          <FormControlLabel
            control={<Switch size="small" checked={filtro.ocultarSinCambio} onChange={(e) => setFiltro((f) => ({ ...f, ocultarSinCambio: e.target.checked }))} />}
            label={<Typography variant="body2">Ocultar sin cambio</Typography>}
          />
        </Tooltip>
        <FormControlLabel
          control={<Switch size="small" checked={filtro.soloCambios} onChange={(e) => setFiltro((f) => ({ ...f, soloCambios: e.target.checked }))} />}
          label={<Typography variant="body2">Solo cambios de stock</Typography>}
        />
        <Button size="small" variant="contained" startIcon={<SearchIcon />} onClick={buscar} sx={botonSx}>
          Buscar
        </Button>
        <Button size="small" color="inherit" startIcon={<RestartAltIcon />} onClick={limpiar} sx={botonSx}>
          Limpiar
        </Button>
      </Stack>

      <Box sx={{ height: alturaGrid, width: "100%" }}>
        <DataGrid
          sx={{ ...gridSx, "& .fila-diferencia": { bgcolor: "#fff8e1" }, "& .fila-error": { bgcolor: "#fdecea" } }}
          rows={filas}
          columns={columnas}
          loading={cargando}
          getRowId={(r) => r.id}
          getRowHeight={() => "auto"}
          getRowClassName={(p) =>
            p.row.resultado === "error" ? "fila-error" : p.row.resultado === "simulado" && p.row.stock_ml_antes !== p.row.stock_escrito ? "fila-diferencia" : ""
          }
          density="compact"
          showCellVerticalBorder
          showColumnVerticalBorder
          disableRowSelectionOnClick
          hideFooterSelectedRowCount
          paginationMode="server"
          rowCount={total}
          paginationModel={paginacion}
          onPaginationModelChange={setPaginacion}
          pageSizeOptions={[100]}
          columnVisibilityModel={productoId ? { titulo: false, user_product_id: false } : undefined}
          slotProps={{ loadingOverlay: { variant: "skeleton", noRowsVariant: "skeleton" } }}
          localeText={{ ...LOCALE_TEXT_GRID, noRowsLabel: "Sin movimientos con esos filtros. Prueba quitar «Ocultar sin cambio» o ampliar las fechas." }}
        />
      </Box>
    </SectionCard>
  );
};

export default StockHistorial;
