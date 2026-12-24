/*
  Se carga antes que contenido.js y es un script clásico a propósito: así un error
  de escritura en ese archivo llega a window.onerror con su número de línea.
  No usa módulos ni sintaxis moderna porque tiene que funcionar cuando todo lo demás falla.
*/
(function () {
  'use strict';
  var linea = 0;
  var fallo = false;

  document.documentElement.className += ' js';

  window.addEventListener('error', function (evento) {
    if (evento && evento.filename && /contenido\.js(\?|$)/.test(evento.filename)) {
      fallo = true;
      linea = evento.lineno || 0;
    }
  }, true);

  function mensaje() {
    if (fallo && linea) {
      return 'Hay un error de escritura en contenido.js, cerca de la línea ' + linea +
        '. Revisa esa línea y la de arriba: suele faltar una coma o una comilla.';
    }
    return 'No se pudo leer contenido.js. Revisa que el archivo exista, que empiece por ' +
      '"window.CONTENIDO = {" y que no le falte ninguna coma ni comilla.';
  }

  /* Si los módulos no llegaron a montar el menú, los enlaces vuelven a quedar a la vista. */
  window.addEventListener('load', function () {
    if (!document.querySelector('.menu-listo')) {
      document.documentElement.className = document.documentElement.className.replace(/(^| )js( |$)/, ' ');
    }
  });

  document.addEventListener('DOMContentLoaded', function () {
    var datos = window.CONTENIDO;
    if (!fallo && datos && typeof datos === 'object') return;
    var franja = document.createElement('div');
    franja.className = 'aviso-error';
    franja.id = 'aviso-error';
    franja.setAttribute('role', 'alert');
    franja.textContent = mensaje();
    document.body.insertBefore(franja, document.body.firstChild);
  });
})();
