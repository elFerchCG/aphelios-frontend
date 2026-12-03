import { useEffect, useState } from "react";

import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  MenuItem,
  TextField,
  Typography,
} from "@mui/material";

import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import EditNoteIcon from "@mui/icons-material/EditNote";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";

import { BTN_SX, DialogHeader } from "./proveedoresUI";

const initialFormData = {
  id_proveedor: "",
  razon_social: "",
  rfc: "",
  correo: "",
  surtido: 1,
  backorder: 1,
  estado: 1,
  sku_proveedor: "",
};

const ProveedorModal = ({
  open,
  mode = "create",
  data = null,
  loading = false,
  onClose,
  onSave,
}) => {
  const isEdit = mode === "edit";

  const [formData, setFormData] = useState(initialFormData);

  const [errors, setErrors] = useState({
    razon_social: "",
    rfc: "",
    surtido: "",
    backorder: "",
    estado: "",
  });

  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;

    if (isEdit && data) {
      // La BD puede traer nulos o números como texto: se normalizan.
      const aBinario = (v, porDefecto) =>
        v === null || v === undefined || v === "" || Number.isNaN(Number(v))
          ? porDefecto
          : Number(v) === 1
            ? 1
            : 0;

      setFormData({
        ...initialFormData,
        id_proveedor: data.id_proveedor ?? "",
        razon_social: data.razon_social ?? "",
        rfc: data.rfc ?? "",
        correo: data.correo ?? "",
        surtido:
          data.surtido === null || data.surtido === undefined || data.surtido === ""
            ? 1
            : Number(data.surtido),
        backorder: aBinario(data.backorder, 1),
        estado: aBinario(data.estado, 1),
        sku_proveedor: data.sku_proveedor ?? "",
      });
    } else {
      setFormData(initialFormData);
    }

    setErrors({
      razon_social: "",
      rfc: "",
      surtido: "",
      backorder: "",
      estado: "",
    });

    setSubmitted(false);
  }, [open, isEdit, data]);

  const validateField = (name, value) => {
    switch (name) {
      case "razon_social":
        if (!String(value ?? "").trim()) {
          return "Campo obligatorio";
        }
        break;

      case "rfc":
        if (!String(value ?? "").trim()) {
          return "Campo obligatorio";
        }
        break;

      case "surtido":
        if (
          value === "" ||
          value === null ||
          value === undefined
        ) {
          return "Campo obligatorio";
        }

        if (
          Number.isNaN(Number(value)) ||
          Number(value) < 0 ||
          !Number.isInteger(Number(value))
        ) {
          return "Debe ser un número entero mayor o igual a 0";
        }
        break;

      case "backorder":
        if (
          value === "" ||
          value === null ||
          value === undefined
        ) {
          return "Campo obligatorio";
        }
        break;

      case "estado":
        if (
          value === "" ||
          value === null ||
          value === undefined
        ) {
          return "Campo obligatorio";
        }
        break;

      default:
        break;
    }

    return "";
  };

  const validateForm = () => {
    const newErrors = {
      razon_social: validateField(
        "razon_social",
        formData.razon_social,
      ),
      rfc: validateField(
        "rfc",
        formData.rfc,
      ),
      surtido: validateField(
        "surtido",
        formData.surtido,
      ),
      backorder: validateField(
        "backorder",
        formData.backorder,
      ),
      estado: isEdit
        ? validateField(
            "estado",
            formData.estado,
          )
        : "",
    };

    setErrors(newErrors);

    return !Object.values(newErrors).some(Boolean);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (submitted) {
      setErrors((prev) => ({
        ...prev,
        [name]: validateField(name, value),
      }));
    } else if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }
  };

  const handleSurtidoChange = (event) => {
    const value = event.target.value;

    if (value === "") {
      setFormData((prev) => ({
        ...prev,
        surtido: "",
      }));

      if (submitted) {
        setErrors((prev) => ({
          ...prev,
          surtido: validateField(
            "surtido",
            "",
          ),
        }));
      }

      return;
    }

    if (/^\d+$/.test(value)) {
      const numericValue = Number(value);

      setFormData((prev) => ({
        ...prev,
        surtido: numericValue,
      }));

      if (submitted) {
        setErrors((prev) => ({
          ...prev,
          surtido: validateField(
            "surtido",
            numericValue,
          ),
        }));
      }
    }
  };

  const handleClose = () => {
    if (loading) return;

    setFormData(initialFormData);
    setSubmitted(false);

    setErrors({
      razon_social: "",
      rfc: "",
      surtido: "",
      backorder: "",
      estado: "",
    });

    onClose();
  };

  const handleSubmit = () => {
    setSubmitted(true);

    const isValid = validateForm();

    if (!isValid) return;

    const payload = {
      id_proveedor: formData.id_proveedor,
      razon_social: String(formData.razon_social ?? "").trim(),
      rfc: String(formData.rfc ?? "").trim(),
      correo: String(formData.correo ?? "").trim(),
      surtido: Number(formData.surtido),
      backorder: Number(formData.backorder),
      sku_proveedor: String(formData.sku_proveedor ?? "").trim(),
    };

    if (isEdit) {
      payload.estado = Number(formData.estado);
    }

    onSave(payload);
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      fullWidth
      maxWidth="sm"
      PaperProps={{ sx: { borderRadius: 3 } }}
    >
      <DialogHeader
        icon={isEdit ? EditNoteIcon : StorefrontOutlinedIcon}
        title={isEdit ? "Editar proveedor" : "Agregar proveedor"}
        chip={isEdit && formData.id_proveedor ? `Folio ${formData.id_proveedor}` : null}
        subtitle={
          isEdit
            ? "Actualiza la información del proveedor seleccionado"
            : "Registra un nuevo proveedor dentro de APHELIOS"
        }
        onClose={handleClose}
        disabled={loading}
      />

      <DialogContent sx={{ p: 2.5, pt: "20px !important" }}>
        <Box
          sx={{
            display: "grid",
            gap: 2,
            gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)" },
          }}
        >
          <TextField
            name="razon_social"
            label="Razón social"
            size="small"
            fullWidth
            required
            value={formData.razon_social}
            onChange={handleChange}
            error={Boolean(errors.razon_social)}
            helperText={errors.razon_social || " "}
            autoFocus
            sx={{ gridColumn: "1 / -1" }}
          />

          <TextField
            name="rfc"
            label="RFC"
            size="small"
            fullWidth
            required
            value={formData.rfc}
            onChange={handleChange}
            error={Boolean(errors.rfc)}
            helperText={errors.rfc || " "}
          />

          <TextField
            name="correo"
            label="Correo"
            size="small"
            fullWidth
            type="email"
            value={formData.correo}
            onChange={handleChange}
            helperText=" "
          />

          <TextField
            name="surtido"
            label="Surtido MRP (tiempo proveedor)"
            size="small"
            fullWidth
            required
            type="number"
            value={formData.surtido}
            onChange={handleSurtidoChange}
            error={Boolean(errors.surtido)}
            helperText={errors.surtido || " "}
            inputProps={{
              min: 0,
              step: 1,
              inputMode: "numeric",
              pattern: "[0-9]*",
            }}
          />

          <TextField
            select
            name="backorder"
            label="Back order"
            size="small"
            fullWidth
            required
            value={formData.backorder}
            onChange={handleChange}
            error={Boolean(errors.backorder)}
            helperText={errors.backorder || " "}
          >
            <MenuItem value={1}>Activo</MenuItem>
            <MenuItem value={0}>Inactivo</MenuItem>
          </TextField>

          <TextField
            name="sku_proveedor"
            label="SKU"
            size="small"
            fullWidth
            value={formData.sku_proveedor}
            onChange={handleChange}
            helperText=" "
          />

          {isEdit && (
            <TextField
              select
              name="estado"
              label="Estatus"
              size="small"
              fullWidth
              required
              value={formData.estado}
              onChange={handleChange}
              error={Boolean(errors.estado)}
              helperText={errors.estado || " "}
            >
              <MenuItem value={1}>Activo</MenuItem>
              <MenuItem value={0}>Inactivo</MenuItem>
            </TextField>
          )}
        </Box>

        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          Los campos marcados con * son obligatorios.
        </Typography>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, borderTop: "1px solid #e0e0e0" }}>
        <Button
          variant="outlined"
          onClick={handleClose}
          disabled={loading}
          sx={BTN_SX}
        >
          Cancelar
        </Button>

        <Button
          variant="contained"
          onClick={handleSubmit}
          disabled={loading}
          startIcon={<SaveOutlinedIcon />}
          sx={BTN_SX}
        >
          {loading
            ? "Guardando..."
            : isEdit
              ? "Guardar cambios"
              : "Crear proveedor"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ProveedorModal;