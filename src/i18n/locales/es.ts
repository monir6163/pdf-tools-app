import type { DeepPartial, } from '../types';
import type { Translation } from './en';

const es: DeepPartial<Translation> = {
  common: {
    cancel: 'Cancelar',
    done: 'Listo',
    retry: 'Reintentar',
    delete: 'Eliminar',
    rename: 'Renombrar',
    save: 'Guardar',
    share: 'Compartir',
    open: 'Abrir',
    continue: 'Continuar',
    skip: 'Omitir',
    next: 'Siguiente',
    remove: 'Quitar',
    moveUp: 'Subir',
    moveDown: 'Bajar',
    rotate: 'Girar',
    pages_one: '{{count}} página',
    pages_other: '{{count}} páginas',
    files_one: '{{count}} archivo',
    files_other: '{{count}} archivos',
    outputName: 'Nombre del archivo',
    pickAnother: 'Elegir otro archivo',
  },
  tabs: { home: 'Inicio', scan: 'Escanear', files: 'Archivos', settings: 'Ajustes' },
  tools: {
    imageToPdf: { title: 'Imagen a PDF', desc: 'Convierte fotos en PDF' },
    pdfToImage: { title: 'PDF a imagen', desc: 'Exporta páginas a JPG o PNG' },
    merge: { title: 'Unir PDF', desc: 'Combina varios PDF' },
    split: { title: 'Dividir PDF', desc: 'Extrae o divide páginas' },
    compress: { title: 'Comprimir PDF', desc: 'Reduce el tamaño' },
    scan: { title: 'Escanear', desc: 'Escanea con la cámara' },
    edit: { title: 'Editar PDF', desc: 'Rotar, ordenar, texto y marca de agua' },
  },
  home: {
    greeting: '¿Qué quieres hacer?',
    recent: 'Archivos recientes',
    seeAll: 'Ver todo',
    noRecent: 'Los archivos que crees aparecerán aquí.',
    privacy: 'Todo se procesa en tu dispositivo. Nunca se suben archivos.',
  },
  settings: {
    title: 'Ajustes',
    theme: 'Tema',
    themes: { system: 'Sistema', light: 'Claro', dark: 'Oscuro' },
    language: 'Idioma',
    systemLanguage: 'Idioma del dispositivo',
  },
};

export default es;
