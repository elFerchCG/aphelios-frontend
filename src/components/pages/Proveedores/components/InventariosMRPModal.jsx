import { useEffect, useRef, useState } from "react";

import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  TextField,
  Typography,
} from "@mui/material";

import HourglassTopIcon from "@mui/icons-material/HourglassTop";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";

import { BTN_SX, DialogHeader } from "./proveedoresUI";

const initialFormData = {
  inv_seguridad: "1.0",
  inv_maximo: "1.0",
};

const InventariosMRPModal = ({
  open,
  proveedor = null,
  loading = false,
  onClose,
  onSave,
}) => {
  const seguridadRef = useRef(null);

  const [formData, setFormData] = useState(initialFormData);

  const [errors, setErrors] = useState({
    inv_seguridad: "",
    inv_maximo: "",
  });

  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;

    setFormData(initialFormData);

    setErrors({
      inv_seguridad: "",
      inv_maximo: "",
    });

    setSubmitted(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const timeout = setTimeout(() => {
      seguridadRef.current?.focus();
    }, 100);

    return () => clearTimeout(timeout);
  }, [open]);

  const validateField = (name, value) => {
    if (
      value === "" ||
      value === null ||
      value === undefined
    ) {
      return "Campo obligatorio";
    }

    const numericValue = Number(value);

    if (Number.isNaN(numericValue)) {
      return "Ingresa un valor válido";
    }

    if (numericValue < 0) {
      return "El valor no puede ser negativo";
    }

    if (!/^\d+(\.\d)?$/.test(String(value))) {
      return "Solo se permite un decimal";
    }

    return "";
  };

  const validateForm = () => {
    const newErrors = {
      inv_seguridad: validateField(
        "inv_seguridad",
        formData.inv_seguridad,
      ),
      inv_maximo: validateField(
        "inv_maximo",
        formData.inv_maximo,
      ),
    };

    setErrors(newErrors);

    return !Object.values(newErrors).some(Boolean);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;

    if (value === "") {
      setFormData((prev) => ({
        ...prev,
        [name]: "",
      }));

      if (submitted) {
        setErrors((prev) => ({
          ...prev,
          [name]: validateField(name, ""),
        }));
      }

      return;
    }

    if (/^\d+(\.\d)?$/.test(value)) {
      setFormData((prev) => ({
        ...prev,
        [name]: value,
      }));

      if (submitted) {
        setErrors((prev) => ({
          ...prev,
          [name]: validateField(name, value),
        }));
      }
    }
  };

  const handleClose = () => {
    if (loading) return;

    setFormData(initialFormData);

    setErrors({
      inv_seguridad: "",
      inv_maximo: "",
    });

    setSubmitted(false);

    onClose();
  };

  const handleSubmit = () => {
    setSubmitted(true);

    const isValid = validateForm();

    if (!isValid) return;

    const payload = {
      inv_seguridad: Number(
        formData.inv_seguridad,
      ).toFixed(1),

      inv_maximo: Number(
        formData.inv_maximo,
      ).toFixed(1),
    };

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
        icon={HourglassTopIcon}
        title="Ajustar inventarios MRP"
        chip={proveedor?.razon_social || "Sin proveedor seleccionado"}
        subtitle="Actualiza de forma masiva los inventarios de todas las publicaciones del proveedor"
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
            inputRef={seguridadRef}
            name="inv_seguridad"
            label="Inventario de seguridad"
            type="number"
            size="small"
            fullWidth
            required
            value={formData.inv_seguridad}
            onChange={handleChange}
            error={Boolean(errors.inv_seguridad)}
            helperText={errors.inv_seguridad || " "}
            inputProps={{
              min: 0,
              step: 0.5,
              inputMode: "decimal",
            }}
          />

          <TextField
            name="inv_maximo"
            label="Inventario máximo"
            type="number"
            size="small"
            fullWidth
            required
            value={formData.inv_maximo}
            onChange={handleChange}
            error={Boolean(errors.inv_maximo)}
            helperText={errors.inv_maximo || " "}
            inputProps={{
              min: 0,
              step: 0.5,
              inputMode: "decimal",
            }}
          />
        </Box>

        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          Se acepta un decimal (ej. 1.5). Afecta a todas las publicaciones con componentes de este proveedor.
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
          {loading ? "Guardando..." : "Guardar"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default InventariosMRPModal;