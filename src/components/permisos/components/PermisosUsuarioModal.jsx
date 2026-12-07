import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import Swal from "sweetalert2";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import PermisosMatriz from "./PermisosMatriz";
import {
  modalTitleSx,
  modalContentSx,
  modalActionsSx,
  modalPrimaryButtonSx,
  modalSecondaryButtonSx,
} from "../../common/modalStyles";
import { handleApiError } from "../../../helpers/apiErrorHandler";

const normalizarExcepciones = (lista = []) =>
  (Array.isArray(lista) ? lista : [])
    .map((item) => ({
      permisoId: Number(item.permisoId ?? item.permiso_id),
      efecto: item.efecto,
    }))
    .filter(
      (item) =>
        Number.isInteger(item.permisoId) &&
        item.permisoId > 0 &&
        ["permitir", "denegar"].includes(item.efecto),
    )
    .sort((a, b) => a.permisoId - b.permisoId);

const mapaExcepciones = (lista) =>
  new Map(lista.map(({ permisoId, efecto }) => [permisoId, efecto]));

const esConfiguracion = (clave = "") =>
  clave === "configuracion.ver" || clave.startsWith("configuracion.");

// Los datos de la base de datos se insertan en HTML de SweetAlert.
// Escaparlos evita que un nombre o una clave se interprete como HTML.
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

const ETIQUETAS = {
  permitir: "Permitido individualmente",
  denegar: "Denegado individualmente",
  heredar: "Heredado del rol / Sin excepción",
};

const construirResumenHtml = ({ usuario, detalleCambios }) => {
  const secciones = [
    {
      titulo: "Permisos concedidos",
      items: detalleCambios.concedidos,
      color: "#2e7d32",
      fondo: "#edf7ed",
    },
    {
      titulo: "Permisos denegados",
      items: detalleCambios.denegados,
      color: "#c62828",
      fondo: "#ffebee",
    },
    {
      titulo: "Restaurados a herencia",
      items: detalleCambios.restaurados,
      color: "#1565c0",
      fondo: "#e3f2fd",
    },
  ];

  const renderSeccion = ({ titulo, items, color, fondo }) => {
    if (!items.length) return "";

    const agrupados = new Map();
    items.forEach((item) => {
      const modulo = item.modulo || "Sin módulo";
      if (!agrupados.has(modulo)) agrupados.set(modulo, []);
      agrupados.get(modulo).push(item);
    });

    const gruposHtml = [...agrupados.entries()]
      .sort(([a], [b]) => a.localeCompare(b, "es"))
      .map(
        ([modulo, permisos]) => `
          <div style="margin:12px 0 6px;font-size:13px;font-weight:700;color:#455a64;">
            ${escaparHtml(modulo)}
          </div>
          ${permisos
            .map(
              (permiso) => `
                <div style="padding:9px 11px;margin-bottom:7px;border:1px solid #e7eaf0;border-radius:8px;background:#fff;">
                  <div style="font-size:13px;font-weight:600;color:#263238;">${escaparHtml(permiso.nombre)}</div>
                  <div style="font-size:11px;color:#607d8b;overflow-wrap:anywhere;">${escaparHtml(permiso.clave)}</div>
                  <div style="font-size:11px;color:#546e7a;margin-top:4px;">
                    ${escaparHtml(ETIQUETAS[permiso.antes])} → ${escaparHtml(ETIQUETAS[permiso.despues])}
                  </div>
                </div>
              `,
            )
            .join("")}
        `,
      )
      .join("");

    return `
      <section style="margin-top:14px;text-align:left;">
        <div style="background:${fondo};color:${color};padding:9px 11px;border-radius:8px;font-size:13px;font-weight:700;">
          ${titulo} (${items.length})
        </div>
        ${gruposHtml}
      </section>
    `;
  };

  return `
    <div style="text-align:left;font-size:14px;">
      <p style="margin:0 0 4px;">Usuario: <strong>${escaparHtml(usuario?.nombre || "Usuario")}</strong></p>
      <p style="margin:0 0 12px;color:#607d8b;">Rol: ${escaparHtml(usuario?.rol || "Sin rol")}</p>
      <p style="margin:0 0 12px;font-size:12px;color:#607d8b;">
        Estos cambios afectan únicamente a este usuario. El rol no se modificará.
      </p>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        <span style="background:#edf7ed;color:#2e7d32;padding:6px 9px;border-radius:7px;font-weight:600;font-size:12px;">+ ${detalleCambios.concedidos.length} concedidos</span>
        <span style="background:#ffebee;color:#c62828;padding:6px 9px;border-radius:7px;font-weight:600;font-size:12px;">− ${detalleCambios.denegados.length} denegados</span>
        <span style="background:#e3f2fd;color:#1565c0;padding:6px 9px;border-radius:7px;font-weight:600;font-size:12px;">↺ ${detalleCambios.restaurados.length} restaurados</span>
      </div>
      <div style="max-height:330px;overflow-y:auto;padding-right:5px;margin-top:8px;">
        ${secciones.map(renderSeccion).join("")}
      </div>
    </div>
  `;
};

const PermisosUsuarioModal = ({
  open,
  onClose,
  onSaved,
  detalleUsuario,
  catalogo = [],
  modulos = [],
}) => {
  const apiUrl =
    process.env.NODE_ENV === "production"
      ? process.env.REACT_APP_API_URL
      : process.env.REACT_APP_API_URL_LOCAL;

  const [excepciones, setExcepciones] = useState([]);
  const [originales, setOriginales] = useState([]);
  const [guardando, setGuardando] = useState(false);

  const usuario = detalleUsuario?.usuario;
  const permisoIdsRol = detalleUsuario?.permisoIdsRol || [];

  useEffect(() => {
    if (!open) return;
    const iniciales = normalizarExcepciones(detalleUsuario?.excepciones);
    setExcepciones(iniciales);
    setOriginales(iniciales);
  }, [open, detalleUsuario]);

  const heredados = useMemo(
    () => new Set(permisoIdsRol.map(Number)),
    [permisoIdsRol],
  );

  const detalleCambios = useMemo(() => {
    const antes = mapaExcepciones(originales);
    const despues = mapaExcepciones(excepciones);
    const porId = new Map(catalogo.map((permiso) => [Number(permiso.id), permiso]));
    const ids = new Set([...antes.keys(), ...despues.keys()]);

    const resultado = { concedidos: [], denegados: [], restaurados: [] };

    for (const id of ids) {
      const previo = antes.get(id) || "heredar";
      const siguiente = despues.get(id) || "heredar";
      if (previo === siguiente) continue;

      const permiso = porId.get(id);
      const item = {
        id,
        nombre: permiso?.nombre || permiso?.clave || `Permiso #${id}`,
        clave: permiso?.clave || `ID ${id}`,
        modulo: permiso?.modulo_nombre || "Sin módulo",
        antes: previo,
        despues: siguiente,
      };

      if (siguiente === "permitir") resultado.concedidos.push(item);
      else if (siguiente === "denegar") resultado.denegados.push(item);
      else resultado.restaurados.push(item);
    }

    return resultado;
  }, [catalogo, originales, excepciones]);

  const cambios =
    detalleCambios.concedidos.length +
    detalleCambios.denegados.length +
    detalleCambios.restaurados.length;

  const resumen = useMemo(() => {
    const excepcionesMapa = mapaExcepciones(excepciones);
    let permitidos = 0;
    let denegados = 0;
    for (const permiso of catalogo) {
      const id = Number(permiso.id);
      const heredado = heredados.has(id);
      const efecto = esConfiguracion(permiso.clave)
        ? undefined
        : excepcionesMapa.get(id);
      if (efecto === "denegar") denegados += 1;
      if (efecto === "permitir" || (heredado && efecto !== "denegar")) {
        permitidos += 1;
      }
    }
    return { permitidos, denegados };
  }, [catalogo, heredados, excepciones]);

  const cerrar = () => {
    if (!guardando) onClose?.();
  };

  const guardar = async () => {
    if (!usuario?.id || !cambios || guardando) return;

    const confirmacion = await Swal.fire({
      title: "Confirmar cambios individuales",
      html: construirResumenHtml({ usuario, detalleCambios }),
      icon: "question",
      width: 660,
      showCancelButton: true,
      confirmButtonText: "Sí, guardar cambios",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#1e88e5",
      reverseButtons: true,
      customClass: { container: "mi-swal" },
    });
    if (!confirmacion.isConfirmed) return;

    try {
      setGuardando(true);
      const token = localStorage.getItem("token");
      const respuesta = await axios.put(
        `${apiUrl}/permisos/usuarios/${usuario.id}`,
        { excepciones: normalizarExcepciones(excepciones) },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      if (!respuesta.data?.ok) {
        throw new Error(
          respuesta.data?.message || "No se pudieron guardar los permisos.",
        );
      }

      onSaved?.(respuesta.data);
      onClose?.();
      await Swal.fire({
        icon: "success",
        title: "Permisos actualizados",
        text: respuesta.data.message || "Los cambios se guardaron correctamente.",
        timer: 1800,
        showConfirmButton: false,
        customClass: { container: "mi-swal" },
      });
    } catch (error) {
      handleApiError(error, {
        defaultMessage: "No fue posible guardar las excepciones individuales.",
      });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={cerrar}
      fullWidth
      maxWidth="lg"
      scroll="paper"
      disableEscapeKeyDown={guardando}
      PaperProps={{ sx: { borderRadius: 3, maxHeight: "90vh" } }}
    >
      <DialogTitle sx={modalTitleSx}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <PersonOutlineIcon sx={{ color: "#1e88e5" }} />
          <Box>
            <Typography variant="h6" fontWeight={700}>
              Editar permisos individuales
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {usuario?.nombre || "Usuario"} · Rol: {usuario?.rol || "Sin rol"}
            </Typography>
          </Box>
        </Stack>
      </DialogTitle>

      <DialogContent sx={modalContentSx}>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Alert severity="info">
            Los permisos del rol se heredan automáticamente. Aquí puedes
            conceder permisos adicionales o restringir permisos heredados.
            Los permisos de Configuración solo se administran por rol.
          </Alert>

          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Chip size="small" label={`Heredados: ${heredados.size}`} />
            <Chip
              size="small"
              color="success"
              variant="outlined"
              label={`Con acceso: ${resumen.permitidos}`}
            />
            <Chip
              size="small"
              color="info"
              variant="outlined"
              label={`Excepciones: ${excepciones.length}`}
            />
            <Chip
              size="small"
              color={cambios ? "warning" : "default"}
              label={`Cambios pendientes: ${cambios}`}
            />
          </Stack>

          <PermisosMatriz
            modo="usuario"
            catalogo={catalogo}
            modulos={modulos}
            permisoIdsRol={permisoIdsRol}
            excepciones={excepciones}
            onExcepcionesChange={setExcepciones}
            disabled={guardando}
          />
        </Stack>
      </DialogContent>

      <DialogActions sx={modalActionsSx}>
        <Button
          onClick={cerrar}
          variant="outlined"
          disabled={guardando}
          sx={modalSecondaryButtonSx}
        >
          Cancelar
        </Button>
        <Button
          onClick={guardar}
          variant="contained"
          disabled={!usuario?.id || !cambios || guardando}
          startIcon={
            guardando ? (
              <CircularProgress size={18} color="inherit" />
            ) : (
              <SaveOutlinedIcon />
            )
          }
          sx={modalPrimaryButtonSx}
        >
          {guardando ? "Guardando..." : `Guardar cambios (${cambios})`}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PermisosUsuarioModal;
