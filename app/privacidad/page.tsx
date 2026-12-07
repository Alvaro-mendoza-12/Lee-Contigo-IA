import Link from "next/link";
import { supportEmail, supportLink } from "@/lib/support";
import { registrationPolicies } from "@/servidor-cuentas/registration-policies.mjs";
import styles from "./privacy.module.css";
export const metadata = { title: "Privacidad y uso de IA" };
export default function Privacy() {
  const controllerName = process.env.LEECONTIGO_PRIVACY_CONTROLLER_NAME?.trim();
  const controllerAddress =
    process.env.LEECONTIGO_PRIVACY_CONTROLLER_ADDRESS?.trim();

  return (
    <article className="container legal-page">
      <span className="small-label">UN ESPACIO PARA LEER CON TRANQUILIDAD</span>
      <h1>Privacidad y uso de IA</h1>
      <p className="legal-lead">
        Para abrir tus actividades, usa el código de tu acompañante. Inventa
        nombres y lugares al crear una historia.
      </p>
      <section className={styles.simple} aria-labelledby="privacy-simple-title">
        <h2 id="privacy-simple-title">Lo más importante</h2>
        <ul>
          <li>Si eres estudiante, entra con el código de tu acompañante.</li>
          <li>No escribas tu nombre, colegio ni dirección.</li>
          <li>
            Para crear con IA, pide a una persona adulta que abra su cuenta.
          </li>
          <li>Las pistas pueden equivocarse. Compáralas con el cuento.</li>
          <li>
            Tus libros, puntos y página se recuerdan aquí. Puedes borrarlos.
          </li>
        </ul>
      </section>
      <details className={styles.details}>
        <summary>Para familias y docentes</summary>
        <div className={styles.detailsContent}>
          <p>
            Versión del aviso de privacidad {registrationPolicies.privacyVersion}.
          </p>
          {controllerName && controllerAddress && (
            <>
              <h2>Responsable del tratamiento</h2>
              <p>
                <strong>{controllerName}</strong>, con domicilio en{" "}
                {controllerAddress}. Para ejercer tus derechos, escribe a{" "}
                <a href={supportLink("Consulta de privacidad de LeeContigo")}>
                  {supportEmail}
                </a>
                .
              </p>
            </>
          )}
          <h2>La cuenta de la persona adulta</h2>
          <p>
            La presentación y los planes son públicos. Para acceder a la
            biblioteca, las actividades y las pistas necesitas una sesión. Los
            proveedores externos de creación, ilustración y voz requieren una
            cuenta adulta. La síntesis de voz del dispositivo depende del
            navegador.
          </p>
          <p>
            LeeContigo tiene su propio servicio de cuentas para adultos. Al
            registrarte conserva tu correo, un identificador de cuenta, la fecha
            en que confirmaste tu mayoría de edad, el espacio que creaste, el
            tipo de institución cuando corresponda y una huella protegida de tu
            contraseña. Las nuevas cuentas también registran cuándo confirmaste
            la lectura de este aviso y la aceptación de las condiciones, con la
            versión de cada documento. Tu correo y contraseña no se envían a
            los proveedores de IA. La cuenta se conserva hasta la baja. Puedes
            solicitarla al soporte de LeeContigo.
          </p>
          <p>
            Una cuenta nueva conserva su correo pendiente de confirmar hasta que
            acredites que controlas el buzón. Para unirte a espacios o invitar a
            otras personas se comprueba esa confirmación. Los códigos y claves
            de respaldo se guardan mediante huellas. Soporte nunca te pedirá tu
            contraseña.
          </p>
          <p>
            La cookie de sesión dura hasta 30 minutos. Al cerrar sesión, se
            retira del navegador y se pide al servidor que revoque el acceso. Si
            el servidor está desconectado, verás un aviso y la sesión caducará a
            su hora. Puedes solicitar un código desde{" "}
            <Link href="/cuenta?accion=recuperar">Recuperar el acceso</Link>.
            Allí encontrarás ayuda si necesitas comprobar tu titularidad con
            soporte. El código de invitación dura 72 horas y el de recuperación
            15 minutos. Cada uno se usa una vez.
          </p>
          <p>
            Los libros, las marcas y las recompensas del navegador se guardan
            por cuenta adulta o perfil lector. Las preferencias de sonido o
            tipografía pueden compartirse en el mismo navegador. Los marcadores
            anteriores a esta separación quedan en el navegador y no se vinculan
            a una cuenta. En un equipo compartido, cierra la sesión antes de
            pasar el dispositivo a otra persona.
          </p>
          <h2>Perfiles familiares y escolares</h2>
          <p>
            La beta admite únicamente perfiles ficticios. Al crearlos, el adulto
            confirma ese uso y queda constancia de la declaración y su fecha. Un
            perfil antiguo requiere revisión del titular antes de volver a
            practicar. Esta declaración sirve para la prueba técnica. La
            incorporación de expedientes reales requiere otra autorización.{" "}
            <Link href="/privacidad/colegios">Consultar el proceso y el aviso escolar</Link>.
          </p>
          <p>
            Cuando un adulto crea un espacio con licencia, el servidor guarda
            sus miembros, plazas, concesiones de piloto y periodos de acceso. La
            muestra de pago funciona en el navegador. El adulto usa un alias
            para cada lector. Evita introducir nombres completos, fechas de
            nacimiento, direcciones o datos de salud en perfiles y materiales.
          </p>
          <p>
            El aula recuerda los grupos, niveles, materiales, actividades
            asignadas y resultados de comprensión en el servidor de LeeContigo.
            En las preguntas de opción múltiple guarda las opciones elegidas
            para que el adulto autorizado pueda orientar la próxima práctica.
            El adulto puede guardar una meta semanal de actividades y
            observaciones sobre tres habilidades. Los adultos autorizados del
            espacio pueden consultarlos. Comparte el código de lector únicamente
            con quien vaya a realizar sus actividades. Cada familia o colegio
            debe acordar las autorizaciones antes de usar el servicio con
            menores. Para acceso, corrección o baja, contacta por el canal
            adulto que atiende tu piloto. El buzón de soporte es{" "}
            <a href={supportLink("Privacidad en LeeContigo")}>{supportEmail}</a>
            .
          </p>
          <p>
            En la ruta individual, una persona adulta puede indicar o corregir
            un interés, una habilidad acordada y una franja de edad orientativa
            del perfil ficticio. También puede anotar, corregir o quitar los
            minutos de lectura que observó durante la semana. La aplicación no
            cronometra la sesión. Los minutos no intervienen en la recomendación
            de dificultad.
          </p>
          <p>
            Estas preferencias y anotaciones se incluyen en el expediente
            exportable y se eliminan al borrar el perfil. Al preparar un
            borrador con IA desde la ruta, el servicio recibe una idea del
            catálogo y una dificultad elegidas por el adulto. El alias, el
            historial y los adjuntos permanecen en LeeContigo. El adulto revisa
            y confirma el contenido antes de asignarlo.
          </p>
          <p>
            El servicio registra la cantidad de asignaciones semanales por
            espacio y las solicitudes de creación con IA por cuenta adulta. Los
            contadores facilitan el acceso según el plan y se usan para aplicar
            límites del servicio.
          </p>
          <h2>Conservación y ejercicio de derechos</h2>
          <p>
            En Cuenta de acompañante puedes descargar tu correo, la fecha de
            declaración de mayoría de edad y tus membresías. En el aula, el
            titular puede corregir el alias y descargar las actividades, metas y
            observaciones de un lector. Archivar conserva estos datos y libera
            la plaza. Eliminar el perfil archivado borra su progreso en la base
            activa.
          </p>
          <p>
            Los códigos de estudiante vencen a los 15 minutos y su sesión dura
            hasta 30 minutos. La licencia puede acortar estos tiempos. Al final
            del ensayo, el titular revisa los perfiles ficticios y solicita la
            baja de las cuentas que ya no necesita. Las copias restringidas
            tienen su propio ciclo de conservación. Antes de volver a abrir una
            copia se deben reaplicar las bajas posteriores.
          </p>
          <p>
            El equipo verifica por un canal adulto la identidad y el alcance de
            cada solicitud de acceso, rectificación, oposición o eliminación.
            Escribe primero sin adjuntar expedientes. Las condiciones vigentes
            del piloto se pueden consultar en{" "}
            <Link href="/condiciones">Condiciones de la beta</Link>.
          </p>
          <p>
            Al retirar un material de la biblioteca privada se quita el texto y
            las actividades pendientes. Las actividades ya terminadas conservan
            sus resultados con un título neutro en los informes.
          </p>
          <p>
            Si eliges un PDF, el libro se abre en tu dispositivo y puedes
            revisar el fragmento antes de añadirlo a la actividad. Adjunta solo
            textos propios o autorizados para ese grupo y revisa su contenido
            antes de asignarlos. Las actividades del aula se presentan
            directamente al lector. Los materiales del aula se mantienen fuera
            de los servicios de IA y del catálogo público.
          </p>
          <h2>Qué ocurre en la biblioteca</h2>
          <p>
            Las respuestas seleccionadas y los intentos de las preguntas se usan
            en memoria. No se guardan en una base de datos ni en el
            almacenamiento del navegador. Este navegador recuerda el paso de
            las preguntas del catálogo para que puedas retomarlas con el mismo
            perfil. Puedes borrarlo desde «Borrar mi progreso». Los puntos,
            las últimas páginas y los libros
            creados tienen guardados locales distintos, descritos a
            continuación. Los resultados de las actividades asignadas en el aula
            se guardan por separado en el perfil de lector.
          </p>
          <h2>Puntos y últimas páginas en este navegador</h2>
          <p>
            El navegador guarda en localStorage los puntos de experiencia y los
            identificadores de las recompensas recibidas: motivo, cuento, nivel
            y, cuando corresponde, pregunta. Esto permite recordar los cuentos
            leídos y los desbloqueos. No se incluyen las opciones seleccionadas
            ni el texto de las respuestas. Estos datos permanecen hasta que uses
            «Borrar mi progreso» en Ajustes o borres los datos del sitio.
          </p>
          <p>
            Para retomar una lectura se conservan hasta ocho marcas durante
            siete días desde su último guardado. Cada marca contiene solo el
            origen e identificador del libro, nivel, párrafo, palabra y momento
            del guardado; no incluye el título, texto, idea original ni
            respuestas. Las marcas vencidas se eliminan al consultar de nuevo
            este guardado. Si no visitas la web, pueden permanecer físicamente
            hasta la siguiente consulta o hasta que borres los datos del sitio.
            No se envían a los modelos de IA.
          </p>
          <p>
            «Leer desde el inicio» quita la marca de ese libro y nivel. «Borrar
            mi progreso» elimina los puntos y las marcas; borrar un libro creado
            elimina también su marca. No hay sincronización entre dispositivos.
            Quien vuelva con el mismo perfil y navegador puede retomar sus
            libros.
          </p>
          <p>
            En las herramientas de lectura, este navegador puede guardar el
            paso alcanzado para que retomes la práctica con el mismo perfil.
            Esto incluye las prácticas del taller que te asignaron.
            El guardado contiene el identificador de la práctica y un número de
            avance. Puedes eliminarlo con «Borrar mi progreso». El texto que
            escribas, las opciones elegidas y el orden de las frases se usan en
            memoria mientras la página está abierta.
          </p>
          <h2>Qué se envía al solicitar una pista</h2>
          <p>
            El navegador envía solo identificadores de relato y pregunta, nivel,
            número de pista y modo de apoyo: explorar o volver a intentarlo. El
            servidor recupera el título, relato, pregunta, habilidad y fragmento
            de evidencia del catálogo y puede enviarlos a un modelo mediante
            Vercel AI Gateway. No envía las opciones ni la respuesta
            seleccionada. La solicitud permite usar Gemini y, si no responde,
            GPT-5.4 Nano. Gemini puede servirse mediante Google o Google Vertex
            AI; GPT-5.4 Nano, mediante OpenAI o Azure. La selección depende de
            las rutas disponibles en AI Gateway. Como respaldo, el servidor
            puede usar OpenRouter con modelos gratuitos. Si ambos servicios
            fallan y hay cuota disponible, el servidor puede usar Llama 3.3 70B
            mediante Cloudflare Workers AI con las mismas validaciones de
            formato y contenido. En OpenRouter se solicita excluir proveedores
            que declaran usar el contenido para entrenamiento; esto no garantiza
            que no exista retención técnica. Consulta su{" "}
            <a
              href="https://openrouter.ai/docs/guides/privacy/provider-logging"
              target="_blank"
              rel="noreferrer"
            >
              política de proveedores
            </a>
            . El catálogo de AI Gateway consultado no marca estas rutas como
            compatibles con el filtro de no entrenamiento, así que no lo
            activamos. Revisa las políticas de cada proveedor; no prometemos que
            sus datos se excluyan de otros usos ni que no se conserven. En este
            recorrido no enviamos el nombre, la voz, una respuesta libre ni un
            identificador de estudiante.
          </p>
          <h2>Crear un libro ilustrado</h2>
          <p>
            Si usas «Crea tu cuento», la idea breve y el nivel elegido se envían
            a un modelo de IA para escribir la historia y sus preguntas. Vercel
            AI Gateway intenta Gemini 3.8 Flash y, si no está disponible, puede
            probar GPT-5.4 Nano. Google o Google Vertex AI pueden servir el
            primer modelo; OpenAI o Azure pueden servir el respaldo. Las
            políticas y condiciones de cada proveedor pueden variar. Si AI
            Gateway falla, puede intentarse mediante OpenRouter con modelos
            gratuitos y las mismas validaciones. Antes de crear el cuento,
            OpenRouter también revisa la idea para detectar contenido infantil
            inadecuado expresado de forma directa o indirecta; después revisa el
            cuento completo. Estas revisiones usan modelos configurados con
            precio máximo cero y recopilación de datos denegada. Si no están
            disponibles, no generamos el cuento. OpenRouter procesa esos textos
            según sus propias condiciones. Cloudflare Workers AI puede actuar
            como último respaldo para escribir el cuento, preparar sus escenas o
            explicar un pasaje. En ese caso recibe la idea ficticia o el texto
            necesario para esa función, el nivel y las instrucciones
            pedagógicas. No se envían respuestas elegidas ni un perfil del
            estudiante. Consulta la{" "}
            <a
              href="https://cloud.google.com/privacy"
              target="_blank"
              rel="noreferrer"
            >
              política de privacidad de Google Cloud
            </a>
            ,{" "}
            <a
              href="https://developers.openai.com/api/docs/guides/your-data"
              target="_blank"
              rel="noreferrer"
            >
              controles de datos de la API de OpenAI
            </a>
            , la{" "}
            <a
              href="https://privacy.microsoft.com/privacystatement"
              target="_blank"
              rel="noreferrer"
            >
              política de privacidad de Microsoft
            </a>{" "}
            y las políticas del proveedor seleccionado. El filtro de no
            entrenamiento no se activa y no se fuerza retención cero. El
            proveedor de IA y el alojamiento pueden procesar las solicitudes y
            datos técnicos según sus propias condiciones. Las ilustraciones se
            preparan automáticamente mediante el recorrido descrito más abajo.
          </p>
          <h2>Mis libros: guardado temporal en este dispositivo</h2>
          <p>
            Los libros que creas se guardan automáticamente en una base local
            del navegador (IndexedDB), junto con su nivel e ilustraciones. Están
            disponibles durante siete días desde su creación. Al volver a abrir
            este espacio se eliminan los registros vencidos. Si no abres la web,
            el navegador puede conservar físicamente esos registros hasta la
            siguiente visita o hasta que borres sus datos.
          </p>
          <p>
            El guardado no incluye la idea original, respuestas, intentos ni un
            perfil del niño. No sincroniza libros entre dispositivos ni los sube
            a una cuenta. Otras personas que usen el mismo navegador pueden
            abrirlos. Puedes borrar un libro o todos desde «Mis libros», o
            borrar los datos del sitio en tu navegador. La navegación privada,
            la falta de espacio o la limpieza del navegador pueden impedir el
            guardado o eliminar los libros antes. Si falla, podrás seguir
            leyendo mientras la página esté abierta.
          </p>
          <p>
            En el taller de historias de estudiantes, el navegador conserva el
            borrador durante siete días desde la última elección de una escena.
            «Guardar mi libro» conserva una versión por separado durante siete
            días. Se recuerdan las escenas y la página en ese perfil y
            navegador. Puedes descartar el borrador o borrar el libro desde el
            taller.
          </p>
          <p>
            El cuento incluye tres tipos de preguntas —buscar información,
            inferir y encontrar la idea principal— y dos pistas graduadas por
            pregunta. Estas se generan junto con el cuento. Al elegir una
            respuesta, la página la compara en memoria; no la envía a la IA ni
            hace otra llamada al modelo. Si la respuesta no coincide, el tutor
            muestra una pista y el párrafo que puede ayudar. Las respuestas y
            los intentos no se guardan.
          </p>
          <p>
            La creación combina avisos locales mientras escribes, validación del
            servidor, revisión semántica de la idea y revisión del cuento
            generado. Intenta bloquear datos personales, malas palabras,
            contenido adulto, violencia y solicitudes que intenten disfrazarlos.
            Puede equivocarse o no reconocer todos los nombres, datos ni formas
            de expresión. No escribas información real: inventa personajes y
            lugares. Una persona adulta debe revisar la idea y leer el resultado
            junto contigo. Si el cuento incluye algo extraño, cierra la página y
            crea otro.
          </p>
          <h2>Ayuda para una palabra, frase o párrafo</h2>
          <p>
            Seleccionar texto no hace una llamada a la IA. Al pulsar «Ayúdame
            con esta parte» o «Ayuda con este párrafo», el servidor reconstruye
            el pasaje del catálogo o verifica la autorización de un párrafo de
            un libro creado. Puede enviar a AI Gateway u OpenRouter el párrafo,
            la parte seleccionada, el nivel y la etapa de ayuda. No enviamos una
            respuesta libre ni grabamos voz. La explicación, el ejemplo y la
            pregunta guiada pueden contener errores y deben contrastarse con el
            relato. Si el servicio falla, mostramos una ayuda preparada
            identificada como tal. Los fragmentos de cuentos creados no se
            guardan en la caché de ayuda del servidor; los resultados de
            catálogo se reutilizan por un periodo corto. No guardamos un
            historial personal de las consultas.
          </p>
          <h2>Ilustraciones con personajes</h2>
          <p>
            Los libros nuevos muestran de inmediato composiciones vectoriales de
            personajes, objetos y lugares. El servidor puede pedir un plan de
            seis escenas a la IA y, cuando Cloudflare Workers AI está
            configurado, enviar los párrafos autorizados y la descripción
            ficticia de los personajes a FLUX.1 schnell para generar seis
            imágenes. En esta solicitud de ilustración se envía el relato
            revisado. Las imágenes generadas pueden no representar exactamente
            el relato y no sustituyen su texto. Si el proveedor falla o se agota
            su cuota, conservamos las composiciones vectoriales. Las imágenes y
            el plan se guardan con el libro en este navegador durante el periodo
            indicado. Los libros anteriores conservan sus ilustraciones.
            Consulta las{" "}
            <a
              href="https://developers.cloudflare.com/workers-ai/platform/data-usage/"
              target="_blank"
              rel="noreferrer"
            >
              condiciones de datos de Workers AI
            </a>
            ; no prometemos retención cero de todos los proveedores implicados.
          </p>
          <h2>Escuchar una página o una ayuda</h2>
          <p>
            Al pulsar «Escuchar», el texto de esa página puede enviarse a
            ElevenLabs para generar una narración en español. Puedes elegir
            entre George, Sarah y Daniel; la preferencia de voz se recuerda
            localmente hasta que borres los datos del sitio. No enviamos la voz
            del niño, sus respuestas ni identificadores de estudiante. Los
            párrafos de libros nuevos llevan una autorización del servidor; los
            libros antiguos pueden usar directamente la voz del dispositivo. Las
            grabaciones de los niños no se solicitan ni se capturan.
          </p>
          <p>
            En «No entendí», «Escuchar ayuda» puede enviar a ElevenLabs la
            explicación, el ejemplo y la pregunta guiada que acabas de recibir.
            Utiliza la misma voz elegida para el libro. El servidor autoriza ese
            texto exacto durante diez minutos; no admite texto libre para
            narrar. Si no hay autorización o el servicio falla, se intenta la
            voz del dispositivo. No se añade un perfil ni se guardan las dudas
            del niño.
          </p>
          <p>
            ElevenLabs puede procesar y conservar el texto y el audio según sus
            condiciones; el plan de demostración no ofrece una garantía de
            retención cero. El servidor reutiliza temporalmente audio de cuentos
            del catálogo, y el navegador reutiliza hasta seis páginas durante la
            sesión. Si el servicio falla o llega a su límite, se intenta la
            síntesis de voz del dispositivo. El estado del lector indica cuándo
            usa esa alternativa. Narración con ElevenLabs: elevenlabs.io.
            Consulta su{" "}
            <a
              href="https://elevenlabs.io/privacy-policy"
              target="_blank"
              rel="noreferrer"
            >
              política de privacidad
            </a>
            . El audio de esta demo se utiliza bajo las condiciones del plan
            configurado; el uso comercial necesita la licencia correspondiente.
          </p>
          <h2>Pistas con IA y pistas preparadas</h2>
          <p>
            Cada pista indica su origen. Las pistas con IA pueden contener
            errores: compruébalas con el relato. Ante un fallo se muestra una
            pista preparada. No es una herramienta de diagnóstico ni una
            evaluación escolar.
          </p>
          <h2>Preferencias de lectura y guía</h2>
          <p>
            Este navegador recuerda el tamaño de letra, la voz elegida, si
            activaste los sonidos o la música, si animas las páginas y si ya
            viste la guía de la luciérnaga. Los sonidos y la música empiezan
            apagados; puedes cambiarlos en Ajustes. Estas preferencias no
            contienen nombres ni respuestas y no se envían a los modelos de IA.
            La música se genera en el dispositivo y baja de volumen durante la
            narración. Puedes borrar las preferencias desde los datos del sitio
            en tu navegador y volver a abrir la guía con «?» o desde Ajustes.
          </p>
          <h2>Seguridad y datos técnicos</h2>
          <p>
            El alojamiento procesa las solicitudes necesarias para servir la
            web. LeeContigo limita temporalmente las llamadas de IA y voz
            mediante el identificador seudónimo de la cuenta adulta. El servicio
            de cuentas limita los intentos de acceso. No usamos publicidad,
            rastreadores de marketing ni cookies de perfilado. Los límites de
            creación se aplican por instancia y durante un periodo corto; no
            equivalen a una cuota global ni a un control parental.
          </p>
          <p>
            Para resolver fallos de IA, los registros técnicos pueden conservar
            el modelo, el tipo de error, el código de estado, el uso de tokens y
            un identificador de generación del proveedor. En errores de formato
            también se conserva la longitud de la salida, no su texto. No
            registramos con esos eventos la idea del cuento, el relato, las
            opciones que elegiste ni el texto de la pista.
          </p>
          <h2>Acompañamiento y pruebas</h2>
          <p>
            El contenido es de demostración y está pendiente de revisión
            pedagógica. Un piloto que recoja información personal de menores
            requerirá un protocolo, revisión de privacidad y consentimiento
            aplicable. El botón para descartar una pista solo actúa en esta
            sesión y no envía un reporte.
          </p>
          <h2>Volver a empezar</h2>
          <p>
            Al recargar se pierden los borradores y las respuestas de las
            prácticas libres. El paso ya completado se puede retomar en el
            mismo navegador. Tus libros permanecen en «Mis libros» durante el
            periodo indicado. Usa sus botones de borrado para quitarlos antes.
            También puedes cerrar la sesión de adulto desde{" "}
            <Link href="/cuenta">Cuenta de adulto</Link>.
          </p>
        </div>
      </details>
      <Link className="button button-outline" href="/">
        Volver a las historias
      </Link>
    </article>
  );
}
