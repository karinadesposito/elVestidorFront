import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import Contenedor from "../../componentesReuse/Contenedor";
import Boton from "../../componentesReuse/Boton";

import imagenMobile from "../../recursos/imagenes/summer-2027-mobile.webp";
import imagenTablet from "../../recursos/imagenes/summer-2027-tablet.webp";
import imagenDesktop from "../../recursos/imagenes/summer-2027-desktop.webp";

function Portada() {
  const [pausado, setPausado] = useState(false);
  const [movimientoReducido, setMovimientoReducido] = useState(false);

  useEffect(() => {
    const consulta = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    const actualizar = () => {
      setMovimientoReducido(consulta.matches);
    };

    actualizar();

    consulta.addEventListener("change", actualizar);

    return () => {
      consulta.removeEventListener("change", actualizar);
    };
  }, []);

  const { obtenerImagenComercial } = useOutletContext();
  const imagen = obtenerImagenComercial('home-collage', imagenMobile,
    'Collage editorial Summer 2027 con escenas de verano, ilustraciones de comida y stickers', [
      { media: '(min-width: 64rem)', srcSet: imagenDesktop },
      { media: '(min-width: 48rem)', srcSet: imagenTablet },
    ]);
  const mostrarCollage = Boolean(imagen.src) && !imagen.comercial
  const animar = mostrarCollage && !pausado && !movimientoReducido;

  return (
    <section
      className="portada"
      aria-label={imagen.comercial ? "Colección de temporada de El Vestidor" : "Colección Summer 2027 de El Vestidor"}
    >
      <Contenedor className="portada__contenedor">
        <div
          className={`portada__layout ${
            animar ? "portada__layout--animada" : ""
          }`}
        >
          <div className="portada__carrusel">
            <div className={`portada__escenario${mostrarCollage ? "" : " portada__escenario--comercial"}`}>
              {imagen.src && <picture key={imagen.src} className="portada__picture">
                {imagen.fuentes.map(fuente => <source key={fuente.media} {...fuente} />)}
                <img
                  className="portada__imagen"
                  srcSet={imagen.srcSet}
                  sizes={imagen.sizes}
                  src={imagen.src}
                  fetchPriority="high"
                  alt={imagen.alt}
                  onError={imagen.onError}
                  draggable="false"
                />
              </picture>}

              {mostrarCollage && <>
              <div
                className="portada__tarjeta portada__tarjeta--hamburguesa"
                aria-hidden="true"
              />

              <div
                className="portada__tarjeta portada__tarjeta--helado"
                aria-hidden="true"
              />
              </>}

              <div className="portada__contenido">
                <Boton
                  variante="promocional"
                  className="portada__boton"
                  onClick={() => {
                    window.location.href = "/catalogo";
                  }}
                >
                  DESCUBRÍ LA COLECCIÓN
                  <span aria-hidden="true"> →</span>
                </Boton>
              </div>

              {mostrarCollage && <button
                type="button"
                className="portada__pausa"
                aria-label={
                  pausado
                    ? "Reanudar animaciones"
                    : "Pausar animaciones"
                }
                aria-pressed={pausado}
                onClick={() => setPausado((actual) => !actual)}
              >
                {pausado ? "Reproducir" : "Pausar"}
              </button>}
            </div>
          </div>
        </div>
      </Contenedor>
    </section>
  );
}

export default Portada;
