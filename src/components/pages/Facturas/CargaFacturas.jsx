import {
  Typography,
  Box,
  Stack,
  Paper,
  Chip,
  Button,
  Tooltip,
} from "@mui/material";
import axios from "axios";
import React, { useEffect, useState } from "react";
import { useDropzone } from "react-dropzone";
import BackupOutlinedIcon from "@mui/icons-material/BackupOutlined";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import TableChartOutlinedIcon from "@mui/icons-material/TableChartOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import DownloadIcon from "@mui/icons-material/Download";
import Swal from "sweetalert2";
import { useNavigate } from "react-router-dom";
import ProformaFacturasModal from "./ProformaFacturasModal";
import FullScreenLoader from "../../loaders/FullScreenLoader";

// ---- Estilo Aphelios (aphelios-ui-style) ----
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

const CargaFacturas = () => {
  const [token, setToken] = useState(localStorage.getItem("token"));
  const [user, setUser] = useState(JSON.parse(localStorage.getItem("user")));

  const [modalProformasOpen, setModalProformasOpen] = useState(false);
  const [facturasSubidas, setFacturasSubidas] = useState([]);

  const [procesandoArchivos, setProcesandoArchivos] = useState(false);
  const [loadingText, setLoadingText] = useState("Procesando archivos...");


  const navigate = useNavigate();

  useEffect(() => {
    const handleStorageChange = () => {
      setToken(localStorage.getItem("token"));
      setUser(JSON.parse(localStorage.getItem("user")));
    };

    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  const apiUrl =
    process.env.NODE_ENV === "production"
      ? process.env.REACT_APP_API_URL
      : process.env.REACT_APP_API_URL_LOCAL;

  const handleMostrarFacturas = () => {
    navigate("/facturas");
  };

  const descargarPlantilla = () => {
    window.open(`${apiUrl}/template/remisionProvisional`, "_blank");
  };

  // ============================================================
  // SUBIR XML - FACTURAS REALES
  // ============================================================
  const handleXmlUpload = async (xmlFiles) => {
    const formData = new FormData();

    xmlFiles.forEach((file) => {
      formData.append("archivo_xml", file);
    });

    try {
      const response = await axios.post(
        `${apiUrl}/facturas/cargarFactura`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
            // Authorization: `Bearer ${token}`,
          },
        },
      );

      const resultados = response.data.resultados || [];

      const exitosos = resultados.filter((r) => !r.error && r.factura_id);

      const facturaIds = exitosos.map((r) => r.factura_id);

      const errores = resultados.filter((r) => r.error);

      if (errores.length > 0) {
        await Swal.fire({
          title:
            exitosos.length > 0
              ? "Carga parcial"
              : "No se pudieron cargar las facturas",
          html: errores
            .map(
              (r) => `
                <b>${r.archivo}</b><br/>
                ${r.error}
              `,
            )
            .join("<br/><br/>"),
          icon: "warning",
          width: 700,
          showCloseButton: true,
        });
      }

      // Ya NO abrimos el modal aquí.
      // Regresamos los IDs y onDrop decide cuándo abrirlo.
      return facturaIds;
    } catch (error) {
      await Swal.fire({
        title: "Error",
        text: error.response?.data?.message || "Error en la carga de XML.",
        icon: "error",
      });

      return [];
    }
  };

  // ============================================================
  // SUBIR EXCEL - REMISIONES PROVISIONALES
  // ============================================================
  const handleExcelUpload = async (xlsxFiles) => {
    const formData = new FormData();

    xlsxFiles.forEach((file) => {
      formData.append("archivo_excel", file);
    });

    try {
      const response = await axios.post(
        `${apiUrl}/facturas/cargarRemisionesExcel`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const resultados = response.data.resultados || [];

      // Remisiones que sí se crearon correctamente
      const exitosos = resultados.filter((r) => !r.error && r.factura_id);

      // Remisiones que tuvieron algún error
      const errores = resultados.filter((r) => r.error);

      // IDs que posteriormente enviaremos al modal de proforma
      const facturaIds = exitosos.map((r) => r.factura_id);

      // ========================================================
      // CASO 1: TODOS LOS ARCHIVOS FALLARON
      // ========================================================
      if (errores.length > 0 && exitosos.length === 0) {
        Swal.fire({
          title: "No se pudo cargar la remisión",
          html: errores
            .map(
              (r) => `
              <b>${r.archivo}</b><br/>
              ${String(r.error).replace(/\n/g, "<br/>")}
            `,
            )
            .join("<br/><br/>"),
          icon: "warning",
          showCloseButton: true,
          width: 700,
        });

        return [];
      }

      // ========================================================
      // CASO 2: ALGUNOS ARCHIVOS SE CARGARON Y OTROS FALLARON
      // ========================================================
      if (errores.length > 0 && exitosos.length > 0) {
        Swal.fire({
          title: "Carga parcial",
          html: `
          <b>Archivos cargados:</b> ${exitosos.length}<br/>
          <b>Archivos con error:</b> ${errores.length}<br/><br/>

          ${errores
            .map(
              (r) => `
                <b>${r.archivo}</b><br/>
                ${String(r.error).replace(/\n/g, "<br/>")}
              `,
            )
            .join("<br/><br/>")}
        `,
          icon: "warning",
          showCloseButton: true,
          width: 700,
        });

        // Aunque algunos fallaron, regresamos los IDs
        // de las remisiones que sí se crearon.
        return facturaIds;
      }

      // ========================================================
      // CASO 3: TODO CORRECTO
      // ========================================================

      // No mostramos SweetAlert de éxito porque el siguiente
      // paso del flujo será abrir el modal de proforma.
      return facturaIds;
    } catch (error) {
      Swal.fire({
        title: "Error",
        text: error.response?.data?.message || "Error en la carga de Excel.",
        icon: "error",
      });

      return [];
    }
  };

  // ============================================================
  // PROCESAR ARCHIVOS
  // ============================================================
  const onDrop = async (acceptedFiles) => {
    const xmlFiles = acceptedFiles.filter((file) =>
      file.name.toLowerCase().endsWith(".xml"),
    );

    const xlsxFiles = acceptedFiles.filter((file) =>
      file.name.toLowerCase().endsWith(".xlsx"),
    );


    if (!xmlFiles.length && !xlsxFiles.length) {
      Swal.fire(
        "Atención",
        "Solo se permiten archivos .xml y .xlsx",
        "warning",
      );

      return;
    }

    setProcesandoArchivos(true);

    // Aquí acumularemos tanto facturas XML
    // como remisiones Excel.
    const facturaIdsGenerados = [];

    try {
      // ========================================================
      // XML
      // ========================================================
      if (xmlFiles.length) {
        setLoadingText(
          xmlFiles.length === 1
            ? "Procesando factura..."
            : `Procesando ${xmlFiles.length} facturas...`,
        );

        const xmlIds = await handleXmlUpload(xmlFiles);

        if (Array.isArray(xmlIds)) {
          facturaIdsGenerados.push(...xmlIds);
        }
      }

      // ========================================================
      // REMISIONES
      // ========================================================
      if (xlsxFiles.length) {
        setLoadingText(
          xlsxFiles.length === 1
            ? "Procesando remisión..."
            : `Procesando ${xlsxFiles.length} remisiones...`,
        );

        const remisionIds = await handleExcelUpload(xlsxFiles);

        if (Array.isArray(remisionIds)) {
          facturaIdsGenerados.push(...remisionIds);
        }
      }
    } finally {
      setProcesandoArchivos(false);
      setLoadingText("Procesando archivos...");
    }

    // ==========================================================
    // ABRIR PROFORMA UNA SOLA VEZ
    // ==========================================================
    if (facturaIdsGenerados.length > 0) {
      setFacturasSubidas(facturaIdsGenerados);

      setModalProformasOpen(true);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: true,
    disabled: procesandoArchivos,

    accept: {
      "text/xml": [".xml"],

      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [
        ".xlsx",
      ],
    },
  });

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
      <FullScreenLoader open={procesandoArchivos} text={loadingText} />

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
            <CloudUploadOutlinedIcon color="primary" />
            Carga de facturas y remisiones
          </Typography>
          <Typography
            variant="caption"
            sx={{ color: "text.secondary", display: "block", ml: 4 }}
          >
            Sube XML de facturas CFDI o Excel de remisiones provisionales
          </Typography>
        </Box>

        <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center">
          <Tooltip title="Descargar el Excel para capturar una remisión" arrow>
            <span>
              <Button
                variant="outlined"
                size="small"
                startIcon={<DownloadIcon />}
                onClick={descargarPlantilla}
                sx={{ borderRadius: 2, textTransform: "none", fontWeight: 600 }}
              >
                Plantilla de remisión
              </Button>
            </span>
          </Tooltip>
          <Tooltip title="Ir a la lista de facturas" arrow>
            <span>
              <Button
                variant="outlined"
                size="small"
                startIcon={<ReceiptLongOutlinedIcon />}
                onClick={handleMostrarFacturas}
                sx={{ borderRadius: 2, textTransform: "none", fontWeight: 600 }}
              >
                Ver facturas
              </Button>
            </span>
          </Tooltip>
        </Stack>
      </Paper>

      {/* Subir archivos */}
      <SectionCard
        icon={BackupOutlinedIcon}
        title="Subir archivos"
        subtitle="Puedes subir varios archivos a la vez; al terminar se abre la asignación a proforma"
        actions={
          <>
            <Chip size="small" label=".xml" sx={{ fontWeight: 700, bgcolor: "#e3f2fd", color: "primary.main" }} />
            <Chip size="small" label=".xlsx" sx={{ fontWeight: 700, bgcolor: "#e8f5e9", color: "#2e7d32" }} />
          </>
        }
      >
        <Box
          sx={{
            display: "grid",
            gap: 1.5,
            gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)" },
            mb: 2,
          }}
        >
          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, borderLeft: "4px solid #1976d2" }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 1 }}>
              <DescriptionOutlinedIcon fontSize="small" color="primary" /> XML · Factura CFDI
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Factura real timbrada; actualiza UUID y costos.
            </Typography>
          </Paper>
          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, borderLeft: "4px solid #2e7d32" }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 1 }}>
              <TableChartOutlinedIcon fontSize="small" sx={{ color: "#2e7d32" }} /> Excel · Remisión provisional
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Para recibir mercancía sin XML; cuando llegue el XML se actualiza.
            </Typography>
          </Paper>
        </Box>

        <Box
          {...getRootProps()}
          sx={{
            border: "2px dashed",
            borderColor: isDragActive ? "primary.main" : "#c5cad3",
            borderRadius: 3,
            p: 4,
            minHeight: 180,
            backgroundColor: isDragActive ? "#e3f2fd" : "#f9fafb",
            transition: "background-color 0.2s ease-in-out, border-color 0.2s ease-in-out",
            cursor: procesandoArchivos ? "not-allowed" : "pointer",
            opacity: procesandoArchivos ? 0.7 : 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            textAlign: "center",
            gap: 1,
            "&:hover": {
              borderColor: procesandoArchivos ? "#c5cad3" : "primary.main",
            },
          }}
        >
          <input {...getInputProps()} />
          <CloudUploadOutlinedIcon color="primary" sx={{ fontSize: 56 }} />
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            {procesandoArchivos
              ? "Procesando archivos..."
              : isDragActive
                ? "Suelta los archivos aquí"
                : "Arrastra archivos XML o Excel aquí"}
          </Typography>
          {!procesandoArchivos && !isDragActive && (
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              o haz clic para seleccionarlos
            </Typography>
          )}
        </Box>
      </SectionCard>

      <ProformaFacturasModal
        open={modalProformasOpen}
        onClose={() => setModalProformasOpen(false)}
        facturaIds={facturasSubidas}
        apiUrl={apiUrl}
      />
    </Box>
  );
};

export default CargaFacturas;
