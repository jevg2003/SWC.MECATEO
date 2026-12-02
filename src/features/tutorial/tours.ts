/**
 * Tutorials of the app: one per screen and a full tour that chains them. The copy is written here, in the code, and
 * never comes from data: Driver.js renders popover text as HTML.
 *
 * Rules for every text (checked by tours.test.ts): usted, no long dashes, a title of up to 6 words and a description of up to 25.
 * An `anchor` is the value of a `data-tour` attribute in the screen; a step without anchor is shown centered.
 */

export interface TourStep {
  anchor: string | null;
  title: string;
  text: string;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  /** Only an Administrator sees it, like the screen it points at. */
  admin?: boolean;
}

export type TourId = "precio" | "mercado" | "operaciones" | "competencia" | "entorno" | "asistente" | "configuracion";

export interface Tour {
  id: TourId;
  /** Name in the help menu. */
  label: string;
  /** Screen where the tour runs. The assistant lives in every screen, so its tour runs where the person is. */
  route: string | null;
  admin?: boolean;
  steps: TourStep[];
}

export const SHELL_STEPS: TourStep[] = [
  { anchor: "shell.menu", title: "Menú principal", text: "Precio máximo y Mercado para decidir, Operaciones y Competencia para registrar, y Avisos y noticias para el entorno.", side: "right" },
  { anchor: "shell.empresa", title: "Su empresa", text: "Cambie de empresa o cree otra desde aquí.", side: "right" },
  { anchor: "shell.ayuda", title: "Tutorial en cualquier momento", text: "Desde Ayuda puede repetir el tutorial de esta pantalla o el recorrido completo.", side: "bottom", align: "end" },
];

export const INTRO_STEP: TourStep = {
  anchor: null,
  title: "Bienvenido a Smart Work Core",
  text: "En pocos minutos verá cada pantalla y la decisión que ayuda a tomar. Puede salir cuando quiera.",
};

export const TOURS: readonly Tour[] = [
  {
    id: "precio",
    label: "Precio máximo",
    route: "/precio",
    steps: [
      { anchor: "precio.banda", title: "El precio máximo de hoy", text: "Es lo más que puede pagar hoy por una carga de café. Se publica cada día hábil, con su fecha.", side: "bottom" },
      { anchor: "precio.consulta", title: "Pruebe su propio precio", text: "Escriba lo que piensa pagar por carga y pulse Consultar. El semáforo le dice si está por debajo, en el límite o por encima.", side: "bottom" },
      { anchor: "precio.salud", title: "Qué tan al día está", text: "Esta línea avisa si falta algún dato del día, por ejemplo el precio de la FNC, y cuándo se reintenta.", side: "bottom" },
      { anchor: "precio.pestanas", title: "Cálculo, contratos y costos", text: "Solo el administrador ve estas pestañas. De ahí sale el precio máximo que ven los demás.", side: "bottom", admin: true },
    ],
  },
  {
    id: "mercado",
    label: "Mercado",
    route: "/mercado",
    steps: [
      { anchor: "mercado.precios", title: "Los tres precios de hoy", text: "La FNC, la bolsa de Nueva York y el dólar. Toque ¿qué es? en cada uno y mire la fecha y la fuente.", side: "bottom" },
      { anchor: "mercado.alertas", title: "Qué dicen los datos", text: "Las alertas señalan si conviene guardar o vender. Si dicen Sin señal, aún no hay evidencia suficiente.", side: "bottom" },
      { anchor: "mercado.grafica", title: "Cómo leer la gráfica", text: "Pase el dedo o el puntero por la línea para ver cada día. Los días sin dato quedan en blanco.", side: "top" },
      { anchor: "mercado.pestanas", title: "Histórico y estacionalidad", text: "Mire años anteriores y en qué meses el precio suele subir o bajar. Necesita tres años de datos.", side: "bottom" },
      { anchor: "mercado.corregir", title: "Corregir un precio", text: "Los precios llegan solos. Use esto solo si uno salió mal; su valor queda como corrección.", side: "left" },
    ],
  },
  {
    id: "operaciones",
    label: "Operaciones",
    route: "/operaciones",
    steps: [
      { anchor: "operaciones.pestanas", title: "Registro y comparación", text: "Registro lista sus compras y ventas. Comparar con el mercado muestra si pagó o vendió mejor que los demás.", side: "bottom" },
      { anchor: "operaciones.nueva", title: "Registrar una compra o venta", text: "Pulse Nueva operación y llene el formulario de la derecha. El asistente también puede llenarlo si se lo dicta.", side: "bottom", align: "end" },
      { anchor: "operaciones.importar", title: "Importar desde una hoja", text: "Suba un archivo .xlsx o .csv con varias operaciones. Antes de guardar verá cuáles filas tienen errores.", side: "bottom", align: "end" },
      { anchor: "operaciones.tabla", title: "Sus operaciones", text: "Cada fila trae fecha, cantidad, precio y contraparte. Las anuladas quedan visibles, con su motivo.", side: "top" },
    ],
  },
  {
    id: "competencia",
    label: "Competencia",
    route: "/competencia",
    steps: [
      { anchor: "competencia.lista", title: "Precios de otros compradores", text: "Almacafé llega solo cada día hábil. Los demás se registran a mano, con fecha y fuente.", side: "bottom" },
      { anchor: "competencia.registrar", title: "Registrar un precio", text: "Elija el competidor, el precio por carga, la fecha y de dónde sacó el dato.", side: "left" },
    ],
  },
  {
    id: "entorno",
    label: "Avisos y noticias",
    route: "/entorno",
    steps: [
      { anchor: "entorno.pestanas", title: "Avisos y noticias", text: "Los avisos nacen de sus reglas. Las noticias son titulares de medios colombianos sobre café.", side: "bottom" },
      { anchor: "entorno.contenido", title: "Qué mirar primero", text: "Abra un aviso para ver en qué se basa y marcarlo como revisado.", side: "top" },
    ],
  },
  {
    id: "asistente",
    label: "Asistente",
    route: null,
    steps: [
      { anchor: "shell.asistente", title: "Su asistente", text: "Responde con los datos de la aplicación y cita la fuente de cada cifra. Se abre aquí, en cualquier pantalla.", side: "bottom", align: "end" },
      { anchor: null, title: "Qué puede consultar", text: "Al abrirlo, usted decide si lee la pantalla, otras secciones, los documentos de la empresa o internet.", },
      { anchor: null, title: "Pregunte o adjunte un archivo", text: "Escriba su pregunta o adjunte un PDF. Si le dicta una compra, le prepara el registro para que usted lo confirme." },
    ],
  },
  {
    id: "configuracion",
    label: "Configuración",
    route: "/configuracion",
    admin: true,
    steps: [{ anchor: "configuracion.pestanas", title: "Reglas, usuarios y fuentes", text: "Aquí el administrador ajusta reglas, invita usuarios, sube documentos para el asistente y revisa el estado de las fuentes.", side: "bottom" }],
  },
];

export const tourById = (id: TourId): Tour => TOURS.find((tour) => tour.id === id)!;

/** The tour of the screen the person is on, if there is one. */
export const tourOfPath = (pathname: string): Tour | undefined => TOURS.find((tour) => tour.route !== null && pathname === tour.route);

export interface Segment {
  route: string | null;
  steps: TourStep[];
}

/** The full tour: welcome and menu, then every screen in order. The Administrator also gets Configuración. */
export function fullTour(isAdmin: boolean): Segment[] {
  const visible = (steps: TourStep[]) => steps.filter((step) => isAdmin || !step.admin);
  return [
    { route: "/precio", steps: [INTRO_STEP, ...SHELL_STEPS] },
    ...TOURS.filter((tour) => isAdmin || !tour.admin).map((tour) => ({ route: tour.route, steps: visible(tour.steps) })),
  ].filter((segment) => segment.steps.length > 0);
}

export function singleTour(id: TourId, isAdmin: boolean): Segment[] {
  const tour = tourById(id);
  return [{ route: tour.route, steps: tour.steps.filter((step) => isAdmin || !step.admin) }];
}
