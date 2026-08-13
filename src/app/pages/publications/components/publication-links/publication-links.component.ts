import { Component, OnInit, Input, Output, EventEmitter, ElementRef, ViewChild } from '@angular/core';

import { ToasterService, ToasterConfig, Toast, BodyOutputType } from 'angular2-toaster';
import 'style-loader!angular2-toaster/toaster.css';

import { NgbModal, ModalDismissReasons } from '@ng-bootstrap/ng-bootstrap';

import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import 'rxjs/add/operator/toPromise';

import { SocialApiService } from '../../../../services/social/api/api.service';

import { Observable } from "rxjs/Observable";
import { Subject } from 'rxjs/Subject';
import { Subscription } from 'rxjs';

import { FormBuilder, FormArray, FormGroup, Validators, FormControl } from '@angular/forms';

import { SesionService } from '../../../../services/sesion/sesion.service';

@Component({
  selector: 'app-publication-links',
  templateUrl: './publication-links.component.html',
  styleUrls: ['./publication-links.component.scss']
})
export class PublicationLinksComponent implements OnInit {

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

  //tipo = null;

  private data:any;
  public loading = false;

  bandera_init = false;

  selectObj : any = null;
  selectObjIndex : number = null;
  selectObjIndex2 : number = null;

  flag_vista = 1;
  myForm: FormGroup;
  accion : any = null; //0=crear 1=editar

  @ViewChild('modalCrear') modalCrear : ElementRef;
  @ViewChild('modalEliminar') modalEliminar : ElementRef;
  modalRef: any;

  public empleados: any[] = []; // Cargar desde un servicio
  public userIdSel: string; // Valor inicial
  public userNombreSel: string; // Valor inicial

  userId: any;
  userRole = 0;

  constructor(
      private modalService: NgbModal,
      private toasterService: ToasterService,
      private http: HttpClient,
      private api_serv: SocialApiService,
      public fb: FormBuilder,
      private sesion_serv: SesionService
  ) { 

    this.userId = this.sesion_serv.getUserId();
    this.userRole = this.sesion_serv.getUserRol();

    this.userIdSel = ((this.sesion_serv.getUserId()) ? this.sesion_serv.getUserId() : 0).toString();

    this.userNombreSel = this.sesion_serv.getUserNombre();

    this.crearFormulario(0);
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

  //Abrir modal por defecto
  open(modal) {
    this.modalRef = this.modalService.open(modal);
  }

  //Abrir modal larga
  open2(modal) {
    this.modalRef = this.modalService.open(modal , { size: 'lg', backdrop: 'static', container: 'nb-layout', keyboard: false});
  }

  //Abrir modal estatica
  open3(modal) {
    this.modalRef = this.modalService.open(modal , { size: 'sm', backdrop: 'static', container: 'nb-layout', keyboard: false});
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

  //#region tabla
  public listado:any;
  filteredItems : any;
  pages : number = 4;
  pageSize : number = 20;
  pageNumber : number = 0;
  currentIndex : number = 1;
  items: any;
  pagesIndex : Array<number>;
  pageStart : number = 1;
  inputTermino : string = '';

  init(){
    this.currentIndex = 1;
    this.pageStart = 1;
    this.pages = 4;

    this.pageNumber = parseInt(""+ (this.filteredItems.length / this.pageSize));
    if(this.filteredItems.length % this.pageSize != 0){
      this.pageNumber ++;
    }

    if(this.pageNumber  < this.pages){
         this.pages =  this.pageNumber;
    }

    this.refreshItems();
    //console.log("this.pageNumber :  "+this.pageNumber);
  }

  FilterByTermino(){
    this.filteredItems = [];
    if(this.inputTermino != ""){
      for (var i = 0; i < this.listado.length; ++i) {

        if (this.listado[i].name.toUpperCase().indexOf(this.inputTermino.toUpperCase())>=0) {
           this.filteredItems.push(this.listado[i]);
        }

      }
    }else{
      this.filteredItems = this.listado;
    }
    //console.log(this.filteredItems);
    this.init();
  }
  fillArray(): any{
    var obj = new Array();
    for(var index = this.pageStart; index< this.pageStart + this.pages; index ++) {
      obj.push(index);
    }
    return obj;
  }
  refreshItems(){
    this.items = this.filteredItems.slice((this.currentIndex - 1)*this.pageSize, (this.currentIndex) * this.pageSize);
    this.pagesIndex =  this.fillArray();
  }
  prevPage(){
    if(this.currentIndex>1){
      this.currentIndex --;
    } 
    if(this.currentIndex < this.pageStart){
      this.pageStart = this.currentIndex;
    }
    this.refreshItems();
  }
  nextPage(){
    if(this.currentIndex < this.pageNumber){
      this.currentIndex ++;
    }
    if(this.currentIndex >= (this.pageStart + this.pages)){
       this.pageStart = this.currentIndex - this.pages + 1;
    }

    this.refreshItems();
  }
  setPage(index : number){
    this.currentIndex = index;
    this.refreshItems();
  }
  //#endregion

  initComponent(){
    if(!this.bandera_init){
      this.bandera_init = true;
      //Admin
      if(this.userRole === 1){
        this.getEmpleados();
      }
      this.getListado();
    }
  }

  onEmpleadoChange(idEmpleado: string) {

    if(idEmpleado === '1'){
      this.userNombreSel = 'Admin';
    }else{
      const empleadoEncontrado = this.empleados.find((emp: any) => emp.id === Number(idEmpleado));

      this.userNombreSel = empleadoEncontrado ? empleadoEncontrado.nombre : '';
    }

    this.getListado(); // Recarga la tabla con el filtro
  }

  limpiar(){
    this.userIdSel = '1';
    this.userNombreSel = 'Admin';
    this.getListado(); // Recarga la tabla con el filtro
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

  getListado(): void {

    this.listado = [];
    this.filteredItems = this.listado;
    this.init();

    this.loading = true;
    //this.showToast('info', 'Info!', 'Consultando...');
    
    var that = this;

    this.api_serv.getQuery(`plaza_vestido/publication-links?user_id=${this.userIdSel}`)
    .subscribe({
      next(response : any) {
        console.log(response);
        that.listado = response.data;
        that.filteredItems = that.listado; 
        that.init();  
        that.loading = false; 

        if(that.listado.length == 0){
          that.showToast('info', 'Info!', 'No tienes enlaces registrados.');
        }  

      },
      error(msg) {
        console.log(msg);
        that.loading = false;
        that.tratarError(msg);
      }
    });

  }

  refreshTabla(){
    this.getListado();
  }

  //accion 0=crear 1=editar
  crearFormulario(accion : number = 0) {

    this.accion = accion;

    this.myForm = this.fb.group({
      name  : ['', [ Validators.required, Validators.maxLength(250) ]  ],
      starts_at  : ['', [ Validators.required ]  ],       
      expires_at  : ['', [ Validators.required ]  ],
    });
 
  }

  private formatDateTimeLocal(date: Date): string {

    const year = date.getFullYear();
    const month = ('0' + (date.getMonth() + 1)).slice(-2);
    const day = ('0' + date.getDate()).slice(-2);

    const hours = ('0' + date.getHours()).slice(-2);
    const minutes = ('0' + date.getMinutes()).slice(-2);

    return `${year}-${month}-${day}T${hours}:${minutes}`;
  }

  formatDateTimeLocalEditar(dateString: string): string {

    // 1. Convertir la cadena UTC a un objeto Date
    const fecha = new Date(dateString);

    // 2. Extraer partes en la zona horaria local del cliente
    const ano = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    const horas = String(fecha.getHours()).padStart(2, '0');
    const minutos = String(fecha.getMinutes()).padStart(2, '0');

    // 3. Formato requerido por el input: YYYY-MM-DDTHH:mm
    const fechaParaInput = `${ano}-${mes}-${dia}T${horas}:${minutos}`;

    return fechaParaInput;
  }

  get nameNoValido() {
    return this.myForm.get('name').invalid && this.myForm.get('name').touched
  }

  get starts_atNoValido() {
    return this.myForm.get('starts_at').invalid && this.myForm.get('starts_at').touched
  }

  get expires_atNoValido() {
    return this.myForm.get('expires_at').invalid && this.myForm.get('expires_at').touched
  }

  aCrear(): void {
    this.accion = 0;
    this.crearFormulario(0);

    const now = new Date();

    const expires = new Date();
    expires.setHours(expires.getHours() + 24);

    this.myForm.patchValue({starts_at : this.formatDateTimeLocal(now)});
    this.myForm.patchValue({expires_at : this.formatDateTimeLocal(expires)});

    this.open(this.modalCrear);
  }

  aEditar(item, index: number): void {
    this.accion = 1;
    this.crearFormulario(1);

    //this.selectObj = Object.assign({},obj);
    this.selectObj = JSON.parse(JSON.stringify(item));
    this.selectObjIndex = index;

    this.myForm.patchValue({

        name: this.selectObj.name,

        starts_at: this.selectObj.starts_at
            ? this.formatDateTimeLocalEditar(this.selectObj.starts_at)
            : null,

        expires_at: this.selectObj.expires_at
            ? this.formatDateTimeLocalEditar(this.selectObj.expires_at)
            : null

    });

    this.open(this.modalCrear);
  }

  aEliminar(item, index: number): void {
    this.selectObj = JSON.parse(JSON.stringify(item));
    this.selectObjIndex = index;
    this.open(this.modalEliminar);
  }

  guardar(): void {
    console.log( this.myForm );

    if ( this.myForm.invalid) {

      this.showToast('warning', 'Warning!', 'Ingresa los campos requeridos correctamente.');

      return Object.values( this.myForm.controls ).forEach( control => {
        
        if ( control instanceof FormGroup ) {
          Object.values( control.controls ).forEach( control => control.markAsTouched() );
        } else {
          control.markAsTouched();
        }
 
      });
     
    }else{

      if (
          this.myForm.value.expires_at < this.myForm.value.starts_at
      ) {

          this.showToast('warning', 'Warning!', 'La fecha de expiración debe ser mayor a la fecha de inicio.');
          return;

      }else{
        if (this.accion == 0) {
          this.crear();
        }else if (this.accion == 1) {
          this.editar();
        }
      }

      
      
    }
  }

  crear(): void {

    this.loading = true;
   
    var datos= {
      user_id : this.sesion_serv.getUserId(),
      name: this.myForm.value.name,
      starts_at: this.myForm.value.starts_at ? new Date(this.myForm.value.starts_at).toISOString() : null,
      expires_at: this.myForm.value.expires_at ? new Date(this.myForm.value.expires_at).toISOString() : null,
    }

    var that = this;

    this.api_serv.postQuery(`plaza_vestido/publication-links`, datos)
    .subscribe({
      next(response : any) {
           
        console.log(response);

        that.loading = false;
        // that.showToast('success', 'Success!', response.message);

        that.getListado();

        if (that.modalRef) {
          that.modalRef.close();
        }
      },
      error(msg) {
        console.log(msg);
        that.loading = false;
        that.tratarError(msg);
      }
    });

  }

  editar(): void {

    this.loading = true;
   
    var datos= {
      name: this.myForm.value.name,
      starts_at: this.myForm.value.starts_at ? new Date(this.myForm.value.starts_at).toISOString() : null,
      expires_at: this.myForm.value.expires_at ? new Date(this.myForm.value.expires_at).toISOString() : null,
    }

    var that = this;

    this.api_serv.putQuery(`plaza_vestido/publication-links/${ this.selectObj.id }`, datos)
    .subscribe({
      next(response : any) {
           
        console.log(response);

        that.loading = false;
        // that.showToast('success', 'Success!', response.message);

        that.getListado();

        if (that.modalRef) {
          that.modalRef.close();
        }
      },
      error(msg) {
        console.log(msg);
        that.loading = false;
        that.tratarError(msg);
      }
    });

  }

  eliminar(): void {

    this.loading = true;

    var that = this;

    this.api_serv.deleteQuery(`plaza_vestido/publication-links/${ this.selectObj.id }`)
    .subscribe({
      next(response : any) {
           
        console.log(response);

        that.loading = false;
        // that.showToast('success', 'Success!', response.message);

        that.getListado();

        if (that.modalRef) {
          that.modalRef.close();
        }
      },
      error(msg) {
        console.log(msg);
        that.loading = false;
        that.tratarError(msg);
      }
    });

  }

  ChangeStatus(obj : any){
    this.setStatus(obj);
  }

  setStatus(obj : any){

    let status_aux = null;

    if(!obj.status){
      status_aux = 0;
    }else if(obj.status){
      status_aux = 1;
    }

    this.loading = true;
    //this.showToast('info', 'Info!', 'Consultando...');
    
    var datos = {
      status : status_aux,
    };

    var that = this;

    this.api_serv.putQuery(`plaza_vestido/publication-links/${obj.id}`, datos)
    .subscribe({
      next(data : any) {
        console.log(data);

        that.loading = false;
        //that.showToast('success', 'Success!', data.message);      

      },
      error(msg) {
        console.log(msg);
        that.loading = false;
        that.tratarError(msg);
      }
    });
  }

  copiarLink(obj : any): void {

    this.loading = true;
    
    var that = this;

    this.api_serv.getQuery(`plaza_vestido/publication-links/${obj.id}/url`)
    .subscribe({
      next(response : any) {
        console.log(response); 
        that.loading = false; 

        // Usar la API moderna si está disponible
        (navigator as any).clipboard.writeText(response.data.url)
        .then(() => {
          that.showToast('info', 'Info!', 'Link copiado al portapapeles.');
        })
        .catch(() => {
          that.showToast('error', 'Error!', 'Error al copiar el link.');
        });
        

      },
      error(msg) {
        console.log(msg);
        that.loading = false;
        that.tratarError(msg);
      }
    });

  }

}
