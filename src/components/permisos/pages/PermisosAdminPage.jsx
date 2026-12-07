import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Box, Paper, Tabs, Tab, Chip } from "@mui/material";
import AdminPanelSettingsOutlinedIcon from "@mui/icons-material/AdminPanelSettingsOutlined";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import PageHeader from "../../common/PageHeader";
import { handleApiError } from "../../../helpers/apiErrorHandler";
import PermisosRolModal from "../components/PermisosRolModal";
import PermisosUsuarioModal from "../components/PermisosUsuarioModal";
import PermisosFiltros from "../components/PermisosFiltros";
import PermisosRolPanel from "../components/PermisosRolPanel";
import PermisosUsuarioPanel from "../components/PermisosUsuarioPanel";

const PermisosAdminPage = () => {
  // ============================================================
  // API
  // ============================================================

  const apiUrl =
    process.env.NODE_ENV === "production"
      ? process.env.REACT_APP_API_URL
      : process.env.REACT_APP_API_URL_LOCAL;

  const token = localStorage.getItem("token");

  const headers = useMemo(
    () => ({
      Authorization: `Bearer ${token}`,
    }),
    [token],
  );

  // ============================================================
  // ESTADOS
  // ============================================================

  const [pestana, setPestana] = useState(0);
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState(null);
  const [busquedaUsuario, setBusquedaUsuario] = useState("");
  const [detalleUsuario, setDetalleUsuario] = useState(null);
  const [loadingUsuario, setLoadingUsuario] = useState(false);
  const [errorUsuario, setErrorUsuario] = useState("");

  const [roles, setRoles] = useState([]);
  const [catalogo, setCatalogo] = useState([]);
  const [modulos, setModulos] = useState([]);

  const [rolId, setRolId] = useState("");
  const [detalleRol, setDetalleRol] = useState(null);

  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [filtroTipo, setFiltroTipo] = useState("todos");

  const [loadingInicial, setLoadingInicial] = useState(true);
  const [loadingRol, setLoadingRol] = useState(false);
  const [errorCarga, setErrorCarga] = useState(false);

  const [openEditar, setOpenEditar] = useState(false);
  const [openEditarUsuario, setOpenEditarUsuario] = useState(false);
  const [usuariosOpciones, setUsuariosOpciones] = useState([]);
  const [loadingUsuarios, setLoadingUsuarios] = useState(false);

  // ============================================================
  // CARGAR ROLES Y CATÁLOGO
  // ============================================================

  const cargarDatosIniciales = useCallback(async () => {
    setLoadingInicial(true);
    setErrorCarga(false);

    try {
      const [respRoles, respCatalogo, respModulos] = await Promise.all([
        axios.get(`${apiUrl}/permisos/roles`, { headers }),
        axios.get(`${apiUrl}/permisos/catalogo`, { headers }),
        axios.get(`${apiUrl}/permisos/modulos`, { headers }),
      ]);

      if (
        !respRoles.data?.ok ||
        !respCatalogo.data?.ok ||
        !respModulos.data?.ok
      ) {
        throw new Error("No se pudo cargar la administración de permisos.");
      }

      const rolesObtenidos = respRoles.data.roles || [];

      setRoles(rolesObtenidos);
      setCatalogo(respCatalogo.data.permisos || []);
      setModulos(respModulos.data.modulos || []);

      setRolId((anterior) => {
        const existe = rolesObtenidos.some(
          (rol) => Number(rol.id) === Number(anterior),
        );

        return existe
          ? anterior
          : rolesObtenidos.length
            ? Number(rolesObtenidos[0].id)
            : "";
      });
    } catch (error) {
      setErrorCarga(true);

      handleApiError(error, {
        defaultMessage: "No se pudo cargar la administración de permisos.",
      });
    } finally {
      setLoadingInicial(false);
    }
  }, [apiUrl, headers]);

  // ============================================================
  // CARGAR PERMISOS DEL ROL
  // ============================================================

  const cargarPermisosRol = useCallback(async () => {
    if (!rolId) {
      setDetalleRol(null);
      return;
    }

    setLoadingRol(true);
    setDetalleRol(null);

    try {
      const resp = await axios.get(`${apiUrl}/permisos/roles/${rolId}`, {
        headers,
      });

      if (!resp.data?.ok) {
        throw new Error("No se pudieron cargar los permisos del rol.");
      }

      setDetalleRol(resp.data);
    } catch (error) {
      handleApiError(error, {
        defaultMessage: "No se pudieron cargar los permisos del rol.",
      });
    } finally {
      setLoadingRol(false);
    }
  }, [apiUrl, headers, rolId]);

  // ============================================================
  // EFECTOS
  // ============================================================

  useEffect(() => {
    cargarDatosIniciales();
  }, [cargarDatosIniciales]);

  useEffect(() => {
    cargarPermisosRol();
  }, [cargarPermisosRol]);

  // ============================================================
  // CONSULTAR PERMISOS INDIVIDUALES
  // ============================================================

  const cargarPermisosUsuario = async (id = usuarioSeleccionado?.id) => {
    const idNormalizado = String(id).trim();
    if (
      !/^[1-9]\d*$/.test(idNormalizado) ||
      !Number.isSafeInteger(Number(idNormalizado))
    ) {
      setErrorUsuario("Selecciona un usuario válido.");
      setDetalleUsuario(null);
      return;
    }

    setLoadingUsuario(true);
    setErrorUsuario("");
    setDetalleUsuario(null);

    try {
      const resp = await axios.get(
        `${apiUrl}/permisos/usuarios/${idNormalizado}`,
        { headers },
      );
      if (!resp.data?.ok) throw new Error("No se pudo consultar al usuario.");
      setDetalleUsuario(resp.data);
    } catch (error) {
      setErrorUsuario(
        error.response?.data?.message ||
          "No se pudieron cargar los permisos del usuario.",
      );
    } finally {
      setLoadingUsuario(false);
    }
  };

  useEffect(() => {
    let activo = true;

    const timeout = setTimeout(async () => {
      setLoadingUsuarios(true);

      try {
        const resp = await axios.get(`${apiUrl}/permisos/usuarios/buscar`, {
          headers,
          params: {
            q: busquedaUsuario.trim(),
          },
        });

        if (activo) {
          setUsuariosOpciones(resp.data?.usuarios || []);
        }
      } catch (error) {
        if (activo) {
          setUsuariosOpciones([]);
          console.error("Error buscando usuarios:", error);
        }
      } finally {
        if (activo) {
          setLoadingUsuarios(false);
        }
      }
    }, 300);

    return () => {
      activo = false;
      clearTimeout(timeout);
    };
  }, [apiUrl, headers, busquedaUsuario]);

  const rowsUsuario = useMemo(() => {
    if (!detalleUsuario) return [];
    const heredados = new Set((detalleUsuario.permisoIdsRol || []).map(Number));
    const excepciones = new Map(
      (detalleUsuario.excepciones || []).map((e) => [
        Number(e.permiso_id),
        e.efecto,
      ]),
    );
    const efectivos = new Set(detalleUsuario.permisosEfectivos || []);
    return catalogo.map((p) => ({
      id: Number(p.id),
      modulo: p.modulo_nombre || "Sin módulo",
      nombre: p.nombre,
      clave: p.clave,
      tipo: p.tipo,
      origen: p.clave.startsWith("configuracion.")
        ? "Solo rol"
        : excepciones.get(Number(p.id)) ||
          (heredados.has(Number(p.id)) ? "Rol asignado" : "Sin asignar"),
      heredado: heredados.has(Number(p.id)),
      permitido: efectivos.has(p.clave),
    }));
  }, [catalogo, detalleUsuario]);

  const rowsUsuarioFiltradas = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return rowsUsuario.filter((row) => {
      const coincideBusqueda =
        !texto ||
        [row.modulo, row.nombre, row.clave].some((valor) =>
          valor.toLowerCase().includes(texto),
        );
      const coincideEstado =
        filtroEstado === "todos" ||
        (filtroEstado === "asignados" && row.permitido) ||
        (filtroEstado === "no_asignados" && !row.permitido);
      return (
        coincideBusqueda &&
        coincideEstado &&
        (filtroTipo === "todos" || row.tipo === filtroTipo)
      );
    });
  }, [rowsUsuario, busqueda, filtroEstado, filtroTipo]);

  const columnsUsuario = useMemo(
    () => [
      { field: "modulo", headerName: "Módulo", flex: 1, minWidth: 170 },
      { field: "nombre", headerName: "Permiso", flex: 1.3, minWidth: 190 },
      { field: "clave", headerName: "Clave", flex: 1.4, minWidth: 220 },
      {
        field: "origen",
        headerName: "Configuración",
        minWidth: 140,
        flex: 0.8,
        renderCell: (params) => (
          <Chip
            size="small"
            variant="outlined"
            label={
              params.value === "Rol asignado"
                ? "Heredado del rol"
                : params.value === "Sin asignar"
                  ? "Sin excepción"
                  : params.value === "permitir"
                    ? "Permiso adicional"
                    : params.value === "denegar"
                      ? "Restricción"
                      : "Solo rol"
            }
            color={
              params.value === "Rol asignado" || params.value === "permitir"
                ? "success"
                : params.value === "denegar"
                  ? "error"
                  : "default"
            }
          />
        ),
      },
      {
        field: "permitido",
        headerName: "Acceso efectivo",
        minWidth: 145,
        flex: 0.8,
        renderCell: (params) => (
          <Chip
            size="small"
            label={params.value ? "Permitido" : "Denegado"}
            color={params.value ? "success" : "default"}
            variant={params.value ? "filled" : "outlined"}
          />
        ),
      },
    ],
    [],
  );

  // ============================================================
  // PREPARAR FILAS DEL DATAGRID
  // ============================================================

  const rows = useMemo(() => {
    if (!detalleRol) return [];

    const idsAsignados = new Set((detalleRol.permisoIds || []).map(Number));

    return catalogo.map((permiso) => ({
      id: Number(permiso.id),
      modulo: permiso.modulo_nombre || "Sin módulo",
      clave: permiso.clave,
      nombre: permiso.nombre,
      tipo: permiso.tipo,
      asignado: idsAsignados.has(Number(permiso.id)),
      activo: Number(permiso.activo) === 1,
    }));
  }, [catalogo, detalleRol]);

  // ============================================================
  // FILTRAR FILAS
  // ============================================================

  const rowsFiltradas = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();

    return rows.filter((row) => {
      const coincideBusqueda =
        !texto ||
        row.modulo.toLowerCase().includes(texto) ||
        row.nombre.toLowerCase().includes(texto) ||
        row.clave.toLowerCase().includes(texto);

      const coincideEstado =
        filtroEstado === "todos" ||
        (filtroEstado === "asignados" && row.asignado) ||
        (filtroEstado === "no_asignados" && !row.asignado);

      const coincideTipo = filtroTipo === "todos" || row.tipo === filtroTipo;

      return coincideBusqueda && coincideEstado && coincideTipo;
    });
  }, [rows, busqueda, filtroEstado, filtroTipo]);

  // ============================================================
  // COLUMNAS
  // ============================================================

  const columns = useMemo(
    () => [
      {
        field: "modulo",
        headerName: "Módulo",
        flex: 1,
        minWidth: 180,
      },
      {
        field: "nombre",
        headerName: "Permiso",
        flex: 1.3,
        minWidth: 200,
      },
      {
        field: "clave",
        headerName: "Clave",
        flex: 1.5,
        minWidth: 230,
      },
      {
        field: "tipo",
        headerName: "Tipo",
        flex: 0.65,
        minWidth: 120,
        renderCell: (params) => (
          <Chip label={params.value} size="small" variant="outlined" />
        ),
      },
      {
        field: "asignado",
        headerName: "Estado",
        flex: 0.75,
        minWidth: 150,
        renderCell: (params) => (
          <Chip
            label={params.value ? "Asignado" : "Sin asignar"}
            color={params.value ? "success" : "default"}
            variant={params.value ? "filled" : "outlined"}
            size="small"
          />
        ),
      },
    ],
    [],
  );

  // ============================================================
  // ESTADÍSTICAS
  // ============================================================

  const totalAsignados = detalleRol?.permisoIds?.length || 0;
  const totalDisponibles = catalogo.length;
  const totalSinAsignar = Math.max(0, totalDisponibles - totalAsignados);

  const limpiarFiltros = () => {
    setBusqueda("");
    setFiltroEstado("todos");
    setFiltroTipo("todos");
  };

  return (
    <Box sx={{ pb: 4 }}>
      <PageHeader
        icon={AdminPanelSettingsOutlinedIcon}
        title="Administración de permisos"
        subtitle="Consulta y administra permisos por rol y excepciones individuales."
      />
      <Paper
        elevation={0}
        sx={{ mx: "30px", mb: 2, borderRadius: 3, border: "1px solid #e0e0e0" }}
      >
        <Tabs
          value={pestana}
          onChange={(_, value) => setPestana(value)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ px: 2 }}
        >
          <Tab
            label="Permisos por rol"
            icon={<AdminPanelSettingsOutlinedIcon />}
            iconPosition="start"
          />
          <Tab
            label="Permisos por usuario"
            icon={<PersonOutlineIcon />}
            iconPosition="start"
          />
        </Tabs>
      </Paper>

      <PermisosFiltros
        pestana={pestana}
        roles={roles}
        rolId={rolId}
        setRolId={setRolId}
        loadingInicial={loadingInicial}
        usuariosOpciones={usuariosOpciones}
        usuarioSeleccionado={usuarioSeleccionado}
        setUsuarioSeleccionado={setUsuarioSeleccionado}
        busquedaUsuario={busquedaUsuario}
        setBusquedaUsuario={setBusquedaUsuario}
        loadingUsuarios={loadingUsuarios}
        cargarPermisosUsuario={cargarPermisosUsuario}
        setDetalleUsuario={setDetalleUsuario}
        busqueda={busqueda}
        setBusqueda={setBusqueda}
        filtroEstado={filtroEstado}
        setFiltroEstado={setFiltroEstado}
        filtroTipo={filtroTipo}
        setFiltroTipo={setFiltroTipo}
        limpiarFiltros={limpiarFiltros}
        actualizar={() =>
          pestana === 0
            ? cargarDatosIniciales()
            : usuarioSeleccionado &&
              cargarPermisosUsuario(usuarioSeleccionado.id)
        }
      />

      {pestana === 0 ? (
        <PermisosRolPanel
          detalleRol={detalleRol}
          totalAsignados={totalAsignados}
          totalDisponibles={totalDisponibles}
          totalSinAsignar={totalSinAsignar}
          filtroEstado={filtroEstado}
          setFiltroEstado={setFiltroEstado}
          errorCarga={errorCarga}
          rowsFiltradas={rowsFiltradas}
          columns={columns}
          loadingInicial={loadingInicial}
          loadingRol={loadingRol}
          setOpenEditar={setOpenEditar}
        />
      ) : (
        <PermisosUsuarioPanel
          errorUsuario={errorUsuario}
          detalleUsuario={detalleUsuario}
          catalogo={catalogo}
          filtroEstado={filtroEstado}
          setFiltroEstado={setFiltroEstado}
          rowsUsuarioFiltradas={rowsUsuarioFiltradas}
          columnsUsuario={columnsUsuario}
          loadingUsuario={loadingUsuario}
          setOpenEditarUsuario={setOpenEditarUsuario}
        />
      )}

      {/* ============================================
    MODAL: PERMISOS POR ROL
============================================ */}
      <PermisosRolModal
        open={openEditar}
        onClose={() => setOpenEditar(false)}
        onSaved={(resultado) => {
          setDetalleRol(resultado);
          cargarDatosIniciales();
        }}
        rol={detalleRol?.rol}
        catalogo={catalogo}
        modulos={modulos}
        permisoIds={detalleRol?.permisoIds || []}
      />

      {/* ============================================
    MODAL: PERMISOS POR USUARIO
============================================ */}
      <PermisosUsuarioModal
        open={openEditarUsuario}
        onClose={() => setOpenEditarUsuario(false)}
        onSaved={(resultado) => {
          setDetalleUsuario(resultado);
        }}
        detalleUsuario={detalleUsuario}
        catalogo={catalogo}
        modulos={modulos}
      />
    </Box>
  );
};
export default PermisosAdminPage;
