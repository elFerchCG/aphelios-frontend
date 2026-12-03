// [STOCK-VISUAL] Mapas y piezas comunes de la pantalla "Stock compartido".
import React from "react";
import { Chip, Stack, Tooltip, Typography } from "@mui/material";
import dayjs from "dayjs";
import { EstadoChip } from "./uiMulticuenta";

export const RESULTADOS_STOCK = {
  actualizado: { label: "Actualizado", color: "success" },
  simulado: { label: "Simulado", color: "info" },
  sin_cambio: { label: "Sin cambio", color: "default" },
  omitido: { label: "Omitido", color: "warning" },
  error: { label: "Error", color: "error" },
  activado: { label: "Activada", color: "secondary" },
};

// Cómo se sincroniza cada producto (MLMU)
export const TIPOS_PRODUCTO = {
  vinculado: { label: "Principal + Refa", color: "primary", ayuda: "Tiene publicación vinculada en una subcuenta: se escribe el mismo stock en ambas cuentas." },
  principal: { label: "Solo principal", color: "info", ayuda: "Sin vínculo en subcuentas: solo se sincroniza la publicación de la principal con el almacén." },
  full: { label: "Full", color: "default", ayuda: "El stock lo maneja Mercado Libre en su bodega: no se escribe." },
  excluido: { label: "Excluido", color: "warning", ayuda: "sincronizar_stock = 0 en publicaciones: no se toca en ninguna cuenta." },
  no_sincroniza: { label: "No aplica", color: "default", ayuda: "Todas sus publicaciones están cerradas, en revisión o inactivas." },
};

// Estado = el peor resultado de su último registro en cada cuenta
export const ESTADOS_PRODUCTO = {
  error: { label: "Con error", color: "error", ayuda: "El último intento en alguna cuenta falló." },
  simulado: { label: "Simulado", color: "info", ayuda: "En modo simulación: se registró lo que se escribiría." },
  omitido: { label: "Omitido", color: "warning", ayuda: "No se escribió (por ejemplo, ya es Full en ML)." },
  al_dia: { label: "Al día", color: "success", ayuda: "El último registro de cada cuenta quedó actualizado o sin cambio." },
  sin_registro: { label: "Sin registro", color: "default", ayuda: "No hay movimientos en el historial (se guardan 90 días)." },
};

export const MOTIVOS = {
  cron: "Cron (cada 5 min)",
  reserva: "Venta / reserva",
  notificacion: "Notificación ML",
  manual: "Manual",
};

export const fecha = (v) => (v ? dayjs(v).format("DD/MM/YYYY HH:mm:ss") : "");
export const num = (v) => (v == null ? "—" : Number(v).toLocaleString("es-MX"));
export const linkMl = (id) => (id ? `https://articulo.mercadolibre.com.mx/${String(id).replace(/^MLM/, "MLM-")}` : null);

export const ChipMapa = ({ valor, mapa }) => {
  const e = mapa[valor];
  if (!e) return <EstadoChip valor={valor} mapa={mapa} />;
  return (
    <Tooltip arrow title={e.ayuda || ""}>
      <Chip size="small" label={e.label} color={e.color} sx={{ fontWeight: 600 }} />
    </Tooltip>
  );
};

/** Último stock visto en ML en una cuenta (de su último registro). */
export const StockVisto = ({ dato }) => {
  if (!dato) return <Typography variant="caption" color="text.secondary">—</Typography>;
  const visto = dato.stock_escrito ?? dato.stock_ml_antes;
  return (
    <Tooltip arrow title={`${RESULTADOS_STOCK[dato.resultado]?.label || dato.resultado} · ${fecha(dato.created_at)}${dato.error ? ` · ${dato.error}` : ""}`}>
      <Stack direction="row" gap={0.75} alignItems="center" sx={{ height: "100%" }}>
        <Typography variant="body2" sx={{ fontWeight: 700, minWidth: 18 }}>{visto ?? "—"}</Typography>
        <EstadoChip valor={dato.resultado} mapa={RESULTADOS_STOCK} />
      </Stack>
    </Tooltip>
  );
};

/** "6 exist. − 1 ventas − 1 bodega = 4" */
export const Desglose = ({ fila, compacto = false }) => {
  if (fila?.existencias == null) return <Typography variant="caption" color="text.secondary">Sin desglose</Typography>;
  const partes = [
    `${num(fila.existencias)} exist.`,
    Number(fila.reservado_ml) ? `− ${num(fila.reservado_ml)} ventas` : null,
    Number(fila.reservado_bodega) ? `− ${num(fila.reservado_bodega)} bodega` : null,
  ].filter(Boolean);
  return (
    <Typography variant="caption" sx={{ color: "text.secondary", whiteSpace: compacto ? "nowrap" : "normal" }}>
      {partes.join(" ")}
    </Typography>
  );
};
