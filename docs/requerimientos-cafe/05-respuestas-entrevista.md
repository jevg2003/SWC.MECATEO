# Respuestas de la entrevista (P-01 a P-12)

Fecha: 2026-11-30. Origen: preguntas abiertas de `01-requerimientos-reescritos.md`, sección 14.

| # | Decisión | Estado |
|---|---|---|
| P-01 | La alerta cubre las tres decisiones: café físico en bodega, fijar precio de compra y cobertura. | Decidido. Investigar técnicas reales (ver `04`). |
| P-02 | Umbral de backtesting aún no definido. Se acordará con el cliente antes de construir el modelo. | Pendiente cliente. Propuesta de `04`: batir el Brier de la frecuencia histórica fuera de muestra; si no, «sin señal». |
| P-03 | Una sola empresa (mono-tenant). Se elimina el multiempresa. | Decidido. |
| P-04 | No hay forma de conseguir contratos reales por ahora. | Pendiente cliente. La fórmula del PMP queda sin validar con caso real. |
| P-05 | Unidad y base de pago: no se sabe. | Pendiente. Requiere investigación con fuentes (carga 125 kg, factor de rendimiento 94 siguen «A VALIDAR»). |
| P-06 | Mezcla: conceptos fijos (ej. transporte) y en porcentaje (ej. comisiones, margen). | Decidido. Base del porcentaje por definir. |
| P-07 | El Usuario ve un rango aproximado (banda o semáforo) del PMP, sin cifra exacta. | Decidido. |
| P-08 | No se puede gastar dinero en el MVP: solo datos gratuitos, sin licencia de ICE. | Decidido. Implica cierre diario desde fuente libre; viabilidad de la fuente sin verificar. |
| P-09 | No hay Excel todavía. Se diseña plantilla propia. | Decidido. Reglas de error/duplicados por definir. |
| P-10 | Cooperativas y comercializadoras, de forma parcial; algunos competidores sin dato. | Decidido. Lista concreta pendiente. |
| P-11 | Noticias en español e inglés; RSS/Google News (pipeline existente, filtrado a café). | Decidido. Administración de fuentes por definir. |
| P-12 | Menos de 10 usuarios. | Decidido. Inicio de sesión con Cloudflare Access (supuesto sin confirmar). |
