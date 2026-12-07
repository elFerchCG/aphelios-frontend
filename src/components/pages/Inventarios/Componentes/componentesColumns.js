import React from "react";
import { GridDeleteIcon } from "@mui/x-data-grid";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { Box, IconButton, Tooltip } from "@mui/material";

// Los botones deshabilitados siguen visibles y muestran su motivo.
const Accion = ({ habilitado, titulo, onClick, children, color }) => (
  <Tooltip
    title={habilitado ? titulo : "No tienes permisos para realizar esta acción."}
    arrow
  >
    <Box component="span" sx={{ display: "inline-flex" }}>
      <IconButton
        size="small"
        disabled={!habilitado}
        aria-label={titulo}
        onClick={habilitado ? onClick : undefined}
        sx={{ color: habilitado ? color : "text.disabled" }}
      >
        {children}
      </IconButton>
    </Box>
  </Tooltip>
);

export const getComponentesColumns = ({
  onDelete,
  onEdit,
  puedeEliminar = false,
  puedeActualizar = false,
}) => [
  { field: "componente_id", headerName: "ID Componente", type: "number", flex: 1 },
  { field: "sku", headerName: "SKU Componente", type: "string", flex: 1.2, headerClassName: "header-wrap", headerAlign: "center" },
  { field: "descripcion", headerName: "Descripción", type: "string", flex: 3 },
  { field: "multiplo", headerName: "Múltiplo", type: "number", flex: 1 },
  { field: "factor_conversion", headerName: "F Conversión", type: "number", flex: 1 },
  { field: "proveedor_principal", headerName: "Proveedor principal", type: "string", flex: 1.5, renderCell: (params) => params?.row?.proveedor_principal || "—" },
  { field: "proveedor_secundario", headerName: "Proveedor secundario", type: "string", flex: 1.5, renderCell: (params) => params?.row?.proveedor_secundario || "—" },
  {
    field: "acciones",
    headerName: "Acciones",
    sortable: false,
    filterable: false,
    width: 130,
    renderCell: (params) => (
      <Box sx={{ display: "flex", alignItems: "center", height: "100%", gap: 0.5 }}>
        <Accion
          habilitado={puedeEliminar}
          titulo="Borrar componente"
          onClick={() => onDelete(params.row.componente_id)}
          color="error.main"
        >
          <GridDeleteIcon fontSize="small" />
        </Accion>
        <Accion
          habilitado={puedeActualizar}
          titulo="Editar componente"
          onClick={() => onEdit(params.row.componente_id)}
          color="primary.main"
        >
          <OpenInNewIcon fontSize="small" />
        </Accion>
      </Box>
    ),
  },
];
