import { Component, OnInit, OnDestroy } from '@angular/core';
import { NbSpinnerService, NbThemeService } from '@nebular/theme';

import { Location } from '@angular/common';

import { NgbModal, ModalDismissReasons } from '@ng-bootstrap/ng-bootstrap';

import { ToasterService, ToasterConfig, Toast, BodyOutputType } from 'angular2-toaster';
import 'style-loader!angular2-toaster/toaster.css';

import { FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';

import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import { SocialApiService } from '../../services/social/api/api.service';
import { WhatsappService } from '../../services/whatsapp/whatsapp.service';

@Component({
  selector: 'app-bulk-message',
  styleUrls: ['./bulk-message.component.scss'],
  templateUrl: './bulk-message.component.html',
})

export class BulkMessageComponent implements OnInit, OnDestroy {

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

	loading = false;

	messageForm: FormGroup;
	status: string = 'DISCONNECTED';
	// status: string = 'CONNECTED';
	qrCode: SafeResourceUrl;
	isLoading: boolean = false;
	isSending: boolean = false;
	sendProgress: number = 0;
	selectedFiles: File[] = [];

	private statusIntervalId: any;

	// Nuevas variables para el control de Clientes/Proveedores
	tipoContactoSeleccionado: 'clientes' | 'proveedores' = 'clientes';
	listaModal: any[] = []; // Guardará objetos con la estructura: { id, nombre, telefono, seleccionado: boolean }
	loadingModal: boolean = false;
	filtroModal: string = ''; // Para filtrar en la vista
	soloEnviaFotos: boolean = false; // Controla el filtro de fotos de proveedores

	constructor( 
		private _location: Location,
		public nbspinnerservice:NbSpinnerService,
		public themeService:NbThemeService,
		private api_serv: SocialApiService,
		private modalService: NgbModal,
		private toasterService: ToasterService,
		private whatsappService: WhatsappService,
    	private fb: FormBuilder,
		private sanitizer: DomSanitizer
		
	)
	{
		
		this.createForm();
	}

	ngOnInit() {

		//this.themeService.changeTheme('cosmic');
		this.themeService.changeTheme('default');

		this.checkStatus();
		// Verificar estado cada 10 segundos
		this.statusIntervalId = setInterval(() => this.checkStatus(), 10000);
	}

	ngOnDestroy() {
		if (this.statusIntervalId) {
		clearInterval(this.statusIntervalId);
		console.log('Intervalo de estado destruido correctamente.');
		}
	}

	goBack(){
		this._location.back();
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

	createForm() {
		this.messageForm = this.fb.group({
			contacts: this.fb.array([]),
			message: ['', Validators.required],
			files: [[]]
		});
	}

	get contacts(): FormArray {
		return this.messageForm.get('contacts') as FormArray;
	}

	addContact() {
		const contactGroup = this.fb.group({
			nombre: ['', Validators.required],
			telefono: ['', [Validators.required, Validators.pattern('^[0-9]+$')]]
		});
		this.contacts.push(contactGroup);
	}

	removeContact(index: number) {
		this.contacts.removeAt(index);
	}

	// Cargar contactos desde un archivo CSV
	loadContactsFromCSV(event: any) {
		const file = event.target.files[0];
		if (file) {
		const reader = new FileReader();
		reader.onload = (e: any) => {
			const csv = e.target.result as string;
			const lines = csv.split('\n');
			// Asumiendo formato: nombre,telefono
			lines.forEach(line => {
			if (line.trim()) {
				const [nombre, telefono] = line.split(',');
				if (nombre && telefono) {
				this.contacts.push(this.fb.group({
					nombre: nombre.trim(),
					telefono: telefono.trim()
				}));
				}
			}
			});
		};
		reader.readAsText(file);
		}
	}

	// Manejar archivos adjuntos
	onFileSelected(event: any) {
		this.selectedFiles = event.target.files;
	}

	// Convertir archivos a Base64 para la API
	async prepareFiles(): Promise<any[]> {
		const filesData = [];
		for (const file of this.selectedFiles) {
		const base64 = await this.fileToBase64(file);
		filesData.push({
			fileName: file.name,
			mimeType: file.type,
			fileBase64: base64.split(',')[1] // Eliminar el prefijo data:image/...
		});
		}
		return filesData;
	}

	fileToBase64(file: File): Promise<string> {
		return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.readAsDataURL(file);
		reader.onload = () => resolve(reader.result as string);
		reader.onerror = error => reject(error);
		});
	}

	// Enviar mensajes masivos
	async sendBulkMessages() {
		if (this.messageForm.invalid) {
			this.showToast('warning', 'Warning!', 'Por favor completa todos los campos requeridos');
			return;
		}

		if (this.status !== 'CONNECTED') {
			this.showToast('error', 'Erro!', 'WhatsApp no está conectado. Por favor inicia sesión primero.');
			return;
		}

		this.isSending = true;
		this.sendProgress = 0;
		this.loading = true;

		try {
			const contacts = this.messageForm.get('contacts').value;
			const message = this.messageForm.get('message').value;
			const files = await this.prepareFiles();

			this.whatsappService.sendBulkMessages(contacts, message, files)
				.subscribe(
				response => {
					console.log('Envío iniciado:', response);
					this.showToast('info', 'Info', 'El envío masivo ha comenzado en segundo plano');
					this.isSending = false;
					this.loading = false;

					this.messageForm.setControl('contacts', this.fb.array([]));
					this.messageForm.get('message').reset();
					this.selectedFiles = [];
				},
				error => {
					console.error('Error al enviar:', error);
					this.showToast('error', 'Erro!', 'Error al iniciar el envío masivo');
					this.isSending = false;
					this.loading = false;
				}
			);
		} catch (error) {
			console.error('Error preparando archivos:', error);
			this.isSending = false;
			this.loading = false;
		}
	}

	// Verificar estado de la conexión
	checkStatus() {
		this.whatsappService.getStatus().subscribe(
			(response: any) => {
				this.status = response.status;
				if (response.status === 'WAITING_QR') {
					const base64Image = 'data:image/png;base64,' + response.qr;
          			this.qrCode = this.sanitizer.bypassSecurityTrustResourceUrl(base64Image);
				}
			},
			error => console.error('Error checking status:', error)
		);
	}

	// Iniciar sesión
	login() {
		this.isLoading = true;
		this.whatsappService.login().subscribe(
			(response: any) => {
				console.log('Login response:', response);
				this.isLoading = false;
				this.checkStatus();
			},
			error => {
				console.error('Login error:', error);
				this.isLoading = false;
			}
		);
	}

	// Reiniciar sesión
	reset() {
		if (confirm('¿Estás seguro de reiniciar la sesión? Se perderá la conexión actual.')) {
		this.isLoading = true;
		this.whatsappService.resetSession().subscribe(
			(response: any) => {
				console.log('Reset response:', response);
				this.isLoading = false;
				this.status = 'DISCONNECTED';
				this.qrCode = '';
			},
			error => {
				console.error('Reset error:', error);
				this.isLoading = false;
			}
		);
		}
	}

	// Detener sesión
	stop() {
		if (confirm('¿Detener el navegador? La sesión se mantendrá guardada.')) {
		this.isLoading = true;
		this.whatsappService.stopSession().subscribe(
			(response: any) => {
				console.log('Stop response:', response);
				this.isLoading = false;
				this.status = 'DISCONNECTED';
			},
			error => {
				console.error('Stop error:', error);
				this.isLoading = false;
			}
		);
		}
	}

	//#region contactos modal

	/**
	 * Abre la modal y gatilla la carga de datos correspondiente
	 */
	abrirModalContactos(modal: any, tipo: 'clientes' | 'proveedores') {
		this.tipoContactoSeleccionado = tipo;
		this.listaModal = [];
		this.filtroModal = '';
		this.soloEnviaFotos = false;
		this.loadingModal = true;

		// Abrimos la modal usando NgbModal
		this.modalService.open(modal, { size: 'lg', backdrop: 'static' });

		if (tipo === 'clientes') {
			this.cargarClientes();
		} else {
			this.cargarProveedores();
		}
	}

	/**
	 * Carga los clientes filtrados desde el backend
	 */
	private cargarClientes() {

		this.loading = true;
		const that   = this;

		this.api_serv.getQuery(`plaza_vestido/suppliers/contactos/cliente`)
		.subscribe({
			next(response: any) {

				// Mapeamos al formato estandarizado para la tabla de la modal
				that.listaModal = response.data.map((c: any) => ({
					nombre: c.nombre || 'Sin Nombre',
					telefono: c.telefono || '',
					seleccionado: false
				})).filter((c : any) => c.telefono); // Descartar los que no tengan número

				that.loadingModal = false;
				that.loading = false;
			},
			error(msg) {
				that.loadingModal = false;
				that.loading = false;
				that.tratarError(msg);
			}
		});
	}

	/**
	 * Carga los proveedores desde el backend
	 */
	private cargarProveedores() {

		this.loading = true;
		const that   = this;

		this.api_serv.getQuery(`plaza_vestido/suppliers/contactos/proveedor`)
		.subscribe({
			next(response: any) {

				// Mapeamos al formato estandarizado para la tabla de la modal
				that.listaModal = response.data.map((c: any) => ({
					nombre: c.nombre || 'Sin Nombre',
					telefono: c.telefono || '',
					seleccionado: false,
					envia_fotos: c.envia_fotos || false
				})).filter((c : any) => c.telefono); // Descartar los que no tengan número

				that.loadingModal = false;
				that.loading = false;
			},
			error(msg) {
				that.loadingModal = false;
				that.loading = false;
				that.tratarError(msg);
			}
		});
	}

	/**
	 * Lógica del checkbox maestro afectando solo a los elementos VISIBLES
	 */
	toggleSeleccionarTodosFiltrados(status: boolean) {
		this.listaModalFiltrada.forEach(item => item.seleccionado = status);
	}

	/**
	 * Evalúa si todos los elementos visibles/cargados están marcados
	 */
	isTodosFiltradosSeleccionados(): boolean {
		const filtrados = this.listaModalFiltrada;
		if (filtrados.length === 0) return false;
		return filtrados.every(item => item.seleccionado);
	}

	/**
	 * Cuenta los registros checkeados actualmente
	 */
	obtenerContadorSeleccionados(): number {
		return this.listaModal.filter(item => item.seleccionado).length;
	}

	/**
	 * Pasa los elementos seleccionados al FormArray principal del formulario masivo
	 */
	confirmarSeleccion(closeFn: Function) {
		const seleccionados = this.listaModal.filter(item => item.seleccionado);

		if (seleccionados.length === 0) {
		this.showToast('warning', 'Atención', 'No has seleccionado ningún contacto.');
		return;
		}

		// Opcional: Si deseas limpiar la lista anterior antes de cargar los nuevos, descomenta la siguiente línea:
		this.messageForm.setControl('contacts', this.fb.array([]));

		seleccionados.forEach(contacto => {
			// Validamos y limpiamos el número (solo dígitos por el patrón del FormBuilder)
			const numeroLimpio = contacto.telefono.replace(/\D/g, '');

			this.contacts.push(this.fb.group({
				nombre: [contacto.nombre, Validators.required],
				telefono: [numeroLimpio, [Validators.required, Validators.pattern('^[0-9]+$')]]
			}));
		});

		this.showToast('success', 'Éxito', `${seleccionados.length} contactos agregados a la lista.`);
		closeFn('Aceptar click'); // Cierra la modal limpiamente
	}

	/**
	 * Devuelve la lista de contactos del modal filtrada en tiempo real
	 */
	get listaModalFiltrada(): any[] {
		if (!this.listaModal) return [];
		
		let lista = this.listaModal;

		// 1. Filtro específico para proveedores que envían fotos
		if (this.tipoContactoSeleccionado === 'proveedores' && this.soloEnviaFotos) {
			lista = lista.filter(item => item.envia_fotos === true || item.envia_fotos === 1 || item.envia_fotos === 'Sí');
		}

		// 2. Filtro por texto (Nombre o Teléfono)
		if (!this.filtroModal || !this.filtroModal.trim()) return lista;
		
		const busqueda = this.filtroModal.toLowerCase().trim();
		return lista.filter(item => {
			const nombreValido = item.nombre ? item.nombre.toLowerCase().includes(busqueda) : false;
			const telefonoValido = item.telefono ? item.telefono.includes(busqueda) : false;
			return nombreValido || telefonoValido;
		});
	}

	//#endregion


}
