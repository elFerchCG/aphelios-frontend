// [STOCK-VISUAL] Detalle de un producto (MLMU): cómo se calcula su disponible, dónde se escribe
// (principal y subcuentas), el último stock visto en cada cuenta y su historial completo.
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  Drawer,
  IconButton,
  LinearProgress,
  Link,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import Swal from "sweetalert2";
import CloseIcon from "@mui/icons-material/Close";
import SyncAltOutlinedIcon from "@mui/icons-material/SyncAltOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import CalculateOutlinedIcon from "@mui/icons-material/CalculateOutlined";

import { mcGet, mcPost, mensajeError } from "./multicuentaApi";
import { botonSx, SectionCard, CuentaChip, EstadoChip } from "./uiMulticuenta";
import { TIPOS_PRODUCTO, ESTADOS_PRODUCTO, ChipMapa, StockVisto, num, linkMl, fecha } from "./stockComun";
import StockHistorial from "./StockHistorial";

const ESTADO_ML = {
  active: { label: "Activa", color: "success" },
  paused: { label: "Pausada", color: "warning" },
  closed: { label: "Cerrada", color: "default" },
  under_review: { label: "En revisión", color: "error" },
  inactive: { label: "Inactiva", color: "default" },
};

const Paso = ({ etiqueta, valor, signo, color, ayuda }) => (
  <Tooltip arrow title={ayuda}>
    <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2, minWidth: 120, flex: 1, textAlign: "center" }}>
      <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.5 }}>
        {etiqueta}
      </Typography>
      <Typography variant="h6" sx={{ fontWeight: 700, color }}>
        {signo}
        {num(valor)}
      </Typography>
    </Paper>
  </Tooltip>
);

const LinkMlm = ({ id }) =>
  id ? (
    <Link href={linkMl(id)} target="_blank" rel="noopener noreferrer" sx={{ fontWeight: 600 }}>
      {id}
    </Link>
  ) : (
    "—"
  );

const StockProductoDetalle = ({ base, onCerrar, cuentas = [], alSincronizar }) => {
  const [d, setD] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [trabajando, setTrabajando] = useState(false);
  const [recarga, setRecarga] = useState(0);

  const cargar = useCallback(async () => {
    if (!base) return;
    setCargando(true);
    try {
      setD(await mcGet(`/stock/productos/${base}`));
    } catch (e) {
      Swal.fire("Error", await mensajeError(e, "No se pudo cargar el producto."), "error");
    } finally {
      setCargando(false);
    }
  }, [base]);

  useEffect(() => {
    setD(null);
    cargar();
  }, [cargar]);

  const sincronizar = async () => {
    setTrabajando(true);
    try {
      const r = await mcPost("/stock/sincronizar", { productoIds: [d.base] });
      const x = r.resultado || {};
      Swal.fire({
        icon: x.error ? "warning" : "success",
        title: "Sincronizado",
        html: r.en_curso ? x.error : `Modo <b>${x.modo}</b> · actualizados ${x.actualizado || 0} · simulados ${x.simulado || 0} · sin cambio ${x.sin_cambio || 0} · omitidos ${x.omitido || 0} · errores ${x.error || 0}`,
      });
      await cargar();
      setRecarga((n) => n + 1);
      alSincronizar?.();
    } catch (e) {
      Swal.fire("Error", await mensajeError(e), "error");
    } finally {
      setTrabajando(false);
    }
  };

  const principal = cuentas.find((c) => c.tipo === "principal");
  const base0 = d?.opciones?.[0];
  const ultimoDe = (cuentaId) => (d?.ultimos || []).find((u) => String(u.cuenta_ml_id) === String(cuentaId));
  const sincroniza = d && ["vinculado", "principal"].includes(d.tipo);

  return (
    <Drawer anchor="right" open={Boolean(base)} onClose={onCerrar} PaperProps={{ sx: { width: { xs: "100%", md: "min(1150px, 92vw)" }, bgcolor: "#f5f7fa" } }}>
      <Box sx={{ p: { xs: 1, sm: 2 }, display: "flex", flexDirection: "column", gap: 2.5 }}>
        {/* Encabezado */}
        <Paper elevation={2} sx={{ p: 1.5, borderRadius: 3, display: "flex", gap: 1.5, alignItems: "center" }}>
          <Avatar variant="rounded" src={base0?.thumbnail || undefined} sx={{ width: 56, height: 56, bgcolor: "#fff", border: "1px solid #e0e0e0" }}>
            <Inventory2OutlinedIcon color="disabled" />
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.3 }}>
              {base0?.title || (cargando ? "Cargando…" : `Producto ${base}`)}
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center" sx={{ mt: 0.5 }}>
              {d?.mlmu && <Chip size="small" label={d.mlmu} sx={{ fontWeight: 700, bgcolor: "#e3f2fd", color: "primary.main" }} />}
              {base0?.sku && <Chip size="small" variant="outlined" label={`SKU ${base0.sku}`} />}
              {base0?.inventory_id && <Chip size="small" variant="outlined" label={`inventory_id ${base0.inventory_id}`} />}
              {d && <Chip size="small" variant="outlined" label={`Base ${d.base}`} />}
              {d && <ChipMapa valor={d.tipo} mapa={TIPOS_PRODUCTO} />}
              {d && <ChipMapa valor={d.estado} mapa={ESTADOS_PRODUCTO} />}
            </Stack>
          </Box>
          <Tooltip arrow title={sincroniza ? "Recalcula y escribe (o simula) el stock de este producto en todas sus cuentas" : "Este producto no se sincroniza"}>
            <span>
              <Button variant="outlined" size="small" startIcon={<SyncAltOutlinedIcon />} onClick={sincronizar} disabled={!sincroniza || trabajando} sx={botonSx}>
                Sincronizar ahora
              </Button>
            </span>
          </Tooltip>
          <IconButton onClick={onCerrar}>
            <CloseIcon />
          </IconButton>
        </Paper>
        {(cargando || trabajando) && <LinearProgress />}

        {d && (
          <>
            {!sincroniza && <Alert severity="info">{TIPOS_PRODUCTO[d.tipo]?.ayuda}</Alert>}

            {/* Cálculo */}
            <SectionCard
              icon={CalculateOutlinedIcon}
              title="Cómo se calcula el disponible (ahora)"
              subtitle="Se suman todas las opciones de venta del MLMU. Es el número que se escribe en Mercado Libre."
            >
              <Stack direction="row" flexWrap="wrap" gap={1.5} alignItems="stretch">
                <Paso etiqueta="Existencias" valor={d.calculo?.existencias} color="text.primary" ayuda="Piezas en localidades activas y disponibles del almacén" />
                <Paso etiqueta="Ventas reservadas" valor={d.calculo?.reservado_ml} signo="− " color="warning.main" ayuda="Ventas ML con reserva que aún no tienen orden de bodega" />
                <Paso etiqueta="Órdenes de bodega" valor={d.calculo?.reservado_bodega} signo="− " color="warning.main" ayuda="Salidas y transferencias abiertas o confirmadas (retiros a Full, ventas procesándose…)" />
                <Paso etiqueta="Disponible" valor={d.calculo?.disponible} signo="= " color="primary.main" ayuda="Nunca menor a 0" />
              </Stack>
              {(d.calculo?.opciones || []).length > 1 && (
                <Table size="small" sx={{ mt: 1.5 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>Opción (MLM)</TableCell>
                      <TableCell>producto_id</TableCell>
                      <TableCell align="right">Existencias</TableCell>
                      <TableCell align="right">Ventas reservadas</TableCell>
                      <TableCell align="right">Órdenes de bodega</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {d.calculo.opciones.map((o) => (
                      <TableRow key={o.producto_id}>
                        <TableCell><LinkMlm id={o.item_id} /></TableCell>
                        <TableCell>{o.producto_id}{Number(o.producto_id) === d.base ? " (base)" : ""}</TableCell>
                        <TableCell align="right">{num(o.existencias)}</TableCell>
                        <TableCell align="right">{num(o.reservado_ml)}</TableCell>
                        <TableCell align="right">{num(o.reservado_bodega)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </SectionCard>

            {/* Dónde se escribe */}
            <SectionCard
              icon={StorefrontOutlinedIcon}
              title="Publicaciones y último stock visto en Mercado Libre"
              subtitle="Se escribe en una publicación por MLMU y cuenta; Mercado Libre lo replica a sus demás opciones (Clásica / Premium)."
            >
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Cuenta</TableCell>
                    <TableCell>MLM</TableCell>
                    <TableCell>MLMU</TableCell>
                    <TableCell>Estado ML</TableCell>
                    <TableCell>Logística</TableCell>
                    <TableCell>Último stock visto</TableCell>
                    <TableCell>Fecha</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {d.opciones.map((o, i) => {
                    const u = ultimoDe(principal?.id);
                    const escrita = u && String(u.item_id) === String(o.item_id);
                    return (
                      <TableRow key={`p${o.producto_id}`}>
                        <TableCell>{i === 0 && <CuentaChip nombre={principal?.nombre || "Principal"} principal />}</TableCell>
                        <TableCell><LinkMlm id={o.item_id} /></TableCell>
                        <TableCell>{d.mlmu || "—"}</TableCell>
                        <TableCell><EstadoChip valor={o.status} mapa={ESTADO_ML} /></TableCell>
                        <TableCell>{o.logistic_type === "fulfillment" ? "Full" : o.logistic_type || "—"}</TableCell>
                        <TableCell>{escrita || (i === 0 && u) ? <StockVisto dato={u} /> : <Typography variant="caption" color="text.secondary">Lo replica ML</Typography>}</TableCell>
                        <TableCell>{escrita || (i === 0 && u) ? fecha(u?.created_at) : ""}</TableCell>
                      </TableRow>
                    );
                  })}
                  {d.subcuentas.map((s) => {
                    const u = ultimoDe(s.cuenta_ml_id);
                    return (
                      <TableRow key={`s${s.cuenta_ml_id}${s.item_id}`} sx={{ bgcolor: s.estado === "vinculado" && Number(s.activo) ? undefined : "#fafafa" }}>
                        <TableCell><CuentaChip nombre={s.cuenta} /></TableCell>
                        <TableCell><LinkMlm id={s.item_id} /></TableCell>
                        <TableCell>{s.user_product_id || "—"}</TableCell>
                        <TableCell>
                          <Stack direction="row" gap={0.5} flexWrap="wrap">
                            <EstadoChip valor={s.status_ml} mapa={ESTADO_ML} />
                            {!Number(s.activo) && <Chip size="small" label="Vínculo apagado" color="warning" sx={{ fontWeight: 600 }} />}
                            {s.estado !== "vinculado" && <Chip size="small" label={s.estado} sx={{ fontWeight: 600 }} />}
                          </Stack>
                        </TableCell>
                        <TableCell>{s.logistic_type === "fulfillment" ? "Full" : s.logistic_type || "—"}</TableCell>
                        <TableCell><StockVisto dato={u} /></TableCell>
                        <TableCell>{fecha(u?.created_at)}</TableCell>
                      </TableRow>
                    );
                  })}
                  {!d.subcuentas.length && (
                    <TableRow>
                      <TableCell colSpan={7}>
                        <Typography variant="caption" color="text.secondary">Sin publicaciones vinculadas en subcuentas.</Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </SectionCard>

            <Divider />
            <StockHistorial cuentas={cuentas} productoId={d.base} alturaGrid={460} recarga={recarga} />
          </>
        )}
      </Box>
    </Drawer>
  );
};

export default StockProductoDetalle;
