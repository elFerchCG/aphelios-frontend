import React, { useEffect, useState } from "react";
import axios from "axios";

import {
  Alert,
  Avatar,
  CircularProgress,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";

import OpenInNewOutlinedIcon from "@mui/icons-material/OpenInNewOutlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import LinkOutlinedIcon from "@mui/icons-material/LinkOutlined";

import {
  modalTitleSx,
  modalContentSx,
  modalActionsSx,
  modalSecondaryButtonSx,
} from "../../../common/modalStyles";

const apiUrl =
  process.env.NODE_ENV === "production"
    ? process.env.REACT_APP_API_URL
    : process.env.REACT_APP_API_URL_LOCAL;

// =====================================================
// HELPERS
// =====================================================

const formatMoney = (value) => {
  if (
    value === null ||
    value === undefined
  ) {
    return "—";
  }

  return `$${Number(
    value,
  ).toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const getStatusLabel = (status) => {
  switch (status) {
    case "active":
      return "Activo";

    case "paused":
      return "Pausado";

    case "under_review":
      return "En revisión";

    case "closed":
      return "Cerrado";

    default:
      return status || "Sin estado";
  }
};

const getStatusColor = (status) => {
  switch (status) {
    case "active":
      return "success";

    case "paused":
      return "warning";

    case "under_review":
      return "info";

    default:
      return "default";
  }
};

const getNombreCuenta = (relacion) => {
  return (
    relacion?.cuenta
      ?.cuenta_ecommerce_nombre ||
    relacion?.cuenta?.nombre ||
    "Mercado Libre"
  );
};

// =====================================================
// COMPONENTE
// =====================================================

// Clasificación visual basada exclusivamente en datos recibidos.
const getTipoVinculacion = (item) => {
  const conocido = typeof item?.catalog_listing === "boolean" ||
    item?.catalog_listing === 0 || item?.catalog_listing === 1;
  if (!conocido || !Array.isArray(item?.item_relations)) {
    return { titulo: "Vinculación no disponible", descripcion: "No hay datos suficientes para determinar las relaciones de esta publicación.", color: "default", fondo: "action.hover", borde: "divider" };
  }
  const vinculada = item.item_relations.length > 0;
  if (Boolean(item.catalog_listing)) {
    return {
      titulo: vinculada ? "Publicación de catálogo vinculada" : "Publicación de catálogo sin vínculos registrados",
      descripcion: vinculada ? "Esta publicación de catálogo está enlazada con otra publicación." : "Es una publicación de catálogo y no tiene otras publicaciones relacionadas registradas.",
      color: "info", fondo: "rgba(33, 150, 243, 0.055)", borde: "rgba(33, 150, 243, 0.25)",
    };
  }
  return vinculada
    ? { titulo: "Publicación tradicional vinculada", descripcion: "Esta publicación tradicional está enlazada con otra publicación.", color: "success", fondo: "rgba(46, 160, 105, 0.055)", borde: "rgba(46, 160, 105, 0.25)" }
    : { titulo: "Publicación tradicional independiente", descripcion: "Esta publicación tradicional no tiene otras publicaciones relacionadas registradas.", color: "default", fondo: "action.hover", borde: "divider" };
};

const SeleccionarPublicacionModal = ({
  open,
  onClose,
  producto,
}) => {
  // El listado no incluye catalog_listing ni item_relations.
  // Recuperamos el detalle al abrir el selector, sin cambiar el
  // endpoint del listado ni el comportamiento de la tabla.
  const [detalle, setDetalle] = useState(null);
  const [loadingDetalle, setLoadingDetalle] = useState(false);
  const [errorDetalle, setErrorDetalle] = useState("");

  useEffect(() => {
    if (!open || !producto?.id) {
      setDetalle(null);
      setErrorDetalle("");
      return;
    }

    let vigente = true;
    const controller = new AbortController();

    const cargarDetalle = async () => {
      setLoadingDetalle(true);
      setDetalle(null);
      setErrorDetalle("");

      try {
        const token = localStorage.getItem("token");
        const response = await axios.get(
          `${apiUrl}/productosAphelios/${producto.id}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          },
        );
        if (vigente) setDetalle(response.data);
      } catch (error) {
        if (vigente && error.code !== "ERR_CANCELED") {
          console.error("Error al cargar publicaciones:", error);
          setErrorDetalle("No se pudieron cargar los datos adicionales de las publicaciones.");
        }
      } finally {
        if (vigente) setLoadingDetalle(false);
      }
    };

    cargarDetalle();
    return () => {
      vigente = false;
      controller.abort();
    };
  }, [open, producto?.id]);

  const relaciones = Array.isArray(detalle?.mercado_libre)
    ? detalle.mercado_libre
    : Array.isArray(producto?.mercado_libre)
      ? producto.mercado_libre
      : [];

  const itemsPorCuenta = new Map();
  for (const relacion of relaciones) {
    for (const item of Array.isArray(relacion?.items) ? relacion.items : []) {
      itemsPorCuenta.set(`${relacion?.cuenta?.cuenta_ml_id}:${item.item_id}`, item);
    }
  }

  // =====================================================
  // TOTAL PUBLICACIONES
  // =====================================================

  const totalPublicaciones =
    relaciones.reduce(
      (total, relacion) => {
        const items =
          Array.isArray(
            relacion?.items,
          )
            ? relacion.items
            : [];

        return total + items.length;
      },
      0,
    );

  // =====================================================
  // TOTAL CUENTAS
  // =====================================================

  const cuentasUnicas =
    new Set(
      relaciones
        .map(
          (relacion) =>
            relacion?.cuenta
              ?.cuenta_ml_id,
        )
        .filter(Boolean),
    );

  const totalCuentas =
    cuentasUnicas.size;

  // =====================================================
  // ABRIR PUBLICACIÓN
  // =====================================================

  const handleAbrirPublicacion = (
    item,
  ) => {
    if (!item?.permalink) {
      return;
    }

    window.open(
      item.permalink,
      "_blank",
      "noopener,noreferrer",
    );
  };

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
    >
      {/* =================================================
          HEADER
      ================================================= */}

      <DialogTitle
        sx={modalTitleSx}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
          }}
        >
          <StorefrontOutlinedIcon
            color="primary"
          />

          <Box>
            <Typography
              variant="h6"
              fontWeight={600}
            >
              Seleccionar publicación
            </Typography>

            <Typography
              variant="body2"
              color="text.secondary"
            >
              {producto?.sku ||
                "Producto"}
            </Typography>
          </Box>
        </Box>
      </DialogTitle>

      {/* =================================================
          CONTENIDO
      ================================================= */}

      <DialogContent
        sx={{
          ...modalContentSx,

          paddingTop:
            "20px !important",
        }}
      >
        {/* =================================================
            PRODUCTO
        ================================================= */}

        <Box
          sx={{
            mb: 3,
          }}
        >
          <Typography
            variant="body1"
            fontWeight={600}
          >
            {producto?.nombre ||
              "Producto"}
          </Typography>

          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            flexWrap="wrap"
            sx={{
              mt: 1.5,
            }}
          >
            <Chip
              icon={
                <StorefrontOutlinedIcon />
              }
              label={`${totalPublicaciones} ${
                totalPublicaciones === 1
                  ? "publicación"
                  : "publicaciones"
              }`}
              size="small"
              variant="outlined"
            />

            <Chip
              icon={
                <AccountTreeOutlinedIcon />
              }
              label={`${relaciones.length} ${
                relaciones.length === 1
                  ? "relación"
                  : "relaciones"
              }`}
              size="small"
              variant="outlined"
            />

            <Chip
              label={`${totalCuentas} ${
                totalCuentas === 1
                  ? "cuenta"
                  : "cuentas"
              }`}
              size="small"
              color="primary"
              variant="outlined"
            />
          </Stack>

          <Typography
            variant="body2"
            color="text.secondary"
            sx={{
              mt: 1.5,
            }}
          >
            Este Producto Aphelios
            tiene varias publicaciones.
            Están agrupadas por cuenta
            y User Product para que
            puedas identificar de dónde
            proviene cada una.
          </Typography>
        </Box>

        {/* =================================================
            RELACIONES / CUENTAS
        ================================================= */}

        {loadingDetalle && (
          <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
            <CircularProgress size={18} />
            <Typography variant="body2" color="text.secondary">
              Consultando tipos y relaciones de publicaciones…
            </Typography>
          </Stack>
        )}
        {errorDetalle && <Alert severity="warning" sx={{ mb: 2 }}>{errorDetalle}</Alert>}

        <Stack spacing={3}>
          {relaciones.map(
            (relacion) => {
              const items =
                Array.isArray(
                  relacion?.items,
                )
                  ? relacion.items
                  : [];

              const nombreCuenta =
                getNombreCuenta(
                  relacion,
                );

              const mlmu =
                relacion
                  ?.user_product
                  ?.user_product_id ||
                "Sin MLMU";

              const family =
                relacion?.familia
                  ?.family_id ||
                "Sin Family";

              return (
                <Box
                  key={
                    relacion.relacion_id
                  }
                >
                  {/* =====================================
                      ENCABEZADO RELACIÓN
                  ===================================== */}

                  <Paper
                    variant="outlined"
                    sx={{
                      p: 2,

                      mb: 1.5,

                      bgcolor:
                        "action.hover",
                    }}
                  >
                    <Stack
                      direction={{
                        xs: "column",
                        sm: "row",
                      }}
                      justifyContent="space-between"
                      alignItems={{
                        xs: "flex-start",
                        sm: "center",
                      }}
                      spacing={2}
                    >
                      <Box>
                        <Stack
                          direction="row"
                          spacing={1}
                          alignItems="center"
                        >
                          <StorefrontOutlinedIcon
                            color="primary"
                            fontSize="small"
                          />

                          <Typography
                            fontWeight={700}
                          >
                            {nombreCuenta}
                          </Typography>
                        </Stack>

                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{
                            mt: 0.75,
                          }}
                        >
                          User Product:{" "}
                          <strong>
                            {mlmu}
                          </strong>
                        </Typography>

                        <Typography
                          variant="body2"
                          color="text.secondary"
                        >
                          Family:{" "}
                          <strong>
                            {family}
                          </strong>
                        </Typography>
                      </Box>

                      <Chip
                        label={`${items.length} ${
                          items.length === 1
                            ? "publicación"
                            : "publicaciones"
                        }`}
                        size="small"
                        color="primary"
                        variant="outlined"
                      />
                    </Stack>
                  </Paper>

                  {/* =====================================
                      PUBLICACIONES DE LA RELACIÓN
                  ===================================== */}

                  <Stack spacing={1.5}>
                    {items.map(
                      (item) => (
                        <Paper
                          key={
                            item.id ||
                            item.item_id
                          }
                          variant="outlined"
                          sx={{
                            p: 2,

                            borderRadius: 2,

                            transition:
                              "border-color 0.15s ease, box-shadow 0.15s ease",

                            "&:hover": {
                              borderColor:
                                "primary.main",

                              boxShadow: 1,
                            },
                          }}
                        >
                          <Box
                            sx={{
                              display:
                                "flex",

                              alignItems:
                                "center",

                              gap: 2,
                            }}
                          >
                            {/* =========================
                                IMAGEN
                            ========================= */}

                            <Avatar
                              src={
                                item.thumbnail_url ||
                                relacion
                                  ?.user_product
                                  ?.thumbnail_url
                              }
                              variant="rounded"
                              sx={{
                                width: 72,
                                height: 72,

                                flexShrink: 0,
                              }}
                            />

                            {/* =========================
                                INFORMACIÓN
                            ========================= */}

                            <Box
                              sx={{
                                flex: 1,
                                minWidth: 0,
                              }}
                            >
                              <Box
                                sx={{
                                  display:
                                    "flex",

                                  alignItems:
                                    "center",

                                  gap: 1,

                                  flexWrap:
                                    "wrap",
                                }}
                              >
                                <Typography
                                  fontWeight={
                                    600
                                  }
                                >
                                  {
                                    item.item_id
                                  }
                                </Typography>

                                {typeof item.catalog_listing === "boolean" ||
                                item.catalog_listing === 0 || item.catalog_listing === 1 ? (
                                  <Chip
                                    label={Boolean(item.catalog_listing) ? "Catálogo" : "Tradicional"}
                                    color={Boolean(item.catalog_listing) ? "info" : "default"}
                                    size="small"
                                    variant="outlined"
                                  />
                                ) : null}

                                <Chip
                                  label={getStatusLabel(
                                    item.status,
                                  )}
                                  color={getStatusColor(
                                    item.status,
                                  )}
                                  size="small"
                                  variant="outlined"
                                />
                              </Box>

                              <Tooltip
                                title={
                                  item.title ||
                                  ""
                                }
                                arrow
                              >
                                <Typography
                                  variant="body2"
                                  color="text.secondary"
                                  noWrap
                                  sx={{
                                    mt: 0.5,
                                  }}
                                >
                                  {item.title ||
                                    "Sin título"}
                                </Typography>
                              </Tooltip>

                              <Stack
                                direction="row"
                                spacing={1}
                                useFlexGap
                                flexWrap="wrap"
                                sx={{
                                  mt: 1,
                                }}
                              >
                                <Typography
                                  variant="body2"
                                  fontWeight={
                                    600
                                  }
                                >
                                  {formatMoney(
                                    item.price,
                                  )}
                                </Typography>

                                <Typography
                                  variant="body2"
                                  color="text.secondary"
                                >
                                  Stock:{" "}
                                  {item.available_quantity ??
                                    0}
                                </Typography>
                              </Stack>

                              <Box
                                sx={{
                                  mt: 1.5,
                                  px: 1.5,
                                  py: 1.25,
                                  borderRadius: 1.5,
                                  border: "1px solid",
                                  borderColor: getTipoVinculacion(item).borde,
                                  bgcolor: getTipoVinculacion(item).fondo,
                                }}
                              >
                                <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                                  <LinkOutlinedIcon fontSize="small" color="action" />
                                  <Typography variant="body2" fontWeight={700}>
                                    {getTipoVinculacion(item).titulo}
                                  </Typography>
                                  <Chip size="small" variant="outlined" color={getTipoVinculacion(item).color}
                                    label={Array.isArray(item.item_relations) && item.item_relations.length > 0
                                      ? `${item.item_relations.length} vínculo${item.item_relations.length === 1 ? "" : "s"}`
                                      : "Sin vínculos"} />
                                </Stack>
                                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                                  {getTipoVinculacion(item).descripcion}
                                </Typography>
                              </Box>

                              {Array.isArray(item.item_relations) && item.item_relations.length > 0 && (
                                <Box sx={{ mt: 1.25 }}>
                                  <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.5 }}>
                                    <LinkOutlinedIcon fontSize="small" color="action" />
                                    <Typography variant="caption" fontWeight={700}>
                                      Publicaciones relacionadas ({item.item_relations.length})
                                    </Typography>
                                  </Stack>
                                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                                    {item.item_relations.map((vinculo, indice) => {
                                      const relacionado = itemsPorCuenta.get(
                                        `${relacion?.cuenta?.cuenta_ml_id}:${vinculo.id}`,
                                      );
                                      const etiqueta = vinculo.stock_relation == null
                                        ? vinculo.id
                                        : `${vinculo.id} · Stock relación: ${vinculo.stock_relation}`;
                                      return (
                                        <Tooltip
                                          key={`${vinculo.id}-${vinculo.variation_id ?? ""}-${indice}`}
                                          title={relacionado?.permalink ? "Abrir publicación relacionada" : "Publicación relacionada"}
                                        >
                                          <Chip
                                            size="small"
                                            variant="outlined"
                                            label={etiqueta}
                                            clickable={Boolean(relacionado?.permalink)}
                                            onClick={relacionado?.permalink
                                              ? () => handleAbrirPublicacion(relacionado)
                                              : undefined}
                                          />
                                        </Tooltip>
                                      );
                                    })}
                                  </Stack>
                                </Box>
                              )}
                            </Box>

                            {/* =========================
                                SEPARADOR
                            ========================= */}

                            <Divider
                              orientation="vertical"
                              flexItem
                            />

                            {/* =========================
                                ABRIR ML
                            ========================= */}

                            <Tooltip title="Abrir en Mercado Libre">
                              <IconButton
                                color="primary"
                                onClick={() =>
                                  handleAbrirPublicacion(
                                    item,
                                  )
                                }
                              >
                                <OpenInNewOutlinedIcon />
                              </IconButton>
                            </Tooltip>
                          </Box>
                        </Paper>
                      ),
                    )}
                  </Stack>
                </Box>
              );
            },
          )}
        </Stack>
      </DialogContent>

      {/* =================================================
          ACCIONES
      ================================================= */}

      <DialogActions
        sx={modalActionsSx}
      >
        <Button
          variant="outlined"
          onClick={onClose}
          sx={
            modalSecondaryButtonSx
          }
        >
          Cerrar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SeleccionarPublicacionModal;