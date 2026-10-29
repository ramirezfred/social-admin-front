import { Component, OnInit, Input, Output, EventEmitter, ElementRef, ViewChild } from '@angular/core';

import { ToasterService, ToasterConfig, Toast, BodyOutputType } from 'angular2-toaster';
// import 'style-loader!angular2-toaster/toaster.css';

import { NgbModal, ModalDismissReasons } from '@ng-bootstrap/ng-bootstrap';

import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import 'rxjs/add/operator/toPromise';

import { SocialApiService } from '../../../../services/social/api/api.service';

import { FormBuilder, FormArray, FormGroup, Validators, FormControl } from '@angular/forms';

interface QuoteDetail {
  id: number;
  quote_id: number;
  supplier_id: number;
  publication_id?: number;
  imagenes: string[];
  modelo: string;
  talla: string;
  color: string;
  cantidad_total: number;
  cantidad_recolectada: number;
  cantidad_pendiente: number;
  precio_unitario: number;
  // Campos auxiliares para la vista
  cantidad_input?: number;
  cargando?: boolean;
}

interface QuoteGroup {
  id: number;
  folio: string;
  cliente: string;
  telefono: string;
  email: string;
  estado: string;
  detalles: QuoteDetail[];
}

interface SupplierRoute {
  id: number;
  razon_social: string;
  direccion: string;
  telefono: string;
  contacto: string;
  quotes: QuoteGroup[];
  colapsado?: boolean;
}

@Component({
  selector: 'app-pickup',
  templateUrl: './pickup.component.html',
  styleUrls: ['./pickup.component.scss']
})
export class PickupComponent implements OnInit {

  //----Alertas---<
  config: ToasterConfig;

  position = 'toast-top-right';
  animationType = 'fade';
  title = 'HI there!';
  content = `I'm cool toaster!`;
  timeout = 5000;
  toastsLimit = 5;
  type = 'default'; // 'default', 'info', 'success', 'warning', 'error'

  isNewestOnTop = true;
  isHideOnClick = true;
  isDuplicatesPrevented = false;
  isCloseButton = true;
  //----Alertas--->

  private data:any;
  public loading = false;

  bandera_init = false;

  ruta: SupplierRoute[] = [];
  cargandoRuta: boolean = false;
  imagenSeleccionada: string | null = null; // Para modal/zoom rápido de imagen

  // Variables para la galería/modal
  imagenesModal: string[] = [];
  indiceImagenActual: number = 0;
  modalAbierta: boolean = false;

  constructor(
      private modalService: NgbModal,
      private toasterService: ToasterService,
      private http: HttpClient,
      private api_serv: SocialApiService,
      public fb: FormBuilder,
  ) { 
  }

  ngOnInit() {
    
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

  tratarError(msg : any){

    const errorMsg = (msg.error && msg.error.message) || 
                   (msg.error && msg.error.error) || 
                   'Ocurrió un error inesperado';

    //token invalido/ausente o token expiro
    if(msg.status == 400 || msg.status == 401){ 
        this.showToast('warning', 'Warning!', errorMsg);
    }
    else if(msg.status == 404){ 
        this.showToast('info', 'Info!', errorMsg);
    }
    else{ 
        this.showToast('error', 'Erro!', errorMsg);
    }

  }

  initComponent(){
    if(!this.bandera_init){
      this.bandera_init = true;
      this.cargarRuta();
    }
  }

  cargarRuta(): void {

    this.ruta = [];

    this.loading = true;
    this.cargandoRuta = true;
    
    var that = this;

    this.api_serv.getQuery(`plaza_vestido/pickup-routes`)
    .subscribe({
      next(response : any) {
        console.log(response);

        // Inicializar la cantidad a recolectar por defecto con lo que queda pendiente
        that.ruta = response.data.map((supplier : any) => {

          supplier.colapsado = true;

          supplier.quotes.forEach((quote : any) => {
            quote.detalles.forEach((detalle : any) => {
              detalle.cantidad_input = detalle.cantidad_pendiente;
              detalle.cargando = false;
            });
          });
          return supplier;
        });
         
        that.loading = false; 
        that.cargandoRuta = false;

      },
      error(msg) {
        console.log(msg);
        that.loading = false;
        that.cargandoRuta = false;
        that.tratarError(msg);
      }
    });

  }

  // Función helper para alternar el estado
  toggleProveedor(supplier: SupplierRoute) {
    supplier.colapsado = !supplier.colapsado;
  }

  refreshTabla(){
    this.cargarRuta();
  }

  guardarRecoleccion(detalle: QuoteDetail, cantidadTodo?: boolean) {
    const cantidadAEnviar = cantidadTodo ? detalle.cantidad_pendiente : detalle.cantidad_input;

    if (!cantidadAEnviar || cantidadAEnviar <= 0) {
      return;
    }

    if ( cantidadAEnviar > detalle.cantidad_pendiente) {
      detalle.cantidad_input = detalle.cantidad_pendiente;
      this.showToast('warning', 'Warning!', 'La cantidad no puede ser mayor al faltante.');
      return;
    }

    detalle.cargando = true;
   
    var datos= {
      cantidad : cantidadAEnviar
    }

    var that = this;

    this.api_serv.putQuery(`plaza_vestido/pickup-routes/marcar-recolectado/${ detalle.id }`, datos)
    .subscribe({
      next(response : any) {
           
        console.log(response);

        detalle.cargando = false;
        
        // Actualizar valores locales en tiempo real
        detalle.cantidad_recolectada = response.data.cantidad_recolectada;
        detalle.cantidad_pendiente = response.data.cantidad_pendiente;
        detalle.cantidad_input = detalle.cantidad_pendiente;

        // Si la orden ya se recolectó por completo, podemos filtrar la lista si lo deseas
        that.limpiarItemsCompletados();
      },
      error(msg) {
        console.log(msg);
        detalle.cargando = false;
        that.tratarError(msg);
      }
    });
  }

  limpiarItemsCompletados() {
    // 1. Filtrar los detalles de cada cotización
    this.ruta.forEach(supplier => {
      supplier.quotes.forEach(quote => {
        quote.detalles = quote.detalles.filter(d => d.cantidad_pendiente > 0);
      });

      // 2. Conservar solo las cotizaciones que aún tengan detalles pendientes
      supplier.quotes = supplier.quotes.filter(q => q.detalles.length > 0);
    });

    // 3. Conservar solo los proveedores que aún tengan cotizaciones activas
    this.ruta = this.ruta.filter(s => s.quotes.length > 0);
  }

  // --- LÓGICA DE LA GALERÍA / MODAL ---

  abrirGaleria(imagenes: string[], indexInicial: number = 0) {
    if (!imagenes || imagenes.length === 0) return;
    this.imagenesModal = imagenes;
    this.indiceImagenActual = indexInicial;
    this.modalAbierta = true;
  }

  cerrarModal() {
    this.modalAbierta = false;
    this.imagenesModal = [];
    this.indiceImagenActual = 0;
  }

  siguienteImagen(event?: Event) {
    if (event) event.stopPropagation(); // Evita que el clic cierre la modal
    if (this.indiceImagenActual < this.imagenesModal.length - 1) {
      this.indiceImagenActual++;
    } else {
      this.indiceImagenActual = 0; // Bucle: vuelve a la primera
    }
  }

  anteriorImagen(event?: Event) {
    if (event) event.stopPropagation();
    if (this.indiceImagenActual > 0) {
      this.indiceImagenActual--;
    } else {
      this.indiceImagenActual = this.imagenesModal.length - 1; // Bucle: va a la última
    }
  }

  descargarComprobante(): void {

    this.loading = true;
    
    var that = this;

    this.api_serv.getQuery(`plaza_vestido/pickup-routes/pdf`)
    .subscribe({
      next(response : any) {
        console.log(response);
        that.loading = false; 

        var objeto_window_referencia;
        var configuracion_ventana = "menubar=yes,location=yes,resizable=yes,scrollbars=yes,status=yes";
        objeto_window_referencia = window.open(response.data, "PDF", configuracion_ventana);

      },
      error(msg) {
        console.log(msg);
        that.loading = false;
        that.tratarError(msg);
      }
    });

  }

  

}
