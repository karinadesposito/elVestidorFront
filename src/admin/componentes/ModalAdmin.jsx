import Boton from "../../componentesReuse/Boton";

function ModalAdmin({
  titulo,
  children,
  onClose,
  formId,
  botonConfirmar = "Guardar",
  valorConfirmar,
  accionSecundaria,
  resumen,
  claseContenido = "",
  botonConfirmarDeshabilitado = false,
}) {
  return (
    <div className="estructura__modal" role="dialog" aria-modal="true">
      <button
        className="estructura__modal-fondo"
        type="button"
        aria-label="Cerrar modal"
        onClick={onClose}
      />

      <section className={`estructura__modal-contenido ${claseContenido}`}>
        <header className="estructura__modal-encabezado">
          <h2>{titulo}</h2>

          <button
            className="estructura__modal-cerrar"
            type="button"
            aria-label="Cerrar modal"
            onClick={onClose}
          >
            x
          </button>
        </header>

        <div className="estructura__modal-cuerpo">{children}</div>

        <footer className="estructura__modal-acciones">
          {resumen}
          <Boton variante="admin" onClick={onClose} type="button">
            Cancelar
          </Boton>

          {accionSecundaria && (
            <Boton variante="admin" type="submit" form={formId}
              name="accion" value={accionSecundaria.valor}
              disabled={accionSecundaria.deshabilitada}>
              {accionSecundaria.texto}
            </Boton>
          )}
          <Boton
            type="submit"
            name={valorConfirmar ? "accion" : undefined}
            value={valorConfirmar}
            form={formId}
            disabled={botonConfirmarDeshabilitado}
          >
            {botonConfirmar}
          </Boton>
        </footer>
      </section>
    </div>
  );
}

export default ModalAdmin;

