import {
  Button,
  Tooltip,
  Chip,
  TextField,
  Box,
  MenuItem,
  Paper,
  Stack,
  Typography,
  IconButton,
  GlobalStyles,
} from "@mui/material";
import {
  DataGrid,
  GridActionsCellItem,
  GridToolbarColumnsButton,
  GridToolbarContainer,
  GridToolbarDensitySelector,
  GridToolbarExport,
  GridToolbarFilterButton,
} from "@mui/x-data-grid";
import axios from "axios";
import { useEffect, useMemo, useState } from "react";
import VisibilityIcon from "@mui/icons-material/Visibility";
import Swal from "sweetalert2";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import dayjs from "dayjs";
import BreadcrumbsNav from "./BreadcrumbsNav";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import RefreshIcon from "@mui/icons-material/Refresh";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import ListAltOutlinedIcon from "@mui/icons-material/ListAltOutlined";

// ---- Estilo Aphelios (aphelios-ui-style) ----
const GRID_HEIGHT = 520;
const PAGE_SIZE_OPTIONS = [100];
const PAGINACION_INICIAL = {
  pagination: { paginationModel: { pageSize: 100, page: 0 } },
};
const LOCALE_TEXT_GRID = {
  toolbarColumns: "Columnas",
  toolbarDensity: "Densidad",
  toolbarExport: "Exportar",
  toolbarFilters: "Filtros",
  filterPanelOperator: "Operador",
  toolbarFiltersTooltipHide: "Ocultar filtros",
  toolbarFiltersTooltipShow: "Mostrar filtros",
  footerTotalVisibleRows: (visibleCount, totalCount) =>
    `${visibleCount} de ${totalCount}`,
  footerPaginationRowsPerPage: "Filas por página",
};
const gridSx = {
  fontFamily: "Montserrat",
  borderRadius: 2,
  "& .MuiDataGrid-columnHeaders": {
    backgroundColor: "#f5f7fa",
    fontWeight: "bold",
    fontSize: 13,
  },
  "& .MuiDataGrid-columnHeader": { backgroundColor: "#f5f7fa" },
  "& .MuiDataGrid-columnHeaderTitle": { fontWeight: 700 },
  "& .MuiDataGrid-cell": { borderBottom: "1px solid #eee", fontSize: 13 },
  "& .MuiDataGrid-row:hover": { backgroundColor: "#f9fafb" },
};
const BTN_SX = { borderRadius: 2, textTransform: "none", fontWeight: 600 };

// Estatus de factura y de envío (mapa centralizado).
const ESTATUS_CHIP = {
  recibido: { label: "Recibido", color: "success" },
  pendiente: { label: "Pendiente", color: "warning" },
  parcial: { label: "Parcial", color: "warning" },
  asignado: { label: "Asignado", color: "info" },
  cancelado: { label: "Cancelado", color: "error" },
  abierto: { label: "Abierto", color: "success" },
  abierta: { label: "Abierta", color: "success" },
  cerrado: { label: "Cerrado", color: "secondary" },
  cerrada: { label: "Cerrada", color: "secondary" },
};

const EstatusChip = ({ value }) => {
  const key = String(value || "").trim().toLowerCase();
  const cfg = ESTATUS_CHIP[key] || { label: value || "—", color: "default" };
  return <Chip size="small" label={cfg.label} color={cfg.color} sx={{ fontWeight: 600 }} />;
};

const SectionCard = ({ icon: Icon, title, subtitle, count, actions, children }) => (
  <Paper elevation={2} sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 3 }}>
    <Stack
      direction="row"
      flexWrap="wrap"
      gap={1.5}
      alignItems="center"
      justifyContent="space-between"
      sx={{ mb: 1.5 }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography
          variant="subtitle1"
          sx={{ display: "flex", alignItems: "center", gap: 1, fontWeight: 700 }}
        >
          <Icon color="primary" /> {title}
          {count != null && (
            <Chip
              size="small"
              label={count}
              sx={{ fontWeight: 700, bgcolor: "#e3f2fd", color: "primary.main", height: 22 }}
            />
          )}
        </Typography>
        {subtitle && (
          <Typography variant="caption" sx={{ color: "text.secondary", display: "block", ml: 4 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {actions && (
        <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center">
          {actions}
        </Stack>
      )}
    </Stack>
    {children}
  </Paper>
);

const fechaYMD = (value) => {
  if (!value) return "";
  const d = dayjs(value);
  return d.isValid() ? d.format("YYYY-MM-DD") : value;
};

const Facturas = () => {
  const [data, setData] = useState([]);
  const [selectedFacturas, setSelectedFacturas] = useState([]);
  const [envios, setEnvios] = useState([]);
  const [selectedEnvio, setSelectedEnvio] = useState(null);
  const [openEnvioModal, setOpenEnvioModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [proveedorFiltro, setProveedorFiltro] = useState("");
  const navigate = useNavigate();
  const [columnVisibilityModel, setColumnVisibilityModel] = useState({
    id: true,
    descripcion: true,
    estatus: true,
    serie: false
  });

  const apiUrl =
    process.env.NODE_ENV === "production"
      ? process.env.REACT_APP_API_URL
      : process.env.REACT_APP_API_URL_LOCAL;

  const dataFiltrada = data.filter((factura) => {
    const texto = busqueda.toLowerCase().trim();

    const coincideTexto =
      !texto ||
      String(factura.folio || "")
        .toLowerCase()
        .includes(texto) ||
      String(factura.numero_factura || "")
        .toLowerCase()
        .includes(texto) ||
      String(factura.envio_id || "")
        .toLowerCase()
        .includes(texto) ||
      String(factura.envio_folio || "")
        .toLowerCase()
        .includes(texto);

    const coincideProveedor =
      !proveedorFiltro || factura.proveedor_nombre === proveedorFiltro;

    return coincideTexto && coincideProveedor;
  });

  const proveedores = useMemo(
    () => [...new Set(data.map((item) => item.proveedor_nombre).filter(Boolean))].sort(),
    [data],
  );

  const hayFiltros = Boolean(busqueda || proveedorFiltro);

  const CustomToolbar = () => (
    <GridToolbarContainer>
      <GridToolbarColumnsButton />
      <GridToolbarFilterButton />
      <GridToolbarDensitySelector />
      <GridToolbarExport
        csvOptions={{ fileName: "exported_data", utf8WithBom: true }}
      />
    </GridToolbarContainer>
  );

  useEffect(() => {
    fetchFacturas();
  }, [apiUrl]);

  const fetchFacturas = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${apiUrl}/facturas/`);
      if (
        response.data.data &&
        Array.isArray(response.data.data) &&
        response.data.data.length > 0
      ) {
        setData(response.data.data);
        //setFilteredEnvios(response.data.data);
      }
    } catch (error) {
      setData([]);
      const errorMessage =
        error.response?.data?.message || "Error al cargar los datos";
      Swal.fire({
        title: "Error",
        text: errorMessage,
        icon: "warning",
        timer: 5000,
        showCloseButton: true,
        allowEscapeKey: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchEnviosAbiertos = async () => {
    try {
      const response = await axios.get(`${apiUrl}/empaque/fetchEnviosAbiertos`);
      setEnvios(response.data.data || []);
    } catch (error) {
      const errorMessage =
        error.response?.data?.message || "Error al cargar los datos";
      Swal.fire({
        title: "Error",
        text: errorMessage,
        icon: "warning",
        timer: 5000,
        showCloseButton: true,
        allowEscapeKey: true,
      });
    }
  };

  const asignarFacturas = async () => {
    try {
      await axios.post(`${apiUrl}/facturas/asignarFacturasAEnvio`, {
        envio_id: selectedEnvio,
        factura_ids: selectedFacturas,
      });

      Swal.fire("Éxito", "Facturas asignadas correctamente", "success");
      handleCloseEnvioModal();
      setSelectedFacturas([]);
      fetchFacturas();
    } catch (error) {
      Swal.fire(
        "Error",
        error.response?.data?.message || "Error al asignar facturas",
        "error",
      );
    }
  };

  const handleCloseEnvioModal = () => {
    setOpenEnvioModal(false);
    setSelectedEnvio(null);
  };

  const handleDetallesFactura = (facturaId, proveedorNombre) => {
    navigate(`/detalleFacturas/factura/${facturaId}`, {
      state: { proveedorNombre }, // así lo mandas al otro componente
    });
  };

  const columns = [
    {
      field: "id",
      headerName: "Folio interno",
      type: "text",
      flex: 1,
      align: "center",
      headerAlign: "center",
    },
    {
      field: "fecha_arribo",
      headerName: "Fechas",
      type: "text",
      flex: 1.6,
      minWidth: 170,
      headerAlign: "center",
      // Orden, filtro y exportación por fecha de arribo.
      valueFormatter: (value, row) =>
        `Arribo: ${fechaYMD(value) || "—"} · Emisión: ${fechaYMD(row?.fecha) || "—"}`,
      renderCell: (params) => (
        <Box sx={{ lineHeight: 1.4, py: 0.5, fontSize: 12.5 }}>
          <div>
            <Box component="span" sx={{ color: "text.secondary", fontWeight: 600 }}>Arribo:</Box>{" "}
            {fechaYMD(params.row.fecha_arribo) || "—"}
          </div>
          <div>
            <Box component="span" sx={{ color: "text.secondary", fontWeight: 600 }}>Emisión:</Box>{" "}
            {fechaYMD(params.row.fecha) || "—"}
          </div>
        </Box>
      ),
    },
    {
      field: "proveedor_nombre",
      headerName: "Proveedor",
      type: "text",
      flex: 2,
      align: "center",
      headerAlign: "center",
    },
    {
      field: "serie",
      headerName: "Serie",
      type: "text",
      flex: 1,
      align: "center",
      headerAlign: "center",
    },
    {
      field: "folio",
      headerName: "Folio",
      type: "text",
      flex: 1,
      align: "center",
      headerAlign: "center",
    },
    {
      field: "total",
      headerName: "Total",
      flex: 1,
      align: "center",
      headerAlign: "center",
    },
    {
      field: "proforma",
      headerName: "Proforma",
      type: "text",
      flex: 1.5,
      align: "center",
      headerAlign: "center",
    },
    {
      field: "envio_id",
      headerName: "Envío",
      flex: 1,
      align: "center",
      headerAlign: "center",
      valueGetter: (value, row) => (value ? row.envio_folio || `#${value}` : ""),
      renderCell: (params) => {
        return params.row.envio_id ? (
          <Chip
            label={params.row.envio_folio || `#${params.row.envio_id}`}
            size="small"
            sx={{ fontWeight: 700, bgcolor: "#e3f2fd", color: "primary.main" }}
          />
        ) : (
          <Chip label="Sin envío" size="small" variant="outlined" sx={{ fontWeight: 600 }} />
        );
      },
    },
    {
      field: "estatus",
      headerName: "Estatus",
      flex: 1,
      align: "center",
      headerAlign: "center",
      renderCell: (params) => <EstatusChip value={params.value} />,
    },
    {
      field: "actions",
      headerName: "Acciones",
      type: "actions",
      getActions: (params) => [
        <Tooltip title="Detalles" key={`envios-${params.row.id}`}>
          <GridActionsCellItem
            icon={<VisibilityIcon />}
            sx={{ color: "primary.main" }}
            label="Detalles"
            onClick={() =>
              handleDetallesFactura(params.row.id, params.row.proveedor_nombre)
            }
          />
        </Tooltip>,
      ],
    },
  ];

  const columnsEnvios = [
    { field: "folio_interno", headerName: "Folio interno", flex: 1 },
    { field: "descripcion", headerName: "Descripción", flex: 2 },
    {
      field: "fecha_creacion",
      headerName: "Fecha de Creación",
      flex: 1.5,
      valueFormatter: (value) => fechaYMD(value),
    },
    {
      field: "fecha_programada",
      headerName: "Fecha Programada",
      flex: 1.5,
      valueFormatter: (value) => fechaYMD(value),
    },
    {
      field: "estatus",
      headerName: "Estatus",
      flex: 1,
      align: "center",
      headerAlign: "center",
      renderCell: (params) => <EstatusChip value={params.value} />,
    },
  ];

  return (
    <Box
      sx={{
        p: { xs: 1, sm: 2 },
        display: "flex",
        flexDirection: "column",
        gap: 2.5,
        fontFamily: "Montserrat",
      }}
    >
      <GlobalStyles
        styles={(theme) => ({
          ".MuiDataGrid-panel": { zIndex: theme.zIndex.modal + 100 },
        })}
      />

      <BreadcrumbsNav />

      {/* Encabezado */}
      <Paper
        elevation={2}
        sx={{
          p: 1.5,
          borderRadius: 3,
          display: "flex",
          flexWrap: "wrap",
          gap: 1.5,
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography
            variant="subtitle1"
            sx={{ display: "flex", alignItems: "center", gap: 1, fontWeight: 700 }}
          >
            <ReceiptLongOutlinedIcon color="primary" />
            Facturas y remisiones
          </Typography>
          <Typography variant="caption" sx={{ color: "text.secondary", display: "block", ml: 4 }}>
            Selecciona facturas recibidas sin envío para asignarlas a un envío abierto
          </Typography>
        </Box>

        <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center">
          <Tooltip title="Recargar la lista de facturas" arrow>
            <span>
              <Button
                variant="outlined"
                size="small"
                startIcon={<RefreshIcon />}
                disabled={loading}
                onClick={fetchFacturas}
                sx={BTN_SX}
              >
                Actualizar
              </Button>
            </span>
          </Tooltip>
        </Stack>
      </Paper>

      {/* Lista */}
      <SectionCard
        icon={ListAltOutlinedIcon}
        title="Lista de facturas"
        count={dataFiltrada.length}
        actions={
          <>
            <TextField
              label="Buscar factura o envío"
              size="small"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Folio, factura o envío..."
              sx={{ width: 260 }}
              InputProps={{
                startAdornment: (
                  <SearchIcon fontSize="small" sx={{ color: "text.secondary", mr: 1 }} />
                ),
              }}
            />
            <TextField
              select
              label="Proveedor"
              size="small"
              value={proveedorFiltro}
              onChange={(e) => setProveedorFiltro(e.target.value)}
              sx={{ width: 280 }}
            >
              <MenuItem value="">Todos</MenuItem>
              {proveedores.map((proveedor) => (
                <MenuItem key={proveedor} value={proveedor}>
                  {proveedor}
                </MenuItem>
              ))}
            </TextField>
            {hayFiltros && (
              <Button
                size="small"
                startIcon={<RestartAltIcon />}
                onClick={() => {
                  setBusqueda("");
                  setProveedorFiltro("");
                }}
                sx={BTN_SX}
              >
                Limpiar
              </Button>
            )}
            <Tooltip
              title={
                selectedFacturas.length === 0
                  ? "Selecciona facturas recibidas sin envío"
                  : "Asignar las facturas seleccionadas a un envío abierto"
              }
              arrow
            >
              <span>
                <Button
                  variant="contained"
                  size="small"
                  startIcon={<LocalShippingOutlinedIcon />}
                  disabled={selectedFacturas.length === 0}
                  onClick={() => {
                    setOpenEnvioModal(true);
                    fetchEnviosAbiertos();
                  }}
                  sx={BTN_SX}
                >
                  Asignar a envío ({selectedFacturas.length})
                </Button>
              </span>
            </Tooltip>
          </>
        }
      >
        <Box sx={{ height: GRID_HEIGHT, width: "100%" }}>
          <DataGrid
            sx={gridSx}
            rows={dataFiltrada}
            columns={columns}
            loading={loading}
            showCellVerticalBorder
            showColumnVerticalBorder
            getRowId={(row) => row.id}
            checkboxSelection
            disableRowSelectionOnClick
            hideFooterSelectedRowCount
            pageSizeOptions={PAGE_SIZE_OPTIONS}
            initialState={PAGINACION_INICIAL}
            slotProps={{
              loadingOverlay: { variant: "skeleton", noRowsVariant: "skeleton" },
            }}
            localeText={{
              ...LOCALE_TEXT_GRID,
              noRowsLabel: hayFiltros
                ? "No hay facturas con esos filtros"
                : "No hay facturas cargadas",
            }}
            isRowSelectable={(params) =>
              params.row.estatus === "recibido" && params.row.envio_id == null
            }
            onRowSelectionModelChange={(newSelection) => {
              setSelectedFacturas(newSelection);
            }}
            rowSelectionModel={selectedFacturas}
            columnVisibilityModel={columnVisibilityModel}
            onColumnVisibilityModelChange={(newModel) =>
              setColumnVisibilityModel(newModel)
            }
            experimentalFeatures={{ newEditingApi: true }}
            density="compact"
            getRowHeight={() => "auto"}
            slots={{ toolbar: CustomToolbar }}
          />
        </Box>
      </SectionCard>

      <Dialog
        open={openEnvioModal}
        onClose={handleCloseEnvioModal}
        fullWidth
        maxWidth="lg"
        PaperProps={{ sx: { width: "95%", maxWidth: 1200, borderRadius: 3 } }}
      >
        <DialogTitle
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
            py: 1.5,
            bgcolor: "#f5f7fa",
            borderBottom: "1px solid #e0e0e0",
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography
              variant="subtitle1"
              component="span"
              sx={{ display: "flex", alignItems: "center", gap: 1, fontWeight: 700 }}
            >
              <LocalShippingOutlinedIcon color="primary" /> Asignar a envío
              <Chip
                size="small"
                label={`${selectedFacturas.length} factura(s)`}
                sx={{ fontWeight: 700, bgcolor: "#e3f2fd", color: "primary.main", height: 22 }}
              />
            </Typography>
            <Typography
              variant="caption"
              component="span"
              sx={{ color: "text.secondary", display: "block", ml: 4 }}
            >
              Elige el envío abierto al que se asignarán las facturas seleccionadas
            </Typography>
          </Box>
          <IconButton onClick={handleCloseEnvioModal} aria-label="cerrar" size="small">
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ p: 2, pt: "16px !important" }}>
          <Box sx={{ height: 480, width: "100%" }}>
            <DataGrid
              sx={gridSx}
              rows={envios}
              columns={columnsEnvios}
              getRowId={(row) => row.id}
              density="compact"
              showCellVerticalBorder
              showColumnVerticalBorder
              checkboxSelection
              disableRowSelectionOnClick
              hideFooterSelectedRowCount
              localeText={{ ...LOCALE_TEXT_GRID, noRowsLabel: "No hay envíos abiertos" }}
              onRowSelectionModelChange={(selection) => {
                setSelectedEnvio(selection[0] || null);
              }}
              rowSelectionModel={selectedEnvio ? [selectedEnvio] : []}
            />
          </Box>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2, borderTop: "1px solid #e0e0e0" }}>
          <Button onClick={handleCloseEnvioModal} variant="outlined" sx={BTN_SX}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            startIcon={<LocalShippingOutlinedIcon />}
            disabled={!selectedEnvio}
            onClick={asignarFacturas}
            sx={BTN_SX}
          >
            Confirmar asignación
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Facturas;
