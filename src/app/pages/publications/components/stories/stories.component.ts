import { Component, OnInit, Output, EventEmitter } from '@angular/core';
import { ToasterService, ToasterConfig, Toast, BodyOutputType } from 'angular2-toaster';
import 'style-loader!angular2-toaster/toaster.css';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';

import { PublicationService } from '../../../../services/publications/publication.service';
import { Publication } from '../../../../@core/models/publication.model';

import { SocialApiService } from '../../../../services/social/api/api.service';
import { SesionService } from '../../../../services/sesion/sesion.service';

@Component({
  selector: 'app-stories',
  templateUrl: './stories.component.html',
  styleUrls: ['./stories.component.scss']
})
export class StoriesComponent implements OnInit {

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

  modalRef: any;
  compartiendo = false;

  public empleados: any[] = []; // Cargar desde un servicio
  public userIdSel: string; // Valor inicial
  public userNombreSel: string; // Valor inicial

  userId: any;
  userRole = 0;

  bandera_init = false;

  countSelected = 0;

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
    
    
  }

  initComponent(){
    if(!this.bandera_init){
      this.bandera_init = true;
    
      //Admin
      this.getListado();
      if (this.userRole === 1) {
        setTimeout(() => {
          this.getEmpleados();
        }, 1500);
      }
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

    this.refrescar(); // Recarga la tabla con el filtro
  }

  limpiar(){
    this.userIdSel = '1';
    this.userNombreSel = 'Admin';
    this.refrescar(); // Recarga la tabla con el filtro
  }

  getEmpleados(): void {

    this.empleados = [];
    
    var that = this;

    this.api_serv.getQuery(`plaza_vestido/employees`)
    .subscribe({
      next(response : any) {
        console.log(response);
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

    this.countSelected = 0; // <-- reset contador

    this.listado = [];
    this.filteredItems = this.listado;
    this.init();
    this.loading = true;

    var that = this;

    let userId = Number(this.userIdSel);

    this.publicationService.indexStories(userId)
    .subscribe({
      next(response: Publication[]) {
        that.listado = response;
        that.filteredItems = that.listado;
        that.init();
        that.loading = false;

        for (let i = 0; i < that.listado.length; i++) {
          for (let j = 0; j < that.listado[i].images.length; j++) {
            that.listado[i].images[j].selected = false;
          }
        }

        // if (that.listado.length == 0) {
        //   that.showToast('info', 'Info!', 'No hay publicaciones pendientes.');
        // }

      },
      error(msg) {
        that.loading = false;
        that.tratarError(msg);
      }
    });
  }

  // ---- Refrescar ----
  refrescar(): void {
    this.getListado();
  }

  // ---- Limpiar selección de imágenes ----
  limpiarSeleccion(): void {
    for (const pub of this.listado) {
      if (!pub.images) continue;
      for (const img of pub.images) {
        img.selected = false;
      }
    }
    this.countSelected = 0;
  }

  // ---- Click en imagen ----
  toggleImageSelected(img: any): void {
    // Si la imagen ya está seleccionada, permitir deseleccionar siempre
    if (img.selected) {
      img.selected = false;
      this.recalcularCountSelected();
      return;
    }

    // Si intenta seleccionar una nueva imagen y ya hay 10 seleccionadas, bloquear
    if (this.countSelected >= 10) {
      this.showToast('warning', 'Límite alcanzado', 
        'Solo puedes seleccionar un máximo de 10 imágenes.');
      return;
    }

    img.selected = true;
    this.recalcularCountSelected();
  }

  private recalcularCountSelected(): void {
    let total = 0;
    for (const pub of this.listado) {
      if (!pub.images) continue;
      for (const img of pub.images) {
        if (img.selected) total++;
      }
    }
    this.countSelected = total;
  }

  // ---- Publicar ----

  /**
   * Obtiene los blobs de TODAS las imágenes seleccionadas
   * (recorre todo el listado, no solo una publicación).
   */
  private async obtenerBlobsSeleccionados(): Promise<File[]> {
    const tareas: Promise<File>[] = [];
    let idx = 0;

    for (const pub of this.listado) {
      if (!pub.images) continue;
      for (const img of pub.images) {
        if (!img.selected) continue;
        const currentIdx = idx++;
        tareas.push((async () => {
          const res  = await fetch(img.url);
          const blob = await res.blob();
          return new File([blob], `imagen_${currentIdx}.jpg`, { type: blob.type });
        })());
      }
    }

    return Promise.all(tareas);
  }

  async publicar(): Promise<void> {
    if (this.countSelected === 0) {
      this.showToast('warning', 'Warning!', 'Selecciona al menos una imagen.');
      return;
    }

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

    try {
      // 1. Obtener archivos de las imágenes seleccionadas
      const archivos = await that.obtenerBlobsSeleccionados();

      if (archivos.length === 0) {
        that.loading = false;
        that.showToast('warning', 'Warning!', 'No hay imágenes seleccionadas.');
        return;
      }

      if (!nav.canShare || !nav.canShare({ files: archivos })) {
        that.loading = false;
        that.showToast('warning', 'Warning!', 'Dispositivo no compatible.');
        return;
      }

      that.loading = false;
      that.compartiendo = true;

      // 2. Share (mantiene activación del usuario)
      await nav.share({
        title: 'Publicación',
        text: '', // puedes usar el texto de la primera publicación si quieres
        files: archivos
      });

      // 3. SI EL SHARE FUE EXITOSO, RECIÉN AHÍ MARCAMOS EN API
      // quitamos del listado las publicaciones cuyas
      //    imágenes fueron seleccionadas
      // El usuario ya vio el menú y eligió WhatsApp
      const marcadaOk = await that.marcarPublicadas();

      if (marcadaOk) {
        that.listado = that.listado.filter(pub => {
          const tieneSeleccionadas = pub.images && pub.images.some(i => i.selected);
          return !tieneSeleccionadas;
        });
        that.filteredItems = that.listado;
        that.init();
        that.countSelected = 0;
      }

    } catch (err) {
      if (err && (err as any).name !== 'AbortError') {
        that.showToast('error', 'Error!', 'Error al compartir.');
      }
    } finally {
      that.compartiendo = false;
      that.loading = false;
    }
  }

  private marcarPublicadas(): Promise<boolean> {
    this.loading = true;
    var that = this;

    const selectedPublicaciones = this.listado
    .filter(pub => pub.images && pub.images.some(img => img.selected))
    .map(pub => pub.id);

    if (selectedPublicaciones.length === 0) {
      this.loading = false;
      this.showToast('warning', 'Warning!', 'No hay imágenes seleccionadas.');
      return Promise.resolve(false);
    }

    return new Promise(function(resolve) {
      that.publicationService.publishStories(selectedPublicaciones)
      .subscribe({
        next: function(response: any) {
          // console.log('Publicaciónes marcadas como publicadas:', response);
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



}