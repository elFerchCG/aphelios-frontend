import { useState, useEffect, useCallback, useRef } from "react";

import {
  obtenerResumenMRP,
  obtenerNecesidadesMRP,
  obtenerProveedoresMRP,
  obtenerDetalleProductoMRP,
  actualizarCaminoYTotalMRP,
  obtenerUltimaActualizacionML,
  iniciarActualizacionStocksML,
  obtenerEstadoJobMRP,
  obtenerJobsActivosStocksML,
} from "../services/mrpNuevoService";

const FILTROS_INICIALES = {
  pagina: 1,
  limite: 25,
  busqueda: "",
  proveedorId: "",
  prioridad: "",
  configuracion: "",
  soloNecesidades: false,
};

const PAGINACION_INICIAL = {
  pagina: 1,
  limite: 25,
  total: 0,
  totalPaginas: 0,
};

const obtenerMensajeError = (error, mensajeDefault) =>
  error?.response?.data?.message ||
  error?.response?.data?.mensaje ||
  mensajeDefault;

export default function useMrpNuevo() {
  // ======================================================
  // ESTADOS PRINCIPALES
  // ======================================================

  const [resumen, setResumen] = useState(null);
  const [productos, setProductos] = useState([]);
  const [proveedores, setProveedores] = useState([]);

  const [filtros, setFiltros] = useState(FILTROS_INICIALES);

  const [paginacion, setPaginacion] = useState(PAGINACION_INICIAL);

  const [busquedaDebounced, setBusquedaDebounced] = useState("");

  const [revision, setRevision] = useState(0);

  // ======================================================
  // ESTADOS DE CARGA
  // ======================================================

  const [loadingResumen, setLoadingResumen] = useState(true);
  const [loadingProductos, setLoadingProductos] = useState(true);
  const [loadingProveedores, setLoadingProveedores] = useState(true);
  const [loadingDetalle, setLoadingDetalle] = useState(false);

  // ======================================================
  // ESTADOS DE ERRORES
  // ======================================================

  const [errorResumen, setErrorResumen] = useState(null);
  const [errorProductos, setErrorProductos] = useState(null);
  const [errorProveedores, setErrorProveedores] = useState(null);
  const [errorDetalle, setErrorDetalle] = useState(null);

  // ======================================================
  // OPERACIONES DEL MRP ACTUAL
  // ======================================================

  const [loadingRecalculo, setLoadingRecalculo] = useState(false);
  const [errorRecalculo, setErrorRecalculo] = useState(null);
  const [resultadoRecalculo, setResultadoRecalculo] = useState(null);

  const recalculoEnCurso = useRef(false);

  // ======================================================
  // DETALLE DEL PRODUCTO
  // ======================================================

  const [productoId, setProductoId] = useState(null);
  const [detalleProducto, setDetalleProducto] = useState(null);

  // ======================================================
  // DEBOUNCE DEL BUSCADOR
  // ======================================================

  useEffect(() => {
    const timeout = setTimeout(() => {
      setBusquedaDebounced(filtros.busqueda.trim());
    }, 400);

    return () => clearTimeout(timeout);
  }, [filtros.busqueda]);

  // ======================================================
  // OBTENER RESUMEN GENERAL
  // ======================================================

  useEffect(() => {
    const controller = new AbortController();

    const cargarResumen = async () => {
      setLoadingResumen(true);
      setErrorResumen(null);

      try {
        const data = await obtenerResumenMRP(controller.signal);

        if (!controller.signal.aborted) {
          setResumen(data);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setErrorResumen(
            obtenerMensajeError(
              error,
              "No fue posible obtener el resumen del MRP.",
            ),
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingResumen(false);
        }
      }
    };

    cargarResumen();

    return () => controller.abort();
  }, [revision]);

  // ======================================================
  // OBTENER CATÁLOGO DE PROVEEDORES
  // ======================================================

  useEffect(() => {
    const controller = new AbortController();

    const cargarProveedores = async () => {
      setLoadingProveedores(true);
      setErrorProveedores(null);

      try {
        const data = await obtenerProveedoresMRP(controller.signal);

        if (!controller.signal.aborted) {
          setProveedores(data);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setErrorProveedores(
            obtenerMensajeError(
              error,
              "No fue posible obtener los proveedores.",
            ),
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingProveedores(false);
        }
      }
    };

    cargarProveedores();

    return () => controller.abort();
  }, [revision]);

  // ======================================================
  // OBTENER LISTADO DE NECESIDADES
  // ======================================================

  const {
    pagina,
    limite,
    busqueda,
    proveedorId,
    prioridad,
    configuracion,
    soloNecesidades,
  } = filtros;

  useEffect(() => {
    const controller = new AbortController();

    // Esperar a que el usuario termine de escribir.
    if (busqueda.trim() !== busquedaDebounced) {
      setLoadingProductos(true);

      return () => controller.abort();
    }

    const cargarProductos = async () => {
      setLoadingProductos(true);
      setErrorProductos(null);

      try {
        const resultado = await obtenerNecesidadesMRP(
          {
            pagina,
            limite,
            busqueda: busquedaDebounced,
            proveedorId,
            prioridad,
            configuracion,
            soloNecesidades,
          },
          controller.signal,
        );

        if (!controller.signal.aborted) {
          setProductos(resultado.data);
          setPaginacion(resultado.paginacion);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setProductos([]);

          setErrorProductos(
            obtenerMensajeError(
              error,
              "No fue posible obtener las necesidades del MRP.",
            ),
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingProductos(false);
        }
      }
    };

    cargarProductos();

    return () => controller.abort();
  }, [
    pagina,
    limite,
    busqueda,
    busquedaDebounced,
    proveedorId,
    prioridad,
    configuracion,
    soloNecesidades,
    revision,
  ]);

  // ======================================================
  // OBTENER DETALLE DE UN PRODUCTO
  // ======================================================

  useEffect(() => {
    if (productoId === null) {
      setDetalleProducto(null);
      setLoadingDetalle(false);
      setErrorDetalle(null);

      return;
    }

    const controller = new AbortController();

    const cargarDetalle = async () => {
      setLoadingDetalle(true);
      setDetalleProducto(null);
      setErrorDetalle(null);

      try {
        const data = await obtenerDetalleProductoMRP(
          productoId,
          controller.signal,
        );

        if (!controller.signal.aborted) {
          setDetalleProducto(data);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setErrorDetalle(
            obtenerMensajeError(
              error,
              "No fue posible obtener el detalle del producto.",
            ),
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingDetalle(false);
        }
      }
    };

    cargarDetalle();

    return () => controller.abort();
  }, [productoId, revision]);

  // ======================================================
  // ACTUALIZAR FILTROS
  // ======================================================

  const actualizarFiltros = useCallback((nuevosFiltros) => {
    setFiltros((anteriores) => ({
      ...anteriores,
      ...nuevosFiltros,
      pagina: 1,
    }));
  }, []);

  const limpiarFiltros = useCallback(() => {
    setBusquedaDebounced("");
    setFiltros(FILTROS_INICIALES);
  }, []);

  // ======================================================
  // PAGINACIÓN
  // ======================================================

  const cambiarPagina = useCallback((nuevaPagina) => {
    setFiltros((anteriores) => ({
      ...anteriores,
      pagina: nuevaPagina,
    }));
  }, []);

  const cambiarLimite = useCallback((nuevoLimite) => {
    setFiltros((anteriores) => ({
      ...anteriores,
      limite: nuevoLimite,
      pagina: 1,
    }));
  }, []);

  // ======================================================
  // ABRIR Y CERRAR DETALLE
  // ======================================================

  const abrirDetalle = useCallback((id) => {
    setDetalleProducto(null);
    setErrorDetalle(null);
    setLoadingDetalle(true);
    setProductoId(id);
  }, []);

  const cerrarDetalle = useCallback(() => {
    setProductoId(null);
    setDetalleProducto(null);
    setErrorDetalle(null);
    setLoadingDetalle(false);
  }, []);

  // ======================================================
  // RECARGAR INFORMACIÓN
  // ======================================================

  const recargar = useCallback(() => {
    setRevision((anterior) => anterior + 1);
  }, []);

  // ======================================================
  // ACTUALIZAR EXISTENCIAS Y RECALCULAR NECESIDADES
  // ======================================================

  const ejecutarRecalculo = useCallback(
    async (proveedorId) => {
      if (recalculoEnCurso.current) {
        return null;
      }

      recalculoEnCurso.current = true;

      setLoadingRecalculo(true);
      setErrorRecalculo(null);
      setResultadoRecalculo(null);

      try {
        const resultado = await actualizarCaminoYTotalMRP(proveedorId);

        setResultadoRecalculo(resultado);

        // Actualizar resumen, tabla y detalle.
        recargar();

        return resultado;
      } catch (error) {
        const mensaje = obtenerMensajeError(
          error,
          error?.message ||
            "No fue posible actualizar las existencias y recalcular.",
        );

        setErrorRecalculo(mensaje);

        // La operación pudo haber actualizado existencias
        // antes de producirse el error.
        recargar();

        return null;
      } finally {
        recalculoEnCurso.current = false;
        setLoadingRecalculo(false);
      }
    },
    [recargar],
  );

  const limpiarResultadoRecalculo = useCallback(() => {
    setErrorRecalculo(null);
    setResultadoRecalculo(null);
  }, []);

  // ======================================================
  // ACTUALIZACIÓN DE STOCKS ML Y SEGUIMIENTO DEL JOB
  // ======================================================

  const [ultimaActualizacionML, setUltimaActualizacionML] = useState(null);

  const [loadingUltimaActualizacionML, setLoadingUltimaActualizacionML] =
    useState(true);

  const [errorUltimaActualizacionML, setErrorUltimaActualizacionML] =
    useState(null);

  const [jobStocksML, setJobStocksML] = useState(null);

  const [jobIdStocksML, setJobIdStocksML] = useState(null);

  const [iniciandoStocksML, setIniciandoStocksML] = useState(false);

  const [consultandoJobsML, setConsultandoJobsML] = useState(true);

  const [errorSeguimientoStocksML, setErrorSeguimientoStocksML] =
    useState(null);

  const [errorStocksML, setErrorStocksML] = useState(null);

  const [resultadoStocksML, setResultadoStocksML] = useState(null);

  const [revisionJobsML, setRevisionJobsML] = useState(0);

  const inicioStocksEnCurso = useRef(false);

  const loadingStocksML = iniciandoStocksML || Boolean(jobIdStocksML);

  // ======================================================
  // CONSULTAR ÚLTIMA ACTUALIZACIÓN DE MERCADO LIBRE
  // ======================================================

  useEffect(() => {
    const controller = new AbortController();

    setLoadingUltimaActualizacionML(true);
    setErrorUltimaActualizacionML(null);

    obtenerUltimaActualizacionML(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setUltimaActualizacionML(data);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setErrorUltimaActualizacionML(
            obtenerMensajeError(
              error,
              "No fue posible consultar la última sincronización.",
            ),
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingUltimaActualizacionML(false);
        }
      });

    return () => controller.abort();
  }, [revision]);

  // ======================================================
  // RECUPERAR JOBS ACTIVOS DE STOCKS ML
  // ======================================================

  const recuperarJobsStocksML = useCallback(() => {
    setConsultandoJobsML(true);
    setRevisionJobsML((v) => v + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    setConsultandoJobsML(true);

    obtenerJobsActivosStocksML(controller.signal)
      .then((jobs) => {
        if (controller.signal.aborted) return;

        setErrorSeguimientoStocksML(null);

        const activo = jobs.find((j) =>
          ["pending", "running"].includes(j.status),
        );

        if (activo?.job_id) {
          setJobStocksML(activo);
          setJobIdStocksML(activo.job_id);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setErrorSeguimientoStocksML(
            obtenerMensajeError(
              error,
              "No fue posible verificar los procesos activos.",
            ),
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setConsultandoJobsML(false);
        }
      });

    return () => controller.abort();
  }, [revisionJobsML]);

  // ======================================================
  // SEGUIMIENTO DEL JOB DE ACTUALIZACIÓN
  // ======================================================

  useEffect(() => {
    if (!jobIdStocksML) return;

    const controller = new AbortController();

    let timeout;

    const consultar = async () => {
      try {
        const job = await obtenerEstadoJobMRP(jobIdStocksML, controller.signal);

        if (controller.signal.aborted) return;

        setJobStocksML(job);
        setErrorSeguimientoStocksML(null);

        // Verificar si el proceso terminó.
        if (job.status === "done" || job.status === "error") {
          if (job.status === "done") {
            setResultadoStocksML(job);
          } else {
            setErrorStocksML(
              job.error || job.message || "Error al actualizar stocks ML.",
            );
          }

          setJobIdStocksML(null);

          recuperarJobsStocksML();

          // Actualizar resumen, productos, proveedores,
          // detalle y fecha de última sincronización.
          recargar();

          return;
        }
      } catch (error) {
        if (controller.signal.aborted) return;

        // Un error de comunicación no significa
        // que el worker haya fallado.
        setErrorSeguimientoStocksML(
          obtenerMensajeError(
            error,
            "Se perdió el seguimiento. El proceso puede continuar en el servidor.",
          ),
        );
      }

      // Esperar a que termine la petición actual
      // antes de programar la siguiente consulta.
      if (!controller.signal.aborted) {
        timeout = setTimeout(consultar, 3000);
      }
    };

    consultar();

    return () => {
      controller.abort();
      clearTimeout(timeout);
    };
  }, [jobIdStocksML, recargar, recuperarJobsStocksML]);

  // ======================================================
  // INICIAR ACTUALIZACIÓN DE STOCKS ML
  // ======================================================

  const ejecutarActualizacionStocksML = useCallback(
    async (opciones) => {
      if (
        inicioStocksEnCurso.current ||
        loadingStocksML ||
        consultandoJobsML ||
        errorSeguimientoStocksML ||
        recalculoEnCurso.current
      ) {
        return null;
      }

      inicioStocksEnCurso.current = true;

      setIniciandoStocksML(true);
      setErrorStocksML(null);
      setResultadoStocksML(null);

      try {
        // Verificar nuevamente si existe un proceso activo.
        // Esta comprobación no sustituye un bloqueo
        // atómico de concurrencia en el backend.
        const jobs = await obtenerJobsActivosStocksML();

        const activo = jobs.find((j) =>
          ["pending", "running"].includes(j.status),
        );

        if (activo?.job_id) {
          setJobStocksML(activo);
          setJobIdStocksML(activo.job_id);

          return activo;
        }

        // Iniciar un nuevo proceso de actualización.
        const resultado = await iniciarActualizacionStocksML(opciones);

        setJobStocksML({
          job_id: resultado.jobId,
          status: "pending",
          progress: 0,
          message: "En cola",
        });

        setJobIdStocksML(resultado.jobId);

        return resultado;
      } catch (error) {
        const status = error?.response?.status;
        const data = error?.response?.data;

        // Otro usuario inició una actualización antes.
        if (
          status === 409 &&
          data?.code === "JOB_ALREADY_RUNNING" &&
          data?.jobId
        ) {
          const jobExistente = {
            job_id: data.jobId,
            status: "pending",
            progress: 0,
            message: "Recuperando proceso existente...",
          };

          setJobStocksML(jobExistente);
          setJobIdStocksML(data.jobId);
          setErrorStocksML(null);

          return jobExistente;
        }

        // No fue posible confirmar el inicio.
        setErrorStocksML(
          obtenerMensajeError(
            error,
            error?.message ||
              "No se pudo confirmar el inicio de la actualización.",
          ),
        );

        recuperarJobsStocksML();

        return null;
      } finally {
        inicioStocksEnCurso.current = false;
        setIniciandoStocksML(false);
      }
    },
    [
      loadingStocksML,
      consultandoJobsML,
      errorSeguimientoStocksML,
      recuperarJobsStocksML,
    ],
  );

  // ======================================================
  // LIMPIAR RESULTADO DE ACTUALIZACIÓN DE STOCKS
  // ======================================================

  const limpiarResultadoStocksML = useCallback(() => {
    setErrorStocksML(null);
    setResultadoStocksML(null);
  }, []);

  // ======================================================
  // RETORNO DEL HOOK
  // ======================================================

  return {
    // Información
    resumen,
    productos,
    proveedores,
    detalleProducto,

    // Filtros y paginación
    filtros,
    paginacion,
    actualizarFiltros,
    limpiarFiltros,
    cambiarPagina,
    cambiarLimite,

    // Detalle
    productoId,
    abrirDetalle,
    cerrarDetalle,

    // Estados de carga
    loadingResumen,
    loadingProductos,
    loadingProveedores,
    loadingDetalle,

    // Errores
    errorResumen,
    errorProductos,
    errorProveedores,
    errorDetalle,

    // Acciones
    recargar,

    // Operaciones del MRP
    loadingRecalculo,
    errorRecalculo,
    resultadoRecalculo,
    ejecutarRecalculo,
    limpiarResultadoRecalculo,

    // Actualización de stocks ML
    ultimaActualizacionML,
    loadingUltimaActualizacionML,
    errorUltimaActualizacionML,
    jobStocksML,
    loadingStocksML,
    consultandoJobsML,
    errorSeguimientoStocksML,
    errorStocksML,
    resultadoStocksML,
    ejecutarActualizacionStocksML,
    recuperarJobsStocksML,
    limpiarResultadoStocksML,
  };
}
