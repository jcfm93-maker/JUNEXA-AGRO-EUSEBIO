import { hoyISO, numES } from "@/lib/formato";
import { TIPOS_MANTENIMIENTO, TIPOS_VEHICULO, type Mantenimiento, type Vehiculo } from "./datos";

export function CamposVehiculo({ v }: { v?: Vehiculo }) {
  return (
    <>
      <label className="f">
        Nombre
        <input name="nombre" defaultValue={v?.nombre} placeholder="Tractor principal" autoFocus />
      </label>
      <div className="grid2">
        <label className="f">
          Tipo
          <select name="tipo" defaultValue={v?.tipo ?? "Tractor"}>
            {TIPOS_VEHICULO.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="f">
          Matrícula
          <input name="matricula" defaultValue={v?.matricula ?? ""} />
        </label>
      </div>
      <div className="grid2">
        <label className="f">
          Marca y modelo
          <input name="marca" defaultValue={v?.marca_modelo ?? ""} />
        </label>
        <label className="f">
          Año
          <input name="anio" inputMode="numeric" defaultValue={v?.anio ?? ""} />
        </label>
      </div>
      <div className="grid2">
        <label className="f">
          Contador actual
          <input name="contador" inputMode="numeric" defaultValue={v?.contador ?? ""} />
        </label>
        <label className="f">
          Unidad
          <select name="unidad" defaultValue={v ? (v.unidad ?? "") : "h"}>
            <option value="h">Horas</option>
            <option value="km">Kilómetros</option>
            <option value="">Sin contador</option>
          </select>
        </label>
      </div>
      <div className="grid2">
        <label className="f">
          Próxima ITV
          <input type="date" name="itv" defaultValue={v?.proxima_itv ?? ""} />
        </label>
        <label className="f">
          Vencimiento del seguro
          <input type="date" name="seguro" defaultValue={v?.vencimiento_seguro ?? ""} />
        </label>
      </div>
      <p className="hint">Te avisaremos 30 días antes de cada vencimiento.</p>
    </>
  );
}

export function CamposMantenimiento({ m, vehiculos, vehiculoPorDefecto }: { m?: Mantenimiento; vehiculos: Vehiculo[]; vehiculoPorDefecto?: string }) {
  return (
    <>
      <label className="f">
        Vehículo
        <select name="vehiculo" defaultValue={m?.vehiculo_id ?? vehiculoPorDefecto ?? vehiculos[0]?.id}>
          {vehiculos.map((v) => (
            <option key={v.id} value={v.id}>
              {v.nombre}
            </option>
          ))}
        </select>
      </label>
      <div className="grid2">
        <label className="f">
          Fecha
          <input type="date" name="fecha" max={hoyISO()} defaultValue={m?.fecha ?? hoyISO()} />
        </label>
        <label className="f">
          Tipo
          <select name="tipo" defaultValue={m?.tipo ?? "Revisión"}>
            {TIPOS_MANTENIMIENTO.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="f">
        Descripción
        <textarea name="descripcion" defaultValue={m?.descripcion ?? ""} />
      </label>
      <div className="grid2">
        <label className="f">
          Contador en ese momento
          <input name="contador" inputMode="numeric" defaultValue={m?.contador ?? ""} />
        </label>
        <label className="f">
          Importe (€)
          <input name="importe" inputMode="decimal" defaultValue={numES(m?.importe)} />
        </label>
      </div>
      <p className="hint">Si el contador es mayor que el del vehículo, se actualiza. Si es la ITV, pon después la nueva fecha en la ficha del vehículo.</p>
    </>
  );
}
