import { NgModule } from '@angular/core';

//Mis imports
import { PagesSimplesComponent } from './pages-simples.component';
import { LoginfModule } from './loginf/loginf.module';
import { PagesSimplesRoutingModule } from './pages-simples-routing.module';
import { ThemeModule } from '../@theme/theme.module';

import { PublicacionModule } from './publicacion/publicacion.module';

//import { ToasterModule } from 'angular2-toaster';

const PAGESSIMPLES_COMPONENTS = [
  PagesSimplesComponent,
];

@NgModule({
  imports: [
  	//ToasterModule,
    PagesSimplesRoutingModule,
    ThemeModule,
    LoginfModule,
    PublicacionModule,
  ],
  declarations: [
    ...PAGESSIMPLES_COMPONENTS,
  ],
})
export class PagesSimplesModule {
}
