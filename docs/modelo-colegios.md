# Modelo comercial para colegios: alta, pago y plazas

Análisis del 8 de diciembre de 2026 a partir del [informe internacional](../reports/) de programas y productos de lectura, del [estudio empresarial](negocio-empresarial.md) y del catálogo vigente. Los importes son **propuestas en soles con IGV incluido**; el cobro sigue deshabilitado hasta que el titular habilite un comercio.

## Qué fallaba en el modelo actual

El colegio compra bloques de 25 plazas a S/ 120 al mes, y en la práctica cada bloque se entiende como «un aula». Un colegio que quiere 1.º, 2.º y 3.º de primaria con tres aulas de 28 alumnos (84 lectores) necesita **4 bloques, S/ 480 al mes, y paga 16 plazas que no usa**. Además, la prueba de 14 días es más corta que el bimestre que necesita un docente para ver una tendencia de fluidez (6 a 8 mediciones), y al vencer el colegio pierde el acceso sin un camino gratuito para seguir.

## Propuesta

| Pregunta | Respuesta propuesta | Por qué |
| --- | --- | --- |
| ¿Hay que comprar para crear la cuenta del colegio? | **No.** El alta es gratuita y abre una **prueba completa de 6 semanas** con hasta 30 lectores y todas las funciones. | Epic School, Newsela Lite y Beanstack captan colegios con acceso gratuito; la tendencia de fluidez necesita al menos 6 semanas. |
| ¿Qué pasa al terminar la prueba? | Pasa a **Colegio gratuito**: 1 docente, 1 grupo, hasta 30 lectores, historial de 4 semanas, sin resumen imprimible. **No se borra nada.** | Un docente que ya usa la herramienta trae a las familias (en Perú el 67 % elige colegio por recomendación) y a la dirección. |
| ¿Qué se compra? | **Plazas de lector por colegio**, compartidas entre todos los grados, aulas y grupos. Grupos y docentes ilimitados; los docentes no ocupan plaza. | Elimina el «una cuenta, un aula» y el desperdicio de plazas. |
| ¿Cuánto cuesta? | **S/ 45 por lector al año lectivo** (marzo a diciembre) o **S/ 4,90 por lector al mes**. Mínimo 25 lectores. Tramos anuales: 1–100 lectores S/ 45; 101–300 S/ 40; más de 300 S/ 35. | Mantiene el precio actual por plaza llena (S/ 4,80) y premia el compromiso anual con un ahorro del 8 % frente al mensual. |
| ¿Y si llega un alumno más a mitad de año? | Se añade una plaza a **S/ 4,90 por cada mes restante** del año lectivo, sin comprar un bloque entero. | Responde a la idea de «unos 5 soles por niño más» sin penalizar al colegio. |
| ¿Cuándo se paga? | Al convertir la prueba o al inicio del año lectivo, por transferencia con factura; la renovación es anual. Las altas a mitad de año se prorratean. | Los colegios privados compran por año escolar, no por mes. |
| ¿Qué pasa al llegar al límite de plazas? | Los lectores actuales siguen leyendo; solo se bloquea dar de alta a uno nuevo, y el panel ofrece **Ampliar plazas** a la dirección. | Nunca se bloquea una lectura ya asignada (queja documentada contra Epic). |

### El ejemplo: 1.º a 3.º de primaria, 84 lectores

| Modelo | Cálculo | Año lectivo (10 meses) |
| --- | --- | ---: |
| Actual, bloques de 25 | 4 bloques × S/ 120 × 10 | S/ 4.800 (16 plazas sin usar) |
| Propuesto, mensual | 84 × S/ 4,90 × 10 | S/ 4.116 |
| Propuesto, anual | 84 × S/ 45 | **S/ 3.780 (−21 %)** |

Con un 18 % de IGV incluido, 8 prácticas al mes por lector a S/ 0,08 de coste técnico y S/ 0,40 de soporte prorrateado, el margen bruto por lector queda alrededor del **73 % (anual) y 75 % (mensual)**. Son supuestos del modelo financiero: hay que sustituirlos por costes observados en el piloto.

### Comparación con el mercado (por alumno y año, en soles)

| Producto | Referencia pública | Por alumno y año |
| --- | --- | ---: |
| Beanstack Starter | USD 295, hasta 100 alumnos | ≈ 11 |
| Raz-Plus | USD 248 por aula (28 alumnos) | ≈ 33 |
| **LeeContigo propuesto** | S/ 45 | **45** |
| Amira | ≈ USD 20 por alumno | ≈ 74 |
| Lexia Core5 | £ 27,91 por alumno (EEF, Reino Unido) | ≈ 131 |

Tipo de cambio supuesto: 1 USD = S/ 3,70 y 1 GBP = S/ 4,70. LeeContigo queda en el rango medio. Su diferencia es lectura acompañada en español con medición de fluidez, informe para la familia y apoyo al Plan Lector y la Hora de la Lectura (RM 679 y 680-2026), que desde 2026 obligan también a los colegios privados.

## Familias: cuándo se ofrece mejorar el plan

- El plan gratuito funciona sin límite de tiempo. Cuando una cuota se agota, el panel del adulto muestra qué se agotó, cuándo se renueva y el botón **Mejorar plan**, que lleva a la comparación con el plan sugerido.
- El niño nunca ve el aviso: si se agota la voz natural, sigue con la voz del dispositivo, y si se agotan las ilustraciones, con los dibujos.
- Al añadir un segundo lector en el plan gratuito o Individual, la respuesta sugiere Familia (3 perfiles) en lugar de un error genérico.

## Riesgos y cómo validarlo

1. **El precio es una hipótesis.** Validar con 6 a 10 directores en Lima: presupuesto anual de lectura, cuántos grados y alumnos, y qué precio por alumno consideran razonable frente al plan lector en papel.
2. **La conversión de la versión gratuita** puede ser baja si el docente no ve valor para la dirección. Medir cuántos colegios gratuitos con uso semanal piden presupuesto en 60 días.
3. **Facturación y vendedor**: antes de cobrar hay que definir la entidad vendedora, la facturación electrónica (SUNAT) y la pasarela. Hasta entonces, las licencias se conceden como pilotos.
4. **Abogado**: confirmar condiciones de renovación y cancelación según el Código de Protección y Defensa del Consumidor.
