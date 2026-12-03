import axios from "axios";
import Swal from "sweetalert2";

// Roles que pueden "Dar por completa" una orden (el backend valida lo mismo).
const ROLES_DAR_POR_COMPLETA = ["administrador", "planeador", "desarrollador"];

export const puedeDarPorCompleta = (user) =>
  ROLES_DAR_POR_COMPLETA.includes(
    String(user?.rol_descripcion ?? "").trim().toLowerCase(),
  );

// Sube SweetAlert por encima de los Dialog de MUI.
const swalArriba = {
  didOpen: () => {
    const cont = document.querySelector(".swal2-container");
    if (cont) cont.style.zIndex = "1500";
  },
};

// Confirma y cierra una OP parcial/incompleta asumiendo que ya no llega más.
// Regresa true si se aplicó.
export const darOrdenPorCompleta = async ({ apiUrl, ordenId }) => {
  const confirm = await Swal.fire({
    ...swalArriba,
    icon: "question",
    title: `¿Dar por completa la orden #${ordenId}?`,
    html: `
      <div style="text-align:left;font-size:0.9em">
        Se asume que <strong>ya no llegará más</strong> de los componentes faltantes:
        <ul style="margin:8px 0 0 18px">
          <li>La orden queda <strong>recibida</strong> con los kits que se pueden armar hoy.</li>
          <li>Lo pendiente de pedido y orden de compra se cierra.</li>
          <li>Las piezas que no completan kit salen como excedente de componente al habilitar la proforma.</li>
        </ul>
      </div>`,
    showCancelButton: true,
    confirmButtonText: "Sí, dar por completa",
    cancelButtonText: "Cancelar",
    confirmButtonColor: "#ed6c02",
  });

  if (!confirm.isConfirmed) return false;

  try {
    const { data } = await axios.post(
      `${apiUrl}/facturas/ordenesProduccion/${ordenId}/darPorCompleta`,
      {},
      { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } },
    );

    await Swal.fire({
      ...swalArriba,
      icon: "success",
      title: "Orden actualizada",
      text: data?.message || `Orden #${ordenId} actualizada.`,
    });

    return true;
  } catch (error) {
    await Swal.fire({
      ...swalArriba,
      icon: "warning",
      title: "No se pudo dar por completa",
      text:
        error.response?.data?.message ||
        "Ocurrió un error al actualizar la orden.",
    });

    return false;
  }
};

const authHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
});

// Órdenes del mismo producto que se pueden unir a esta (las de la proforma primero).
export const buscarCandidatasUnion = async ({ apiUrl, ordenId, proformaId }) => {
  try {
    const { data } = await axios.get(
      `${apiUrl}/facturas/ordenesProduccion/${ordenId}/candidatasUnion`,
      { ...authHeaders(), params: proformaId ? { proforma_id: proformaId } : {} },
    );
    return data || { candidatas: [], faltantes: [] };
  } catch {
    return { candidatas: [], faltantes: [] };
  }
};

// Pide elegir la orden a unir y la une. Regresa true si se aplicó.
export const unirOrdenes = async ({ apiUrl, ordenId, proformaId }) => {
  const info = await buscarCandidatasUnion({ apiUrl, ordenId, proformaId });
  const candidatas = info?.candidatas || [];
  const faltantes = (info?.faltantes || []).map((f) => f.sku).join(", ");

  if (!candidatas.length) {
    await Swal.fire({
      ...swalArriba,
      icon: "info",
      title: `Sin órdenes para unir a la #${ordenId}`,
      html: `<div style="text-align:left;font-size:0.9em">
        ${info?.motivo ? `<p>${info.motivo}</p>` : ""}
        ${faltantes ? `<p>Le falta: <strong>${faltantes}</strong>.</p>` : ""}
        <p>No hay otra orden del mismo producto con ese componente. Si el componente se enlazó a la orden de otro producto, desenlázalo y vuelve a enlazarlo; si ya no llegará, usa "Dar por completa".</p>
      </div>`,
    });
    return false;
  }

  const opciones = candidatas
    .map(
      (c, i) => `
      <label style="display:flex;gap:10px;align-items:flex-start;padding:8px;border:1px solid #e0e0e0;border-radius:8px;margin-bottom:6px;cursor:pointer">
        <input type="radio" name="unir-origen" value="${c.orden_id}" ${i === 0 ? "checked" : ""} style="margin-top:3px"/>
        <span style="font-size:0.88em;text-align:left">
          <strong>Orden #${c.orden_id}</strong> · ${c.estatus}
          ${c.en_proforma ? '<span style="background:#e3f2fd;color:#1565c0;border-radius:10px;padding:1px 8px;margin-left:6px;font-size:0.85em">En esta proforma</span>' : ""}
          <br/>${c.componentes.map((k) => `${k.sku}: ${k.facturada} facturadas${k.cubierta ? ` · ${k.cubierta} cubiertas` : ""}`).join("<br/>")}
        </span>
      </label>`,
    )
    .join("");

  const elegir = await Swal.fire({
    ...swalArriba,
    icon: "question",
    title: `Unir a la orden #${ordenId}`,
    width: 640,
    html: `<div style="text-align:left;font-size:0.9em;margin-bottom:8px">
        Le falta: <strong>${faltantes}</strong>. Elige la orden que tiene ese componente; su detalle se moverá a la #${ordenId} y ella quedará <strong>cerrada</strong>.
      </div>${opciones}`,
    showCancelButton: true,
    confirmButtonText: "Unir órdenes",
    cancelButtonText: "Cancelar",
    confirmButtonColor: "#1565c0",
    preConfirm: () => {
      const sel = document.querySelector('input[name="unir-origen"]:checked');
      return sel ? Number(sel.value) : null;
    },
  });

  if (!elegir.isConfirmed || !elegir.value) return false;

  try {
    const { data } = await axios.post(
      `${apiUrl}/facturas/ordenesProduccion/${ordenId}/unir`,
      { orden_origen_id: elegir.value },
      authHeaders(),
    );
    await Swal.fire({ ...swalArriba, icon: "success", title: "Órdenes unidas", text: data?.message });
    return true;
  } catch (error) {
    await Swal.fire({
      ...swalArriba,
      icon: "warning",
      title: "No se pudieron unir",
      text: error.response?.data?.message || "Ocurrió un error al unir las órdenes.",
    });
    return false;
  }
};
