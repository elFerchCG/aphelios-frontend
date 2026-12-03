import {
  Box,
  Chip,
  DialogTitle,
  IconButton,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";

// ---- Estilo Aphelios (aphelios-ui-style) para el módulo de proveedores ----

export const GRID_HEIGHT = 520;
export const PAGE_SIZE_OPTIONS = [100];
export const PAGINACION_INICIAL = {
  pagination: { paginationModel: { pageSize: 100, page: 0 } },
};

export const LOCALE_TEXT_GRID = {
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

export const gridSx = {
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

export const BTN_SX = { borderRadius: 2, textTransform: "none", fontWeight: 600 };

export const SectionCard = ({ icon: Icon, title, subtitle, count, actions, children }) => (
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
          <Typography
            variant="caption"
            sx={{ color: "text.secondary", display: "block", ml: 4 }}
          >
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

export const DialogHeader = ({ icon: Icon, title, chip, subtitle, onClose, disabled }) => (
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
        sx={{ display: "flex", alignItems: "center", gap: 1, fontWeight: 700, flexWrap: "wrap" }}
      >
        <Icon color="primary" /> {title}
        {chip && (
          <Chip
            size="small"
            label={chip}
            sx={{ fontWeight: 700, bgcolor: "#e3f2fd", color: "primary.main", height: 22 }}
          />
        )}
      </Typography>
      {subtitle && (
        <Typography
          variant="caption"
          component="span"
          sx={{ color: "text.secondary", display: "block", ml: 4 }}
        >
          {subtitle}
        </Typography>
      )}
    </Box>
    {onClose && (
      <IconButton onClick={onClose} aria-label="cerrar" size="small" disabled={disabled}>
        <CloseIcon />
      </IconButton>
    )}
  </DialogTitle>
);

// Chip Activo/Inactivo (estado y back order vienen como 0/1).
export const ActivoChip = ({ value, colorActivo = "success", colorInactivo = "default" }) => {
  const activo = Number(value) === 1;
  return (
    <Chip
      size="small"
      label={activo ? "Activo" : "Inactivo"}
      color={activo ? colorActivo : colorInactivo}
      sx={{ fontWeight: 600 }}
    />
  );
};
