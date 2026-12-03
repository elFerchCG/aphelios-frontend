import { useCallback, useEffect, useMemo, useState } from "react";

import {
  Box,
  Button,
  GlobalStyles,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";

import { DataGrid, GridActionsCellItem, GridToolbar } from "@mui/x-data-grid";

import axios from "axios";

import EditNoteIcon from "@mui/icons-material/EditNote";
import HourglassTopIcon from "@mui/icons-material/HourglassTop";
import PersonAddAltOutlinedIcon from "@mui/icons-material/PersonAddAltOutlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import ListAltOutlinedIcon from "@mui/icons-material/ListAltOutlined";
import RefreshIcon from "@mui/icons-material/Refresh";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import SearchIcon from "@mui/icons-material/Search";

import {
  swalInfo,
  swalSuccess,
  swalWarning,
} from "../../../helpers/sweetAlert";

import { handleApiError } from "../../../helpers/apiErrorHandler";

import ProveedorModal from "./components/ProveedorModal";
import InventariosMRPModal from "./components/InventariosMRPModal";
import {
  ActivoChip,
  BTN_SX,
  GRID_HEIGHT,
  LOCALE_TEXT_GRID,
  PAGE_SIZE_OPTIONS,
  PAGINACION_INICIAL,
  SectionCard,
  gridSx,
} from "./components/proveedoresUI";

const ProveedoresTable = () => {
  const apiUrl =
    process.env.NODE_ENV === "production"
      ? process.env.REACT_APP_API_URL
      : process.env.REACT_APP_API_URL_LOCAL;

  // ==============================
  // ESTADOS
  // ==============================

  const [rows, setRows] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingInventarios, setSavingInventarios] =
    useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] =
    useState("todos");

  const [openProveedorModal, setOpenProveedorModal] =
    useState(false);

  const [modalMode, setModalMode] =
    useState("create");

  const [selectedProveedor, setSelectedProveedor] =
    useState(null);

  const [openInventariosModal, setOpenInventariosModal] =
    useState(false);

  // ==============================
  // CARGAR PROVEEDORES
  // ==============================

  const fetchProveedores = useCallback(async () => {
    setLoading(true);

    try {
      const response = await axios.get(
        `${apiUrl}/proveedores`,
      );

      if (
        response.data &&
        Array.isArray(response.data)
      ) {
        // Ids repetidos o vacíos mezclan filas y opciones: avisar.
        const conteo = new Map();
        response.data.forEach((p) => {
          const k = String(p.id_proveedor ?? "");
          conteo.set(k, (conteo.get(k) || 0) + 1);
        });
        const idsMal = [...conteo.entries()].filter(
          ([k, n]) => n > 1 || k === "" || k === "0",
        );
        if (idsMal.length > 0) {
          swalWarning(
            "Proveedores con id repetido o vacío",
            `Revisa estos ids en la tabla proveedores: ${idsMal
              .map(([k, n]) => `${k || "(vacío)"} ×${n}`)
              .join(", ")}. Mientras no se corrijan, editar uno puede afectar a otro.`,
          );
        }

        setRows(
          response.data.map((p, i) => ({
            ...p,
            __rowKey: `${p.id_proveedor ?? "sin-id"}-${i}`,
          })),
        );

        if (response.data.length === 0) {
          swalInfo(
            "Proveedores no encontrados",
            "No se encontraron proveedores registrados",
          );
        }
      } else {
        setRows([]);
      }
    } catch (error) {
      handleApiError(error, {
        defaultMessage:
          "No se pudieron cargar los proveedores.",
      });
    } finally {
      setLoading(false);
    }
  }, [apiUrl]);

  useEffect(() => {
    fetchProveedores();
  }, [fetchProveedores]);

  // ==============================
  // MODAL PROVEEDOR
  // ==============================

  const handleOpenCreateModal = () => {
    setModalMode("create");
    setSelectedProveedor(null);
    setOpenProveedorModal(true);
  };

  const handleOpenEditModal = (proveedor) => {
    setModalMode("edit");
    setSelectedProveedor(proveedor);
    setOpenProveedorModal(true);
  };

  const handleCloseProveedorModal = () => {
    if (saving) return;

    setOpenProveedorModal(false);
    setSelectedProveedor(null);
  };

  // ==============================
  // CREAR PROVEEDOR
  // ==============================

  const createProveedor = async (formData) => {
    try {
      setSaving(true);

      const response = await axios.post(
        `${apiUrl}/proveedores/`,
        {
          razon_social: formData.razon_social,
          rfc: formData.rfc,
          correo: formData.correo,
          surtido: formData.surtido,
          backorder: formData.backorder,
          sku_proveedor: formData.sku_proveedor,
        },
      );

      if (response.data?.ok) {
        await fetchProveedores();

        setOpenProveedorModal(false);
        setSelectedProveedor(null);

        swalSuccess(
          "Proveedor creado",
          "El nuevo proveedor se creó correctamente",
        );
      }
    } catch (error) {
      handleApiError(error, {
        defaultMessage:
          "No se pudo crear el proveedor.",
        warningTitle:
          "No se pudo crear el proveedor",
      });
    } finally {
      setSaving(false);
    }
  };

  // ==============================
  // ACTUALIZAR PROVEEDOR
  // ==============================

  const updateProveedor = async (formData) => {
    try {
      setSaving(true);

      await axios.put(
        `${apiUrl}/proveedores/${formData.id_proveedor}`,
        formData,
      );

      await fetchProveedores();

      setOpenProveedorModal(false);
      setSelectedProveedor(null);

      swalSuccess(
        "Proveedor actualizado",
        "Los cambios se guardaron correctamente",
      );
    } catch (error) {
      handleApiError(error, {
        defaultMessage:
          "No se pudo actualizar el proveedor.",
        warningTitle:
          "No se pudo actualizar el proveedor",
      });
    } finally {
      setSaving(false);
    }
  };

  // ==============================
  // GUARDAR SEGÚN MODO
  // ==============================

  const handleSaveProveedor = async (formData) => {
    if (modalMode === "edit") {
      await updateProveedor(formData);
      return;
    }

    await createProveedor(formData);
  };

  // ==============================
  // INVENTARIOS MRP
  // ==============================

  const handleOpenInventariosModal = (proveedor) => {
    setSelectedProveedor(proveedor);
    setOpenInventariosModal(true);
  };

  const handleCloseInventariosModal = () => {
    if (savingInventarios) return;

    setOpenInventariosModal(false);
    setSelectedProveedor(null);
  };

  const handleSaveInventariosMRP = async (payload) => {
    if (!selectedProveedor) return;

    try {
      setSavingInventarios(true);

      await axios.put(
        `${apiUrl}/proveedores/inventariosMRP/${selectedProveedor.id_proveedor}`,
        payload,
      );

      await fetchProveedores();

      setOpenInventariosModal(false);
      setSelectedProveedor(null);

      swalSuccess(
        "Inventarios actualizados",
        "Todas las publicaciones del proveedor se actualizaron correctamente",
      );
    } catch (error) {
      handleApiError(error, {
        defaultMessage:
          "No se pudieron actualizar los inventarios MRP.",
        warningTitle:
          "No se pudieron actualizar los inventarios",
      });
    } finally {
      setSavingInventarios(false);
    }
  };

  // ==============================
  // FILTROS
  // ==============================

  const filteredRows = useMemo(() => {
    const searchValue =
      search.trim().toLowerCase();

    return rows.filter((row) => {
      const matchesSearch =
        !searchValue ||
        row.razon_social
          ?.toLowerCase()
          .includes(searchValue) ||
        row.rfc
          ?.toLowerCase()
          .includes(searchValue) ||
        row.correo
          ?.toLowerCase()
          .includes(searchValue) ||
        row.sku_proveedor
          ?.toLowerCase()
          .includes(searchValue);

      const matchesStatus =
        statusFilter === "todos" ||
        (statusFilter === "activos" &&
          Number(row.estado) === 1) ||
        (statusFilter === "inactivos" &&
          Number(row.estado) !== 1);

      return matchesSearch && matchesStatus;
    });
  }, [rows, search, statusFilter]);

  // ==============================
  // COLUMNAS
  // ==============================

  const columns = useMemo(
    () => [
      {
        field: "id_proveedor",
        headerName: "Folio",
        width: 80,
        align: "center",
        headerAlign: "center",
      },
      {
        field: "razon_social",
        headerName: "Razón social",
        flex: 1.6,
        minWidth: 200,
        renderCell: (params) => (
          <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 13 }} noWrap>
            {params.value}
          </Typography>
        ),
      },
      {
        field: "rfc",
        headerName: "RFC",
        flex: 1,
        minWidth: 130,
      },
      {
        field: "correo",
        headerName: "Correo",
        flex: 1.4,
        minWidth: 180,
        renderCell: (params) =>
          params.value ? (
            params.value
          ) : (
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Sin correo
            </Typography>
          ),
      },
      {
        field: "sku_proveedor",
        headerName: "SKU",
        flex: 0.8,
        minWidth: 110,
      },
      {
        field: "surtido",
        headerName: "Tiempo proveedor",
        flex: 0.8,
        minWidth: 130,
        align: "center",
        headerAlign: "center",
      },
      {
        field: "backorder",
        headerName: "Back order",
        flex: 0.8,
        minWidth: 110,
        align: "center",
        headerAlign: "center",
        renderCell: (params) => <ActivoChip value={params.value} colorActivo="info" />,
      },
      {
        field: "estado",
        headerName: "Estatus",
        flex: 0.7,
        minWidth: 110,
        align: "center",
        headerAlign: "center",
        renderCell: (params) => (
          <ActivoChip value={params.value} colorInactivo="error" />
        ),
      },
      {
        field: "actions",
        headerName: "Acciones",
        type: "actions",
        width: 110,
        getActions: (params) => [
          <Tooltip
            key={`editar-${params.row.__rowKey}`}
            title="Editar proveedor"
            arrow
          >
            <GridActionsCellItem
              icon={<EditNoteIcon />}
              label="Editar proveedor"
              onClick={() => handleOpenEditModal(params.row)}
              sx={{ color: "primary.main" }}
            />
          </Tooltip>,
          <Tooltip
            key={`inventarios-${params.row.__rowKey}`}
            title="Ajustar inventarios MRP"
            arrow
          >
            <GridActionsCellItem
              icon={<HourglassTopIcon />}
              label="Inventarios MRP"
              onClick={() => handleOpenInventariosModal(params.row)}
              sx={{ color: "#ed6c02" }}
            />
          </Tooltip>,
        ],
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const hayFiltros = Boolean(search.trim()) || statusFilter !== "todos";

  // ==============================
  // RENDER
  // ==============================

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
            <StorefrontOutlinedIcon color="primary" />
            Proveedores
          </Typography>
          <Typography
            variant="caption"
            sx={{ color: "text.secondary", display: "block", ml: 4 }}
          >
            Administra los proveedores y su configuración dentro de APHELIOS
          </Typography>
        </Box>

        <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center">
          <Tooltip title="Recargar la lista de proveedores" arrow>
            <span>
              <Button
                variant="outlined"
                size="small"
                startIcon={<RefreshIcon />}
                disabled={loading}
                onClick={fetchProveedores}
                sx={BTN_SX}
              >
                Actualizar
              </Button>
            </span>
          </Tooltip>
          <Tooltip title="Registrar un nuevo proveedor" arrow>
            <span>
              <Button
                variant="contained"
                size="small"
                startIcon={<PersonAddAltOutlinedIcon />}
                onClick={handleOpenCreateModal}
                sx={BTN_SX}
              >
                Agregar proveedor
              </Button>
            </span>
          </Tooltip>
        </Stack>
      </Paper>

      {/* Lista */}
      <SectionCard
        icon={ListAltOutlinedIcon}
        title="Lista de proveedores"
        count={filteredRows.length}
        subtitle="Ordenados por folio"
        actions={
          <>
            <TextField
              size="small"
              label="Buscar proveedor"
              placeholder="Razón social, RFC, correo o SKU"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ width: 280 }}
              InputProps={{
                startAdornment: (
                  <SearchIcon fontSize="small" sx={{ color: "text.secondary", mr: 1 }} />
                ),
              }}
            />
            <TextField
              select
              size="small"
              label="Estatus"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              sx={{ width: 160 }}
            >
              <MenuItem value="todos">Todos</MenuItem>
              <MenuItem value="activos">Activos</MenuItem>
              <MenuItem value="inactivos">Inactivos</MenuItem>
            </TextField>
            {hayFiltros && (
              <Button
                size="small"
                startIcon={<RestartAltIcon />}
                onClick={() => {
                  setSearch("");
                  setStatusFilter("todos");
                }}
                sx={BTN_SX}
              >
                Limpiar
              </Button>
            )}
          </>
        }
      >
        <Box sx={{ height: GRID_HEIGHT, width: "100%" }}>
          <DataGrid
            rows={filteredRows}
            columns={columns}
            loading={loading}
            getRowId={(row) => row.__rowKey}
            sx={gridSx}
            showCellVerticalBorder
            showColumnVerticalBorder
            disableRowSelectionOnClick
            hideFooterSelectedRowCount
            density="compact"
            pageSizeOptions={PAGE_SIZE_OPTIONS}
            initialState={PAGINACION_INICIAL}
            slots={{ toolbar: GridToolbar }}
            slotProps={{
              loadingOverlay: { variant: "skeleton", noRowsVariant: "skeleton" },
              toolbar: { csvOptions: { fileName: "proveedores", utf8WithBom: true } },
            }}
            localeText={{
              ...LOCALE_TEXT_GRID,
              noRowsLabel: hayFiltros
                ? "No hay proveedores con esos filtros"
                : "No hay proveedores registrados",
            }}
          />
        </Box>
      </SectionCard>

      <ProveedorModal
        open={openProveedorModal}
        mode={modalMode}
        data={selectedProveedor}
        loading={saving}
        onClose={handleCloseProveedorModal}
        onSave={handleSaveProveedor}
      />

      <InventariosMRPModal
        open={openInventariosModal}
        proveedor={selectedProveedor}
        loading={savingInventarios}
        onClose={handleCloseInventariosModal}
        onSave={handleSaveInventariosMRP}
      />
    </Box>
  );
};

export default ProveedoresTable;