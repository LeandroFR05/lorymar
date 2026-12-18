## Flujo del detalle de cada producto
1-Presionamos en un ProductCard
2-Accedemos a ProductPage -> Llama a useVarietyDetail() con los parámetros de variedad y producto.
3-En varietyQuery.js se hace la consulta a la bd.
4-Se llama a buildVarietyDetail() para construir los datos de manera adecuada.
5-El detalle de ese producto llega a ProductPage.
6-Le pasa la información a ProductInformation que muestra los resultados con la librería shadcn.