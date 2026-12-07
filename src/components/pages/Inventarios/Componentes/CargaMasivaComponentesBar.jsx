import React from "react";
import { Box, Alert, Button, Tooltip } from "@mui/material";
import CargaMasivaBar from "../Billetes/CargaMasivaBar";

const CargaMasivaComponentesBar = ({
  onHowItWorks,
  onDownloadTemplate,
  onUploadSimular,
  modoAgregarActualizar,
  onChangeModo,
  simularPrimero,
  onChangeSimular,
  puedeCargaMasiva = false,
  puedeDescargarPlantilla = false,
}) => {
  const mensaje = "No tienes permisos para realizar esta acción.";

  return (
    <Box sx={{ display: "flex", flexDirection: "column", flex: 1, gap: 1 }}>
      <Tooltip title={puedeCargaMasiva ? "" : mensaje} arrow>
        <Box
          component="span"
          sx={{
            display: "block",
            cursor: puedeCargaMasiva ? "auto" : "not-allowed",
            "& > *": !puedeCargaMasiva
              ? { pointerEvents: "none", opacity: 0.45, filter: "grayscale(1)" }
              : {},
          }}
          onClickCapture={(event) => {
            if (!puedeCargaMasiva) { event.preventDefault(); event.stopPropagation(); }
          }}
          onKeyDownCapture={(event) => {
            if (!puedeCargaMasiva) { event.preventDefault(); event.stopPropagation(); }
          }}
        >
          <CargaMasivaBar
            labelBoton="CARGA MASIVA"
            onHowItWorks={onHowItWorks}
            onDownloadTemplate={onDownloadTemplate}
            onUploadSimular={onUploadSimular}
            modoAgregarActualizar={modoAgregarActualizar}
            onChangeModo={onChangeModo}
            simularPrimero={simularPrimero}
            onChangeSimular={onChangeSimular}
          />
        </Box>
      </Tooltip>

      {!puedeCargaMasiva && (
        <Tooltip title={puedeDescargarPlantilla ? "" : mensaje} arrow>
          <Box component="span" sx={{ alignSelf: "flex-start" }}>
            <Button
              size="small"
              variant="outlined"
              disabled={!puedeDescargarPlantilla}
              onClick={onDownloadTemplate}
            >
              Descargar plantilla de componentes
            </Button>
          </Box>
        </Tooltip>
      )}

      {modoAgregarActualizar && (
        <Alert severity="warning" variant="outlined" sx={{ fontSize: 14 }}>
          <b>Reemplazar</b> eliminará los componentes actuales por SKU y los
          volverá a crear con lo del Excel. Úsalo solo si quieres resincronizar
          completamente.
        </Alert>
      )}

      {simularPrimero && (
        <Alert severity="info" variant="outlined" sx={{ fontSize: 14 }}>
          <b>Modo simulación activado.</b> El archivo se validará y te mostrará
          qué se insertaría o actualizaría, pero <b>no se guardará ningún cambio</b>{" "}
          en la base de datos.
        </Alert>
      )}
    </Box>
  );
};

export default CargaMasivaComponentesBar;
