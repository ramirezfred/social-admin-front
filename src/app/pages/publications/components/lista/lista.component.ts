import { Component, OnInit, Output, EventEmitter } from '@angular/core';
import { ToasterService, ToasterConfig, Toast, BodyOutputType } from 'angular2-toaster';
import 'style-loader!angular2-toaster/toaster.css';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';

import { PublicationService } from '../../../../services/publications/publication.service';
import { Publication } from '../../../../@core/models/publication.model';

import { SocialApiService } from '../../../../services/social/api/api.service';
import { SesionService } from '../../../../services/sesion/sesion.service';

@Component({
  selector: 'app-lista',
  templateUrl: './lista.component.html',
  styleUrls: ['./lista.component.scss']
})
export class ListaComponent implements OnInit {

  // ---- Alertas ----
  config: ToasterConfig;
  position = 'toast-top-right';
  animationType = 'fade';
  timeout = 5000;
  toastsLimit = 5;
  isNewestOnTop = true;
  isHideOnClick = true;
  isDuplicatesPrevented = false;
  isCloseButton = true;

  public loading = false;

  listado: Publication[] = [];
  filteredItems: Publication[] = [];
  inputTermino = '';

  // Paginación
  pages: number = 4;
  pageSize: number = 20;
  pageNumber: number = 0;
  currentIndex: number = 1;
  items: Publication[] = [];
  pagesIndex: Array<number> = [];
  pageStart: number = 1;

  // Modal eliminar
  modalRef: any;
  selectObj: Publication = null;
  modalEliminarVisible = false;

  // Modal previsualizar
  modalPrevisualizarVisible = false;
  compartiendo = false;

  // ---- Modo aleatorio ----
  modoAleatorio = true;
  publicacionActual: Publication = null;
  indicesUsados: number[] = [];
  historial: Publication[] = [];

  @Output() cont_publications_event : EventEmitter<number> = new EventEmitter();

  public empleados: any[] = []; // Cargar desde un servicio
  public userIdSel: string; // Valor inicial
  public userNombreSel: string; // Valor inicial

  userId: any;
  userRole = 0;

  @Output() editarPublicacionEvent = new EventEmitter<any>();

  constructor(
    private modalService: NgbModal,
    private toasterService: ToasterService,
    private publicationService: PublicationService,
    private api_serv: SocialApiService,
    private sesion_serv: SesionService
  ) {

    this.userId = this.sesion_serv.getUserId();
    this.userRole = this.sesion_serv.getUserRol();

    this.userIdSel = ((this.sesion_serv.getUserId()) ? this.sesion_serv.getUserId() : 0).toString();

    this.userNombreSel = this.sesion_serv.getUserNombre();

  }

  ngOnInit() {
    this.cont_publications_event.emit(0);
    
    //Admin
    this.getListado();
    if (this.userRole === 1) {
      setTimeout(() => {
        this.getEmpleados();
      }, 1500);
    }
    
  }

  private showToast(type: string, title: string, body: string) {
    this.config = new ToasterConfig({
      positionClass: this.position,
      timeout: this.timeout,
      newestOnTop: this.isNewestOnTop,
      tapToDismiss: this.isHideOnClick,
      preventDuplicates: this.isDuplicatesPrevented,
      animation: this.animationType,
      limit: this.toastsLimit,
    });
    const toast: Toast = {
      type: type,
      title: title,
      body: body,
      timeout: this.timeout,
      showCloseButton: this.isCloseButton,
      bodyOutputType: BodyOutputType.TrustedHtml,
    };
    this.toasterService.popAsync(toast);
  }

  open(modal) {
    this.modalRef = this.modalService.open(modal, {
      size: 'lg',
      backdrop: 'static',
      container: 'nb-layout',
      keyboard: false
    });
  }

  tratarError(msg: any) {
    const errorMsg = (msg.error && msg.error.message) ||
                     (msg.error && msg.error.error) ||
                     'Ocurrió un error inesperado';
    if (msg.status == 400 || msg.status == 401) {
      this.showToast('warning', 'Warning!', errorMsg);
    } else if (msg.status == 404) {
      this.showToast('info', 'Info!', errorMsg);
    } else {
      this.showToast('error', 'Error!', errorMsg);
    }
  }

  //#region Tabla
  init() {
    this.currentIndex = 1;
    this.pageStart = 1;
    this.pages = 4;
    this.pageNumber = parseInt('' + (this.filteredItems.length / this.pageSize));
    if (this.filteredItems.length % this.pageSize != 0) {
      this.pageNumber++;
    }
    if (this.pageNumber < this.pages) {
      this.pages = this.pageNumber;
    }
    this.refreshItems();
  }

  FilterByTermino() {
    if (this.inputTermino != '') {
      this.filteredItems = this.listado.filter(item =>
        item.supplier.razon_social.toUpperCase().includes(this.inputTermino.toUpperCase()) ||
        item.texto.toUpperCase().includes(this.inputTermino.toUpperCase())
      );
    } else {
      this.filteredItems = this.listado;
    }
    this.init();
  }

  fillArray(): any {
    var obj = new Array();
    for (var index = this.pageStart; index < this.pageStart + this.pages; index++) {
      obj.push(index);
    }
    return obj;
  }

  refreshItems() {
    this.items = this.filteredItems.slice(
      (this.currentIndex - 1) * this.pageSize,
      this.currentIndex * this.pageSize
    );
    this.pagesIndex = this.fillArray();
  }

  prevPage() {
    if (this.currentIndex > 1) { this.currentIndex--; }
    if (this.currentIndex < this.pageStart) { this.pageStart = this.currentIndex; }
    this.refreshItems();
  }

  nextPage() {
    if (this.currentIndex < this.pageNumber) { this.currentIndex++; }
    if (this.currentIndex >= (this.pageStart + this.pages)) {
      this.pageStart = this.currentIndex - this.pages + 1;
    }
    this.refreshItems();
  }

  setPage(index: number) {
    this.currentIndex = index;
    this.refreshItems();
  }

  //#endregion

  onEmpleadoChange(idEmpleado: string) {

    if(idEmpleado === '1'){
      this.userNombreSel = 'Admin';
    }else{
      const empleadoEncontrado = this.empleados.find((emp: any) => emp.id === Number(idEmpleado));

      this.userNombreSel = empleadoEncontrado ? empleadoEncontrado.nombre : '';
    }

    this.refrescarModoAleatorio(); // Recarga la tabla con el filtro
  }

  limpiar(){
    this.userIdSel = '1';
    this.userNombreSel = 'Admin';
    this.refrescarModoAleatorio(); // Recarga la tabla con el filtro
  }

  getEmpleados(): void {

    this.empleados = [];
    
    var that = this;

    this.api_serv.getQuery(`plaza_vestido/employees`)
    .subscribe({
      next(response : any) {
        // console.log(response);
        that.empleados = response.data;

      },
      error(msg) {
        console.log(msg);
        that.tratarError(msg);
      }
    });

  }

  // ---- API ----
  getListado(): void {
    this.listado = [];
    this.filteredItems = this.listado;
    this.init();
    this.loading = true;

    var that = this;

    let userId = Number(this.userIdSel);

    this.publicationService.index(userId)
    .subscribe({
      next(response: Publication[]) {
        
        // Ordenar: no aprobadas primero
        that.listado = response.sort((a: any, b: any) => {
          const aA = a.aprobada ? 1 : 0;
          const bA = b.aprobada ? 1 : 0;
          return aA - bA;
        });

        that.filteredItems = that.listado;
        that.init();
        that.loading = false;

        if (that.listado.length == 0) {
          that.showToast('info', 'Info!', 'No hay publicaciones pendientes.');
        } else if (that.modoAleatorio) {
          // Al refrescar en modo aleatorio, reiniciar y mostrar una nueva publicación
          that.indicesUsados = [];
          that.historial = [];
          that.siguienteAleatoria();
        }

        console.log('Listado de publicaciones cargado:', that.listado);

        that.cont_publications_event.emit(that.listado.length);
      },
      error(msg) {
        that.loading = false;
        that.tratarError(msg);
      }
    });
  }

  // ---- Refrescar en modo aleatorio ----
  refrescarModoAleatorio(): void {
    this.publicacionActual = null;
    this.indicesUsados = [];
    this.historial = [];
    this.cont_publications_event.emit(0);
    this.getListado();
  }

  // ---- Publicar ----

  private async obtenerBlobs(pub: Publication): Promise<File[]> {
    return Promise.all(
      pub.images.map(async (img: any, i: number) => {
        // Si la url es base64 (offline) o URL normal (online)
        const res  = await fetch(img.url);
        const blob = await res.blob();
        return new File([blob], `imagen_${i}.jpg`, { type: blob.type });
      })
    );
  }

  // ---- Eliminar ----
  abrirModalEliminar(item: Publication, modal: any) {
    this.selectObj = item;
    this.modalEliminarVisible = true;
    this.modalRef = this.modalService.open(modal, {
      // size: 'sm',
      backdrop: 'static',
      container: 'nb-layout',
      keyboard: false
    });
  }

  cerrarModalEliminar() {
    this.modalEliminarVisible = false;
    this.selectObj = null;
    if (this.modalRef) { this.modalRef.close(); }
  }

  confirmarEliminar(): void {
    this.loading = true;
    var that = this;
    const eliminandoEnModoAleatorio = that.modoAleatorio;

    this.publicationService.destroy(this.selectObj.id)
    .subscribe({
      next() {
        that.loading = false;
        // that.showToast('success', 'Success!', 'Publicación eliminada.');
        that.cerrarModalEliminar();

        if (eliminandoEnModoAleatorio) {
          // Sacar del listado local y pasar a la siguiente sin recargar todo
          const idEliminado = that.selectObj ? that.selectObj.id : null;
          that.listado = that.listado.filter(p => p.id !== idEliminado);
          that.filteredItems = that.listado;
          that.init();
          that.siguienteAleatoria();
          that.cont_publications_event.emit(that.listado.length);
        } else {
          that.getListado();
        }
      },
      error(msg) {
        that.loading = false;
        that.tratarError(msg);
      }
    });
  }

  activarModoAleatorio(): void {
    if (this.listado.length === 0) {
      this.showToast('info', 'Info!', 'No hay publicaciones disponibles.');
      return;
    }
    this.indicesUsados = [];
    this.modoAleatorio = true;
    this.siguienteAleatoria();
  }

  desactivarModoAleatorio(): void {
    this.modoAleatorio = false;
    this.publicacionActual = null;
    this.indicesUsados = [];
    this.getListado();
  }

  siguienteAleatoria(): void {
    // 1. Priorizar las NO aprobadas que aún no se hayan usado
    const noAprobadasDisponibles = this.listado
      .map((p, i) => ({ p, i }))
      .filter(x => !x.p.aprobada && !this.indicesUsados.includes(x.i))
      .map(x => x.i);

    let randomIndex: number;

    if (noAprobadasDisponibles.length > 0) {
      // Hay no aprobadas disponibles → elegir entre ellas
      randomIndex = noAprobadasDisponibles[
        Math.floor(Math.random() * noAprobadasDisponibles.length)
      ];
    } else {
      // No quedan no aprobadas → aleatoria normal entre las restantes
      const disponibles = this.listado
        .map((_, i) => i)
        .filter(i => !this.indicesUsados.includes(i));

      if (disponibles.length === 0) {
        this.showToast('info', 'Info!', 'Ya recorriste todas las publicaciones. Recargando...');
        this.refrescarModoAleatorio();
        return;
      }

      randomIndex = disponibles[Math.floor(Math.random() * disponibles.length)];
    }

    if (this.publicacionActual) {
      this.historial.push(this.publicacionActual);
    }

    this.indicesUsados.push(randomIndex);
    this.publicacionActual = this.listado[randomIndex];
  }

  anteriorAleatoria(): void {
    if (this.historial.length === 0) {
      this.showToast('info', 'Info!', 'No hay publicaciones anteriores.');
      return;
    }

    // Extraemos la última publicación guardada en el historial
    this.publicacionActual = this.historial.pop();
  }

  async publicarAleatoria(): Promise<void> {
    if (!navigator.onLine) {
      this.showToast('warning', 'Warning!', 'Necesitas conexión a internet.');
      return;
    }

    const nav = navigator as any;
    if (!nav.share) {
      this.showToast('warning', 'Warning!', 'Usa Chrome en móvil.');
      return;
    }

    this.loading = true;
    const that = this;

    // 1. Obtener la data y los archivos PRIMERO
    this.publicationService.show(this.publicacionActual.id).subscribe({
      next: async (response: Publication) => {
        try {
          const archivos = await that.obtenerBlobs(response);

          if (!nav.canShare || !nav.canShare({ files: archivos })) {
            that.loading = false;
            that.showToast('warning', 'Warning!', 'Dispositivo no compatible.');
            return;
          }

          that.loading = false; // Quitamos el loading antes del share
          that.compartiendo = true;

          // const textoCompartir = that.construirTexto(response.texto, response.producto);

          // 2. LLAMAR A SHARE INMEDIATAMENTE
          // Esto mantiene la activación del usuario activa
          await nav.share({
            title: 'Publicación',
            text: response.texto,
            files: archivos
          });

          // 3. SI EL SHARE FUE EXITOSO, RECIÉN AHÍ MARCAMOS EN API
          // El usuario ya vio el menú y eligió WhatsApp
          const marcadaOk = await that.marcarPublicadaAleatoria(response.id);

          if (marcadaOk) {
            that.listado = that.listado.filter(p => p.id !== response.id);
            that.filteredItems = that.listado;
            that.init();
            that.siguienteAleatoria();
            that.cont_publications_event.emit(that.listado.length);
          }

        } catch (err) {
          // Si el usuario cancela el menú de compartir, entra aquí como 'AbortError'
          if (err && (err as any).name !== 'AbortError') {
            that.showToast('error', 'Error!', 'Error al compartir.');
          }
        } finally {
          that.compartiendo = false;
          that.loading = false;
        }
      },
      error(msg) {
        that.loading = false;
        that.tratarError(msg);
      }
    });
  }

  private marcarPublicadaAleatoria(id: number): Promise<boolean> {
    this.loading = true;
    var that = this;

    return new Promise(function(resolve) {
      that.publicationService.publish(id)
      .subscribe({
        next: function(response: Publication) {
          that.loading = false;
          resolve(true);
        },
        error: function(msg) {
          that.loading = false;
          that.tratarError(msg);
          resolve(false);
        }
      });
    });
  }

  //#region Editar publicacion
  editar(publicacion: any) {
    // Emitimos el ID hacia el padre
    this.editarPublicacionEvent.emit(publicacion.id);
  }

  getEditada(): void {

    if(this.publicacionActual){

      this.loading = true;
      var that = this;

      this.publicationService.showNormal(this.publicacionActual.id)
      .subscribe({
        next(res:any) {

          console.log(res);

          that.publicacionActual = res.data;

          that.loading = false;
          
        },
        error(msg) {
          that.loading = false;
          that.tratarError(msg);
        }
      });
    }
    
  }
  //#endregion

  // ---- Aprobar publicación ----
  aprobarPublicacion(): void {
    if (!this.publicacionActual) { return; }

    this.loading = true;
    var that = this;
    const id = this.publicacionActual.id;

    this.publicationService.aprobar(id).subscribe({
      next: (response: any) => {
        that.loading = false;

        // Actualizar en el listado local (mismo objeto referenciado)
        const idx = that.listado.findIndex(p => p.id === id);
        if (idx !== -1) {
          that.listado[idx].aprobada = true;
        }
        if (that.publicacionActual && that.publicacionActual.id === id) {
          that.publicacionActual.aprobada = true;
        }

        // that.showToast('success', 'Success!', 'Publicación aprobada.');
      },
      error: (msg) => {
        that.loading = false;
        that.tratarError(msg);
      }
    });
  }

  construirTexto(textoOriginal: string, producto: string): string {
    // Normalizamos saltos de línea
    const texto = textoOriginal.replace(/\r\n/g, '\n');

    // Proveedor
    const proveedorMatch = texto.match(/Proveedor\s+\*(.+?)\*/);
    const proveedor = proveedorMatch ? proveedorMatch[1].trim() : '';

    // Código
    const codigoMatch = texto.match(/\*([A-Z]{2,}-[A-Z0-9]+)\*/);
    const codigo = codigoMatch ? codigoMatch[1].trim() : '';

    // Tallas
    const tallasMatch = texto.match(/🔖\s*\*?Tallas disponibles\*?\s*\n([\s\S]*?)\n\s*\n🎨/);
    const tallas = tallasMatch
      ? tallasMatch[1].split('\n').map(t => t.trim()).filter(Boolean)
      : [];

    // Colores
    const coloresMatch = texto.match(/🎨\s*\*?Colores disponibles\*?\s*\n([\s\S]*?)\n\s*\nPrecio/);
    const colores = coloresMatch
      ? coloresMatch[1].split('\n').map(c => c.trim()).filter(Boolean)
      : [];

    // Precio
    const precioMatch = texto.match(/Precio\s*\*?\$([\d.,]+)\s*MX\.?\*?/i);
    const precio = precioMatch ? precioMatch[1].trim() : '';

    // Armamos el nuevo texto
    const lineas: string[] = [];

    lineas.push(`Proveedor *${proveedor}*`);
    lineas.push('');

    if (producto && producto.trim()) {
      lineas.push(`*${producto.trim()}*`);
      lineas.push('');
    }

    if (codigo) {
      lineas.push(`🔖 *Código:* ${codigo}`);
      lineas.push('');
    }

    if (tallas.length) {
      lineas.push('📏 *Talla' + (tallas.length > 1 ? 's disponibles:*' : ' disponible:*'));
      tallas.forEach(t => lineas.push(` ${t}`));
      lineas.push('');
    }

    if (colores.length) {
      lineas.push('🎨 *Colores:*');
      colores.forEach(c => lineas.push(` ${c}`));
      lineas.push('');
    }

    if (precio) {
      lineas.push(`💰 *Precio de mayoreo:* $${precio} MXN c/u`);
      lineas.push('');
    }

    lineas.push('📦 *Envíos a toda la República Mexicana* con costo adicional.');
    lineas.push('📍 *Entrega GRATIS* al recibir en *Tulancingo, Hidalgo*, en *Plaza del Vestido*.');
    // lineas.push('');
    // lineas.push('Los productos pueden presentar variaciones en colores y detalles.');

    return lineas.join('\n');
  }

  
  async descargarImagen(url: string, index: number): Promise<void> {
    try {
      this.loading = true;

      // 1. Obtener el blob (sirve para URLs remotas y data URLs base64)
      const res = await fetch(url);
      const blob = await res.blob();

      // Detectar extensión según el mime type
      const ext = this.obtenerExtensionDesdeMime(blob.type);
      const nombreArchivo = `imagen_${index + 1}.${ext}`;
      const file = new File([blob], nombreArchivo, { type: blob.type });

      // 2. Si el navegador soporta compartir archivos (móvil),
      //    ofrecer guardar en galería / WhatsApp / etc.
      const nav = navigator as any;
      // if (nav.canShare && nav.canShare({ files: [file] })) {
      //   try {
      //     await nav.share({
      //       files: [file],
      //       title: nombreArchivo
      //     });
      //     this.loading = false;
      //     return;
      //   } catch (err) {
      //     // SIN anotación de tipo (TypeScript 2.x no lo permite)
      //     const e = err as any;
      //     // Si el usuario cancela, no hacemos fallback a descarga
      //     if (e && e.name === 'AbortError') {
      //       this.loading = false;
      //       return;
      //     }
      //     // Si falla el share, seguimos con descarga clásica
      //   }
      // }

      // 3. Descarga clásica vía <a download> (desktop y móviles sin share)
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = nombreArchivo;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);

      this.loading = false;
    } catch (err) {
      // También sin anotación de tipo
      this.loading = false;
      this.showToast('error', 'Error!', 'No se pudo descargar la imagen.');
      console.error(err);
    }
  }

  private obtenerExtensionDesdeMime(mime: string): string {
    if (!mime) { return 'jpg'; }
    if (mime.includes('jpeg')) { return 'jpg'; }
    if (mime.includes('png'))  { return 'png'; }
    if (mime.includes('webp')) { return 'webp'; }
    if (mime.includes('gif'))  { return 'gif'; }
    return 'jpg';
  }

}