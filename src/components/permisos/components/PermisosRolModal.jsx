import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import Swal from "sweetalert2";

import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";

import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import SecurityOutlinedIcon from "@mui/icons-material/SecurityOutlined";

import PermisosMatriz from "./PermisosMatriz";

import {
  modalTitleSx,
  modalContentSx,
  modalActionsSx,
  modalPrimaryButtonSx,
  modalSecondaryButtonSx,
} from "../../common/modalStyles";

const PERMISOS_PROTEGIDOS = [
  "configuracion.permisos.ver",
  "configuracion.permisos.administrar",
];

// El contenido de SweetAlert se construye con HTML; escapamos los textos
// provenientes del catálogo y de la base de datos.
const escaparHtml = (valor) =>
  String(valor ?? "").replace(/[&<>"']/g, (caracter) => {
    const entidades = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entidades[caracter];
  });

const construirListaCambios = (ids, mapaPermisos, tipo) => {
  if (ids.length === 0) {
    return '<p style="margin:8px 0;color:#64748b;font-size:13px">Sin cambios en esta categoría.</p>';
  }

  const color = tipo === "agregar" ? "#15803d" : "#b91c1c";
  const simbolo = tipo === "agregar" ? "+" : "−";

  const permisos = ids.map((id) => {
    const permiso = mapaPermisos.get(Number(id));
    return {
      id: Number(id),
      nombre: permiso?.nombre || permiso?.clave || `Permiso #${id}`,
      clave: permiso?.clave || `ID ${id}`,
      modulo: permiso?.modulo_nombre || "Sin módulo",
    };
  });

  permisos.sort(
    (a, b) =>
      a.modulo.localeCompare(b.modulo, "es") ||
      a.nombre.localeCompare(b.nombre, "es"),
  );

  let ultimoModulo = null;
  const elementos = permisos.map((permiso) => {
    const encabezado =
      permiso.modulo !== ultimoModulo
        ? `<div style="font-weight:700;color:#334155;font-size:12px;margin:12px 0 5px">${escaparHtml(permiso.modulo)}</div>`
        : "";
    ultimoModulo = permiso.modulo;

    return `${encabezado}
      <div style="display:flex;gap:9px;align-items:flex-start;padding:7px 8px;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:6px;background:#fff">
        <span style="font-weight:800;color:${color};font-size:16px;line-height:20px">${simbolo}</span>
        <div style="min-width:0">
          <div style="font-size:13px;font-weight:600;color:#0f172a;overflow-wrap:anywhere">${escaparHtml(permiso.nombre)}</div>
          <div style="font-size:11px;color:#64748b;overflow-wrap:anywhere">${escaparHtml(permiso.clave)}</div>
        </div>
      </div>`;
  });

  return elementos.join("");
};

const PermisosRolModal = ({
  open,
  onClose,
  onSaved,
  rol,
  catalogo = [],
  modulos = [],
  permisoIds = [],
}) => {
  const apiUrl =
    process.env.NODE_ENV === "production"
      ? process.env.REACT_APP_API_URL
      : process.env.REACT_APP_API_URL_LOCAL;

  const [seleccionados, setSeleccionados] = useState([]);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSeleccionados(permisoIds.map(Number));
  }, [open, permisoIds]);

  const cambios = useMemo(() => {
    const originales = new Set(permisoIds.map(Number));
    const actuales = new Set(seleccionados.map(Number));

    return {
      agregados: [...actuales].filter((id) => !originales.has(id)),
      eliminados: [...originales].filter((id) => !actuales.has(id)),
    };
  }, [permisoIds, seleccionados]);

  const totalCambios = cambios.agregados.length + cambios.eliminados.length;

  const mapaPermisos = useMemo(
    () => new Map(catalogo.map((permiso) => [Number(permiso.id), permiso])),
    [catalogo],
  );

  const cerrarModal = () => {
    if (guardando) return;
    onClose?.();
  };

  const guardarCambios = async () => {
    if (!rol?.id || guardando || totalCambios === 0) return;

    const html = `
      <div style="text-align:left;font-family:inherit">
        <p style="font-size:14px;color:#475569;margin:0 0 14px">
          Los cambios afectarán a todos los usuarios con el rol
          <strong>${escaparHtml(rol.descripcion || "Sin nombre")}</strong>.
        </p>
        <div style="display:flex;gap:10px;margin-bottom:14px">
          <div style="flex:1;border-radius:10px;padding:12px;background:#f0fdf4;text-align:center">
            <div style="font-size:12px;color:#166534;font-weight:600">Se agregarán</div>
            <div style="font-size:24px;font-weight:800;color:#15803d">${cambios.agregados.length}</div>
          </div>
          <div style="flex:1;border-radius:10px;padding:12px;background:#fef2f2;text-align:center">
            <div style="font-size:12px;color:#991b1b;font-weight:600">Se eliminarán</div>
            <div style="font-size:24px;font-weight:800;color:#b91c1c">${cambios.eliminados.length}</div>
          </div>
        </div>
        <div style="max-height:300px;overflow-y:auto;padding-right:5px">
          <div style="font-weight:700;color:#15803d;margin-bottom:6px;font-size:14px">Permisos por agregar</div>
          ${construirListaCambios(cambios.agregados, mapaPermisos, "agregar")}
          <div style="font-weight:700;color:#b91c1c;margin:16px 0 6px;font-size:14px">Permisos por eliminar</div>
          ${construirListaCambios(cambios.eliminados, mapaPermisos, "eliminar")}
        </div>
      </div>
    `;

    const confirmacion = await Swal.fire({
      title: "Confirmar cambios de permisos",
      html,
      icon: "question",
      width: 620,
      showCancelButton: true,
      confirmButtonText: "Sí, guardar cambios",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#1e88e5",
      reverseButtons: true,
      customClass: { container: "mi-swal" },
    });

    if (!confirmacion.isConfirmed) return;

    setGuardando(true);
    try {
      const token = localStorage.getItem("token");
      const resp = await axios.put(
        `${apiUrl}/permisos/roles/${rol.id}`,
        { permisoIds: [...seleccionados].sort((a, b) => a - b) },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      if (!resp.data?.ok) {
        throw new Error(resp.data?.message || "No se pudieron guardar los permisos.");
      }

      onSaved?.(resp.data);
      onClose?.();

      await Swal.fire({
        icon: "success",
        title: "Permisos actualizados",
        text: "Los cambios se guardaron correctamente.",
        timer: 1800,
        showConfirmButton: false,
        customClass: { container: "mi-swal" },
      });
    } catch (error) {
      await Swal.fire({
        icon: "error",
        title: "No se pudieron guardar los permisos",
        text:
          error.response?.data?.message ||
          error.message ||
          "Ocurrió un error inesperado.",
        customClass: { container: "mi-swal" },
      });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={cerrarModal}
      fullWidth
      maxWidth="md"
      disableEscapeKeyDown={guardando}
      PaperProps={{ sx: { borderRadius: 3, maxHeight: "90vh" } }}
    >
      <DialogTitle sx={modalTitleSx}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <SecurityOutlinedIcon sx={{ color: "#1e88e5" }} />
          <Box sx={{ flex: 1 }}>
            Editar permisos
            <Typography variant="body2" color="text.secondary">
              Rol: {rol?.descripcion || "Sin seleccionar"}
            </Typography>
          </Box>
          <IconButton
            size="small"
            onClick={cerrarModal}
            disabled={guardando}
            aria-label="Cerrar"
          >
            <CloseOutlinedIcon />
          </IconButton>
        </Stack>
      </DialogTitle>

      <DialogContent sx={modalContentSx}>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <Alert severity="info">
            Los cambios realizados afectarán a todos los usuarios que tengan asignado este rol.
          </Alert>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Chip
              label={`${seleccionados.length} seleccionados`}
              color="primary"
              variant="outlined"
            />
            <Chip
              label={`${cambios.agregados.length} por agregar`}
              color="success"
              variant="outlined"
            />
            <Chip
              label={`${cambios.eliminados.length} por eliminar`}
              color={cambios.eliminados.length ? "warning" : "default"}
              variant="outlined"
            />
          </Stack>
          <PermisosMatriz
            modo="rol"
            catalogo={catalogo}
            modulos={modulos}
            seleccionados={seleccionados}
            onSeleccionadosChange={setSeleccionados}
            permisosBloqueados={
              Number(rol?.id) === 1 || Number(rol?.id) === 11
                ? PERMISOS_PROTEGIDOS
                : []
            }
            disabled={guardando}
          />
        </Stack>
      </DialogContent>

      <DialogActions sx={modalActionsSx}>
        <Button
          variant="outlined"
          onClick={cerrarModal}
          disabled={guardando}
          sx={modalSecondaryButtonSx}
        >
          Cancelar
        </Button>
        <Button
          variant="contained"
          startIcon={<SaveOutlinedIcon />}
          onClick={guardarCambios}
          disabled={guardando || totalCambios === 0}
          sx={modalPrimaryButtonSx}
        >
          {guardando ? "Guardando..." : `Guardar cambios (${totalCambios})`}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PermisosRolModal;
