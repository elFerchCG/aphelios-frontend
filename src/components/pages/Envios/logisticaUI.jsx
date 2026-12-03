import React from "react";
import { Box, Chip, Stack, Tooltip, Typography } from "@mui/material";

// =====================================================================
// Logística en dos partes, en la misma columna "Logística":
//
//  1) ML  -> lo que viene de Mercado Libre (logistic_type):
//            fulfillment = FULL; cualquier otra = ME (Mercado Envíos).
//  2) Nuestro control -> interruptor "Enviar a FULL" de Publicaciones
//            (permitir_full): 1 = va a FULL, 0 = no va a FULL.
//
// Lo que se queda (armado − enviado) se clasifica por la logística de ML:
//  - ML FULL -> "Excedente".
//  - ML ME   -> "Se queda en ME".
// Ojo: es solo cómo se muestra. Al activar la proforma TODO lo que sobra
// se sigue registrando en Control de excedentes (sin cambios en backend).
//
// Compartido por Envíos, Surtido, MRP, Revisión por proforma y Control
// de excedentes.
// =====================================================================

export const infoLogistica = (logisticType, permitirFull) => {
    const tieneMl = Boolean(logisticType);
    const esFulfillment = logisticType === "fulfillment";
    const vaAFull = Number(permitirFull) === 1;
    return {
        tieneMl,
        esFulfillment,
        vaAFull,
        // FULL en ML pero apagado en Publicaciones
        fullDeshabilitado: esFulfillment && !vaAFull,
        // ME en ML pero se manda a FULL
        habilitadoFull: vaAFull && !esFulfillment,
        ml: !tieneMl ? "—" : (esFulfillment ? "FULL" : "ME"),
        logisticaActual: !tieneMl ? "Sin logística" : (esFulfillment ? "FULL" : "Mercado Envíos"),
        control: vaAFull ? "Va a FULL" : "No va a FULL",
        destinoSobrante: esFulfillment ? "Excedente" : "Se queda en ME",
    };
};

// Texto plano (filtros, ordenamiento, exportar): "ML FULL · Va a FULL"
export const textoLogistica = (logisticType, permitirFull) => {
    const info = infoLogistica(logisticType, permitirFull);
    return `ML ${info.ml} · ${info.control}`;
};

export const ayudaLogistica = (info) => {
    const ml = !info.tieneMl
        ? "Sin logística de Mercado Libre."
        : `En Mercado Libre la publicación está en ${info.logisticaActual}.`;
    const control = info.vaAFull
        ? "\"Enviar a FULL\" está encendido en Publicaciones: se envía a FULL."
        : "\"Enviar a FULL\" está apagado en Publicaciones: no se envía a FULL (no entra en retiros ni se escanea).";
    const sobrante = info.esFulfillment
        ? "Lo que se arme y no se envíe es EXCEDENTE."
        : "Lo que se arme y no se envíe se queda en ME (igual se registra en Control de excedentes).";
    return `${ml} ${control} ${sobrante}`;
};

// Chips: [ML FULL] (contorno, viene de ML) + [Va a FULL] (relleno, nuestro control)
export const LogisticaDual = ({ logisticType, permitirFull, direction = "row", conAyuda = true }) => {
    const info = infoLogistica(logisticType, permitirFull);
    const contenido = (
        <Stack
            direction={direction}
            spacing={0.5}
            alignItems={direction === "row" ? "center" : "flex-start"}
            sx={{ height: direction === "row" ? "100%" : "auto", flexWrap: "nowrap" }}
        >
            <Chip
                size="small"
                variant="outlined"
                color={!info.tieneMl ? "default" : (info.esFulfillment ? "success" : "warning")}
                label={
                    <Box component="span" sx={{ display: "inline-flex", alignItems: "baseline", gap: 0.4 }}>
                        <Box component="span" sx={{ fontSize: "0.62rem", fontWeight: 600, opacity: 0.75 }}>ML</Box>
                        <Box component="span" sx={{ fontWeight: 700 }}>{info.ml}</Box>
                    </Box>
                }
                sx={{ bgcolor: "background.paper", height: 22 }}
            />
            <Chip
                size="small"
                color={info.vaAFull ? "success" : "default"}
                label={info.vaAFull ? "→ Va a FULL" : "✕ No va a FULL"}
                sx={{
                    height: 22,
                    fontWeight: 700,
                    ...(info.vaAFull ? {} : { bgcolor: "grey.200", color: "text.secondary" }),
                }}
            />
        </Stack>
    );
    if (!conAyuda) return contenido;
    return (
        <Tooltip arrow title={ayudaLogistica(info)}>
            {contenido}
        </Tooltip>
    );
};

// Leyenda corta para poner arriba de una tabla.
export const LeyendaLogisticaDual = ({ sx }) => (
    <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap sx={sx}>
        <Stack direction="row" spacing={0.5} alignItems="center">
            <Chip size="small" variant="outlined" label="ML" sx={{ height: 20, fontWeight: 700 }} />
            <Typography variant="caption" color="text.secondary">= logística en Mercado Libre</Typography>
        </Stack>
        <Stack direction="row" spacing={0.5} alignItems="center">
            <Chip size="small" color="success" label="→ Va a FULL" sx={{ height: 20, fontWeight: 700 }} />
            <Typography variant="caption" color="text.secondary">= "Enviar a FULL" de Publicaciones</Typography>
        </Stack>
        <Typography variant="caption" color="text.secondary">
            Lo que sobra: ML FULL → Excedente · ML ME → Se queda en ME
        </Typography>
    </Stack>
);
