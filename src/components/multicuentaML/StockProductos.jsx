// [STOCK-VISUAL] Pestaña "Productos": una fila por MLMU con todo lo que hace el sincronizador:
// cómo se sincroniza (principal + Refa, solo principal, Full, excluido), su disponible en vivo
// y el último stock visto en cada cuenta. Clic en una fila = detalle con su historial.
import React, { useCallback, useEffect, useState } from "react";
import { Avatar, Box, Button, Chip, IconButton, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { DataGrid } from "@mui/x-data-grid";
import Swal from "sweetalert2";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import SearchIcon from "@mui/icons-material/Search";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import RefreshIcon from "@mui/icons-material/Refresh";
import VisibilityIcon from "@mui/icons-material/Visibility";

import { mcGet, mensajeError } from "./multicuentaApi";
import { GRID_HEIGHT, LOCALE_TEXT_GRID, gridSx, botonSx, SectionCard } from "./uiMulticuenta";
import { TIPOS_PRODUCTO, ESTADOS_PRODUCTO, ChipMapa, StockVisto, num, Desglose } from "./stockComun";

/** Fila de chips que funcionan como filtro (con su conteo). */
const ChipsFiltro = ({ titulo, mapa, conteo = {}, valor, onCambiar }) => (
  <Stack direction="row" gap={0.75} alignItems="center" flexWrap="wrap">
    <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 700, mr: 0.5 }}>
      {titulo}
    </Typography>
    {Object.entries(mapa).map(([k, e]) => {
      const activo = valor === k;
      const n = Number(conteo[k] || 0);
      return (
        <Tooltip key={k} arrow title={e.ayuda || ""}>
          <Chip
            size="small"
            label={`${e.label} · ${n.toLocaleString("es-MX")}`}
            color={activo ? e.color : "default"}
            variant={activo ? "filled" : "outlined"}
            onClick={() => onCambiar(activo ? "" : k)}
            sx={{ fontWeight: 600, opacity: n || activo ? 1 : 0.5 }}
          />
        </Tooltip>
      );
    })}
  </Stack>
);

const StockProductos = ({ cuentas = [], onAbrir, recarga = 0 }) => {
  const [q, setQ] = useState("");
  const [aplicado, setAplicado] = useState({ q: "", tipo: "", estado: "" });
  const [paginacion, setPaginacion] = useState({ page: 0, pageSize: 100 });
  const [datos, setDatos] = useState({ filas: [], total: 0, conteo: { tipo: {}, estado: {} } });
  const [cargando, setCargando] = useState(false);

  const principal = cuentas.find((c) => c.tipo === "principal");

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const r = await mcGet("/stock/productos", {
        q: aplicado.q || undefined,
        tipo: aplicado.tipo || undefined,
        estado: aplicado.estado || undefined,
        page: paginacion.page + 1,
        pageSize: paginacion.pageSize,
      });
      setDatos({ filas: r.filas || [], total: Number(r.total) || 0, conteo: r.conteo || { tipo: {}, estado: {} } });
    } catch (e) {
      Swal.fire("Error", await mensajeError(e, "No se pudieron cargar los productos."), "error");
    } finally {
      setCargando(false);
    }
  }, [aplicado, paginacion]);

  useEffect(() => {
    cargar();
  }, [cargar, recarga]);

  const aplicar = (cambios) => {
    setPaginacion((p) => ({ ...p, page: 0 }));
    setAplicado((a) => ({ ...a, ...cambios }));
  };

  const ultimoDe = (row, cuentaId) => (row.ultimos || []).find((u) => String(u.cuenta_ml_id) === String(cuentaId));
  const subcuentasActivas = cuentas.filter((c) => c.tipo !== "principal");

  const columnas = [
    {
      field: "thumbnail",
      headerName: "",
      width: 62,
      sortable: false,
      renderCell: (p) => (
        <Avatar variant="rounded" src={p.value || undefined} sx={{ width: 44, height: 44, my: 0.5, bgcolor: "#fff", border: "1px solid #e0e0e0" }}>
          <Inventory2OutlinedIcon color="disabled" />
        </Avatar>
      ),
    },
    {
      field: "titulo",
      headerName: "Producto",
      minWidth: 260,
      flex: 1.3,
      sortable: false,
      renderCell: (p) => (
        <Box sx={{ py: 0.5, minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: "normal" }}>{p.value || `Producto ${p.row.base}`}</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
            {p.row.mlmu || "sin MLMU"} · {p.row.sku || "sin SKU"}
            {p.row.inventory_id ? ` · ${p.row.inventory_id}` : ""} · {p.row.opciones} opción(es)
          </Typography>
        </Box>
      ),
    },
    { field: "tipo", headerName: "Sincronización", width: 150, sortable: false, renderCell: (p) => <ChipMapa valor={p.value} mapa={TIPOS_PRODUCTO} /> },
    {
      field: "disponible",
      headerName: "Disponible ahora",
      width: 200,
      sortable: false,
      renderCell: (p) => (
        <Box sx={{ py: 0.5 }}>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>{num(p.value)}</Typography>
          <Desglose fila={p.row} />
        </Box>
      ),
    },
    {
      field: "ml_principal",
      headerName: principal ? `En ${principal.nombre}` : "En principal",
      width: 165,
      sortable: false,
      renderCell: (p) => <StockVisto dato={ultimoDe(p.row, principal?.id)} />,
    },
    ...subcuentasActivas.map((c) => ({
      field: `ml_${c.id}`,
      headerName: `En ${c.nombre}`,
      width: 175,
      sortable: false,
      renderCell: (p) => {
        const pubs = (p.row.subcuentas || []).filter((s) => String(s.cuenta_ml_id) === String(c.id));
        if (!pubs.length) return <Typography variant="caption" color="text.secondary">Sin publicación</Typography>;
        return (
          <Box sx={{ py: 0.5 }}>
            <StockVisto dato={ultimoDe(p.row, c.id)} />
            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
              {pubs.map((s) => s.item_id).join(", ")}
            </Typography>
          </Box>
        );
      },
    })),
    {
      field: "estado",
      headerName: "Estado",
      width: 120,
      sortable: false,
      renderCell: (p) => {
        const visto = (p.row.ultimos || []).map((u) => u.stock_escrito ?? u.stock_ml_antes).filter((x) => x != null);
        const difiere = p.row.disponible != null && visto.some((v) => Number(v) !== Number(p.row.disponible));
        return (
          <Stack gap={0.5} sx={{ py: 0.5 }}>
            <ChipMapa valor={p.value} mapa={ESTADOS_PRODUCTO} />
            {difiere && ["vinculado", "principal"].includes(p.row.tipo) && (
              <Tooltip arrow title="El último stock visto en ML no coincide con el disponible de ahora: se corrige en el siguiente ciclo o con «Sincronizar ahora».">
                <Chip size="small" label="Por ajustar" sx={{ fontWeight: 600, bgcolor: "#fff8e1", color: "#b26a00", border: "1px solid #ffcc80" }} />
              </Tooltip>
            )}
          </Stack>
        );
      },
    },
    {
      field: "acciones",
      headerName: "",
      width: 56,
      sortable: false,
      renderCell: (p) => (
        <Tooltip arrow title="Ver cálculo, publicaciones e historial">
          <IconButton size="small" color="primary" onClick={() => onAbrir(p.row.base)}>
            <VisibilityIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  return (
    <SectionCard
      icon={Inventory2OutlinedIcon}
      title="Productos"
      subtitle="Un renglón por MLMU (producto). El disponible se calcula en vivo; «En …» es el último stock que el sincronizador vio o escribió en cada cuenta."
      count={datos.total.toLocaleString("es-MX")}
      actions={
        <>
          <TextField
            size="small"
            label="Buscar"
            placeholder="MLM, MLMU, SKU, inventory_id o título"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && aplicar({ q: q.trim() })}
            sx={{ width: 290 }}
          />
          <Button size="small" variant="contained" startIcon={<SearchIcon />} onClick={() => aplicar({ q: q.trim() })} sx={botonSx}>
            Buscar
          </Button>
          <Button
            size="small"
            color="inherit"
            startIcon={<RestartAltIcon />}
            onClick={() => {
              setQ("");
              aplicar({ q: "", tipo: "", estado: "" });
            }}
            sx={botonSx}
          >
            Limpiar
          </Button>
          <Button size="small" color="inherit" startIcon={<RefreshIcon />} onClick={cargar} disabled={cargando} sx={botonSx}>
            Actualizar
          </Button>
        </>
      }
    >
      <Stack gap={1} sx={{ mb: 1.5 }}>
        <ChipsFiltro titulo="Sincronización:" mapa={TIPOS_PRODUCTO} conteo={datos.conteo.tipo} valor={aplicado.tipo} onCambiar={(v) => aplicar({ tipo: v })} />
        <ChipsFiltro titulo="Estado:" mapa={ESTADOS_PRODUCTO} conteo={datos.conteo.estado} valor={aplicado.estado} onCambiar={(v) => aplicar({ estado: v })} />
      </Stack>
      <Box sx={{ height: GRID_HEIGHT + 80, width: "100%" }}>
        <DataGrid
          sx={{ ...gridSx, "& .MuiDataGrid-row": { cursor: "pointer" } }}
          rows={datos.filas}
          columns={columnas}
          loading={cargando}
          getRowId={(r) => r.base}
          getRowHeight={() => "auto"}
          onRowClick={(p) => onAbrir(p.row.base)}
          density="compact"
          showCellVerticalBorder
          showColumnVerticalBorder
          disableRowSelectionOnClick
          hideFooterSelectedRowCount
          paginationMode="server"
          rowCount={datos.total}
          paginationModel={paginacion}
          onPaginationModelChange={setPaginacion}
          pageSizeOptions={[100]}
          slotProps={{ loadingOverlay: { variant: "skeleton", noRowsVariant: "skeleton" } }}
          localeText={{ ...LOCALE_TEXT_GRID, noRowsLabel: "Ningún producto coincide. Prueba con el MLM, el MLMU o el SKU completo." }}
        />
      </Box>
    </SectionCard>
  );
};

export default StockProductos;
